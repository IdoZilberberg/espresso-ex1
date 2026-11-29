import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { parse } from 'csv-parse/sync';

import { SEVERITIES, STATUSES, csvIssueRowSchema } from '#shared';
import type {
  TCsvIssueRow,
  TImportResult,
  TImportRowError,
  TIssue,
  TIssueCreate,
  TIssueListParams,
  TIssueListResponse,
  TIssueStats,
  TIssueUpdate,
} from '#shared';

import { Prisma } from './generated/prisma/client.js';
import type { Issue } from './generated/prisma/client.js';
import { PrismaService } from './prisma.service.js';

const REQUIRED_COLUMNS = ['title', 'description', 'site', 'severity'] as const;

type TParsedLine = {
  record: Record<string, string | undefined>;
  info: { lines: number };
  raw: string;
};

const countNewlines = (text: string): number => text.split('\n').length - 1;

const toIssueDto = (issue: Issue): TIssue => ({
  ...issue,
  createdAt: issue.createdAt.toISOString(),
  updatedAt: issue.updatedAt.toISOString(),
});

@Injectable()
export class IssuesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: TIssueCreate): Promise<TIssue> {
    const issue = await this.prisma.issue.create({ data: input });
    return toIssueDto(issue);
  }

  async list(query: TIssueListParams): Promise<TIssueListResponse> {
    const { q, status, severity, page, pageSize } = query;
    const matchingIds = q ? await this.findIdsByTitle(q) : undefined;
    const where: Prisma.IssueWhereInput = {
      ...(matchingIds ? { id: { in: matchingIds } } : {}),
      ...(status ? { status } : {}),
      ...(severity ? { severity } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.issue.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.issue.count({ where }),
    ]);
    return { items: items.map(toIssueDto), total, page, pageSize };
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
    const [byStatusRows, bySeverityRows] = await Promise.all([
      this.prisma.issue.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.issue.groupBy({ by: ['severity'], _count: { _all: true } }),
    ]);
    const byStatus = Object.fromEntries(
      STATUSES.map((status) => [status, 0]),
    ) as TIssueStats['byStatus'];
    const bySeverity = Object.fromEntries(
      SEVERITIES.map((severity) => [severity, 0]),
    ) as TIssueStats['bySeverity'];
    for (const row of byStatusRows) byStatus[row.status] = row._count._all;
    for (const row of bySeverityRows) bySeverity[row.severity] = row._count._all;
    return { byStatus, bySeverity };
  }

  async findOne(id: number): Promise<TIssue> {
    const issue = await this.prisma.issue.findUnique({ where: { id } });
    if (!issue) throw new NotFoundException(`Issue ${id} not found`);
    return toIssueDto(issue);
  }

  async update(id: number, input: TIssueUpdate): Promise<TIssue> {
    const issue = await this.prisma.issue.update({ where: { id }, data: input });
    return toIssueDto(issue);
  }

  async remove(id: number): Promise<void> {
    await this.prisma.issue.delete({ where: { id } });
  }

  async importCsv(content: Buffer): Promise<TImportResult> {
    const lines = this.parseLines(content);
    const validRows: TCsvIssueRow[] = [];
    const rejected: TImportRowError[] = [];

    for (const { record, info, raw } of lines) {
      // csv-parse reports the line where a record ends; quoted fields can span several lines.
      const row = info.lines - countNewlines(raw.trimEnd());
      const parsed = csvIssueRowSchema.safeParse(record);
      if (parsed.success) {
        validRows.push(parsed.data);
        continue;
      }
      const errors = parsed.error.issues.map(
        (issue) => `${issue.path.join('.') || 'row'}: ${issue.message}`,
      );
      rejected.push({ row, errors });
    }

    await this.prisma.$transaction(
      validRows.map(({ createdAt = new Date(), ...fields }) =>
        this.prisma.issue.create({ data: { ...fields, createdAt, updatedAt: createdAt } }),
      ),
    );
    return { imported: validRows.length, rejected };
  }

  private parseLines(content: Buffer): TParsedLine[] {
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
    return lines;
  }
}
