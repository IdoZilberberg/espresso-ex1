import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { parse } from 'csv-parse/sync';

import { SEVERITIES, STATUSES, csvIssueRowSchema } from '#shared';
import type {
  TImportResult,
  TImportRowError,
  TIssue,
  TIssueCreate,
  TIssueListParams,
  TIssueListResponse,
  TIssueStats,
  TIssueUpdate,
  TMonthCount,
  TSortDirection,
} from '#shared';

import { Prisma } from './generated/prisma/client.js';
import { PrismaService } from './prisma.service.js';

const REQUIRED_COLUMNS = ['title', 'description', 'site', 'severity'] as const;
const NEWEST_FIRST: Prisma.IssueOrderByWithRelationInput[] = [
  { createdAt: 'desc' },
  { id: 'desc' },
];

type TParsedLine = {
  record: Record<string, string | undefined>;
  info: { lines: number };
  raw: string;
};

type TParsedFile = { header: string[]; lines: TParsedLine[] };

const WITH_SITE = { site: true } as const;
type TIssueWithSite = Prisma.IssueGetPayload<{ include: typeof WITH_SITE }>;

const countNewlines = (text: string): number => text.split('\n').length - 1;
const withoutLineEnding = (text: string): string => text.replace(/[\r\n]+$/, '');
const unknownSiteMessage = (siteName: string): string =>
  `site: Unknown site "${siteName}". Add it on the Admin page first.`;

const toIssueDto = (issue: TIssueWithSite): TIssue => ({
  ...issue,
  site: issue.site.name,
  createdAt: issue.createdAt.toISOString(),
  updatedAt: issue.updatedAt.toISOString(),
});

@Injectable()
export class IssuesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: TIssueCreate): Promise<TIssue> {
    await this.assertSiteExists(input.siteId);
    const issue = await this.prisma.issue.create({ data: input, include: WITH_SITE });
    return toIssueDto(issue);
  }

  private async assertSiteExists(siteId: number): Promise<void> {
    const site = await this.prisma.site.findUnique({ where: { id: siteId } });
    if (!site) throw new BadRequestException(`Site ${siteId} not found`);
  }

  async list(query: TIssueListParams): Promise<TIssueListResponse> {
    const { q, status, severity, page, pageSize, sortBy, sortDir } = query;
    const matchingIds = q ? await this.findIdsByTitle(q) : undefined;
    const where: Prisma.IssueWhereInput = {
      ...(matchingIds ? { id: { in: matchingIds } } : {}),
      ...(status ? { status } : {}),
      ...(severity ? { severity } : {}),
    };
    const skip = (page - 1) * pageSize;
    const isRankSort = sortBy === 'severity' || sortBy === 'status';
    const isUniqueOrderSort = sortBy === 'id' || sortBy === 'createdAt';
    const primaryOrder: Prisma.IssueOrderByWithRelationInput =
      sortBy === 'site' ? { site: { name: sortDir } } : { [sortBy]: sortDir };
    const orderBy: Prisma.IssueOrderByWithRelationInput[] = isUniqueOrderSort
      ? [primaryOrder, { id: sortDir }]
      : [primaryOrder, ...NEWEST_FIRST];
    const [items, total] = await Promise.all([
      isRankSort
        ? this.findPageByRank(where, sortBy, sortDir, skip, pageSize)
        : this.prisma.issue.findMany({ where, orderBy, skip, take: pageSize, include: WITH_SITE }),
      this.prisma.issue.count({ where }),
    ]);
    return { items: items.map(toIssueDto), total, page, pageSize };
  }

  // SQLite stores enums as text, so ORDER BY would sort them alphabetically
  // (critical < major < minor). We sort by the order of the shared constants instead.
  // This reads id, severity and status of every matching row; fine for a trial-sized log.
  private async findPageByRank(
    where: Prisma.IssueWhereInput,
    sortBy: 'severity' | 'status',
    sortDir: TSortDirection,
    skip: number,
    take: number,
  ): Promise<TIssueWithSite[]> {
    const rows = await this.prisma.issue.findMany({
      where,
      select: { id: true, severity: true, status: true },
      orderBy: NEWEST_FIRST,
    });
    const rankOf = (row: (typeof rows)[number]): number =>
      sortBy === 'severity' ? SEVERITIES.indexOf(row.severity) : STATUSES.indexOf(row.status);
    const direction = sortDir === 'asc' ? 1 : -1;
    const pageIds = rows
      .sort((a, b) => (rankOf(a) - rankOf(b)) * direction)
      .slice(skip, skip + take)
      .map((row) => row.id);
    const issues = await this.prisma.issue.findMany({
      where: { id: { in: pageIds } },
      include: WITH_SITE,
    });
    return pageIds.flatMap((id) => issues.find((issue) => issue.id === id) ?? []);
  }

  // Prisma's `contains` becomes SQL LIKE, which treats % and _ in the search text as wildcards.
  // instr() matches the text literally. lower() is case-insensitive for ASCII only, like LIKE.
  private async findIdsByTitle(text: string): Promise<number[]> {
    const rows = await this.prisma.$queryRaw<Array<{ id: number }>>(
      Prisma.sql`SELECT id FROM Issue WHERE instr(lower(title), lower(${text})) > 0`,
    );
    return rows.map((row) => Number(row.id));
  }

  async stats(): Promise<TIssueStats> {
    const [byStatusRows, bySeverityRows, byMonth] = await Promise.all([
      this.prisma.issue.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.issue.groupBy({ by: ['severity'], _count: { _all: true } }),
      this.countByMonth(),
    ]);
    const byStatus = Object.fromEntries(
      STATUSES.map((status) => [status, 0]),
    ) as TIssueStats['byStatus'];
    const bySeverity = Object.fromEntries(
      SEVERITIES.map((severity) => [severity, 0]),
    ) as TIssueStats['bySeverity'];
    for (const row of byStatusRows) byStatus[row.status] = row._count._all;
    for (const row of bySeverityRows) bySeverity[row.severity] = row._count._all;
    return { byStatus, bySeverity, byMonth };
  }

  // Prisma groupBy cannot group by part of a date. strftime() converts the stored offset to UTC.
  private async countByMonth(): Promise<TMonthCount[]> {
    const rows = await this.prisma.$queryRaw<Array<{ month: string; count: number | bigint }>>(
      Prisma.sql`SELECT strftime('%Y-%m', createdAt) AS month, COUNT(*) AS count
                 FROM Issue GROUP BY month ORDER BY month`,
    );
    const countByMonth = new Map(rows.map((row) => [row.month, Number(row.count)]));
    const first = rows.at(0)?.month;
    const last = rows.at(-1)?.month;
    if (!first || !last) return [];

    const result: TMonthCount[] = [];
    const cursor = new Date(`${first}-01T00:00:00Z`);
    for (let month = first; month <= last; month = cursor.toISOString().slice(0, 7)) {
      result.push({ month, count: countByMonth.get(month) ?? 0 });
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }
    return result;
  }

  async findOne(id: number): Promise<TIssue> {
    const issue = await this.prisma.issue.findUnique({ where: { id }, include: WITH_SITE });
    if (!issue) throw new NotFoundException(`Issue ${id} not found`);
    return toIssueDto(issue);
  }

  async update(id: number, input: TIssueUpdate): Promise<TIssue> {
    if (input.siteId !== undefined) await this.assertSiteExists(input.siteId);
    const issue = await this.prisma.issue.update({
      where: { id },
      data: input,
      include: WITH_SITE,
    });
    return toIssueDto(issue);
  }

  async remove(id: number): Promise<void> {
    await this.prisma.issue.delete({ where: { id } });
  }

  async importCsv(content: Buffer): Promise<TImportResult> {
    const { header, lines } = this.parseLines(content);
    const sites = await this.prisma.site.findMany({ select: { id: true, name: true } });
    const siteIdByName = new Map(sites.map((site) => [site.name, site.id]));
    const validRows: Prisma.IssueUncheckedCreateInput[] = [];
    const rejected: TImportRowError[] = [];

    for (const { record, info, raw } of lines) {
      // csv-parse reports the line where a record ends; quoted fields can span several lines.
      const row = info.lines - countNewlines(raw.trimEnd());
      const csvLine = withoutLineEnding(raw);
      const parsed = csvIssueRowSchema.safeParse(record);
      if (!parsed.success) {
        const errors = parsed.error.issues.map(
          (issue) => `${issue.path.join('.') || 'row'}: ${issue.message}`,
        );
        rejected.push({ row, errors, csvLine });
        continue;
      }
      const { site, createdAt = new Date(), ...fields } = parsed.data;
      const siteId = siteIdByName.get(site);
      if (siteId === undefined) {
        rejected.push({ row, errors: [unknownSiteMessage(site)], csvLine });
        continue;
      }
      validRows.push({ ...fields, siteId, createdAt, updatedAt: createdAt });
    }

    await this.prisma.$transaction(validRows.map((data) => this.prisma.issue.create({ data })));
    return { imported: validRows.length, rejected, csvHeader: header.join(',') };
  }

  private parseLines(content: Buffer): TParsedFile {
    if (content.toString('utf8').trim() === '') {
      throw new BadRequestException('The file is empty');
    }
    let header: string[] = [];
    let lines: TParsedLine[];
    try {
      lines = parse(content, {
        columns: (names: string[]) => {
          header = names.map((name) => name.trim());
          return header;
        },
        bom: true,
        skip_empty_lines: true,
        relax_column_count: true,
        info: true,
        raw: true,
      }) as TParsedLine[];
    } catch (error) {
      throw new BadRequestException(`The file is not valid CSV: ${(error as Error).message}`);
    }
    const missing = REQUIRED_COLUMNS.filter((column) => !header.includes(column));
    if (missing.length > 0) {
      throw new BadRequestException(`Missing required columns: ${missing.join(', ')}`);
    }
    return { header, lines };
  }
}
