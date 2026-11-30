import { beforeAll, describe, expect, it } from 'vitest';

import type { TIssue, TIssueListResponse } from '#shared';

import { useTestApp } from './helpers.js';
import { PrismaService } from '../src/prisma.service.js';

type TSeedRow = {
  title: string;
  severity: 'minor' | 'major' | 'critical';
  status: 'open' | 'in_progress' | 'resolved';
  createdAt: string;
};

const SEED_ROWS: ReadonlyArray<TSeedRow> = [
  {
    title: 'Missing Consent form',
    severity: 'major',
    status: 'open',
    createdAt: '2025-05-01T09:00:00Z',
  },
  {
    title: 'Late visit',
    severity: 'minor',
    status: 'in_progress',
    createdAt: '2025-05-03T12:00:00Z',
  },
  {
    title: 'Drug temp excursion',
    severity: 'critical',
    status: 'open',
    createdAt: '2025-05-10T08:00:00Z',
  },
  {
    title: 'Unblinded email',
    severity: 'major',
    status: 'resolved',
    createdAt: '2025-05-14T16:00:00Z',
  },
  {
    title: 'CONSENT withdrawn',
    severity: 'minor',
    status: 'open',
    createdAt: '2025-05-14T16:00:00Z',
  },
  {
    title: '100% compliance gap',
    severity: 'minor',
    status: 'open',
    createdAt: '2025-05-02T16:00:00Z',
  },
];

describe('issue list and stats', () => {
  const { app, http } = useTestApp();

  const list = async (query: string): Promise<{ status: number; body: TIssueListResponse }> => {
    const response = await http().get(`/api/issues${query}`);
    return { status: response.status, body: response.body as TIssueListResponse };
  };
  const titlesOf = (body: TIssueListResponse): string[] => body.items.map((item) => item.title);

  beforeAll(async () => {
    const prisma = app().get(PrismaService);
    const site = await prisma.site.create({ data: { name: 'Site-1', location: 'US' } });
    for (const row of SEED_ROWS) {
      const createdAt = new Date(row.createdAt);
      await prisma.issue.create({
        data: { ...row, createdAt, updatedAt: createdAt, description: 'd', siteId: site.id },
      });
    }
  });

  it('sorts by createdAt desc, then id desc', async () => {
    const { body } = await list('');
    expect(titlesOf(body)).toEqual([
      'CONSENT withdrawn',
      'Unblinded email',
      'Drug temp excursion',
      'Late visit',
      '100% compliance gap',
      'Missing Consent form',
    ]);
    expect(body).toMatchObject({ total: 6, page: 1, pageSize: 20 });
    expect(body.items[0]?.createdAt).toBe('2025-05-14T16:00:00.000Z');
  });

  it.each([
    ['lower case q', '?q=consent', ['CONSENT withdrawn', 'Missing Consent form']],
    ['upper case q', '?q=CONSENT', ['CONSENT withdrawn', 'Missing Consent form']],
    ['mixed case q', '?q=cOnSeNt', ['CONSENT withdrawn', 'Missing Consent form']],
    ['substring q', '?q=emai', ['Unblinded email']],
    ['q is trimmed', '?q=%20late%20', ['Late visit']],
    ['blank q is ignored', '?q=%20%20', null],
    ['percent in q is literal', '?q=a%25t', []],
    ['percent in q matches itself', '?q=100%25', ['100% compliance gap']],
    ['underscore in q is literal', '?q=late_visit', []],
    ['status', '?status=resolved', ['Unblinded email']],
    ['severity', '?severity=critical', ['Drug temp excursion']],
    [
      'status and severity',
      '?status=open&severity=minor',
      ['CONSENT withdrawn', '100% compliance gap'],
    ],
    ['q, status and severity', '?q=consent&status=open&severity=major', ['Missing Consent form']],
    ['no match', '?q=zzz', []],
  ])('filters: %s', async (_name, query, expectedTitles) => {
    const { status, body } = await list(query);
    expect(status).toBe(200);
    if (expectedTitles === null) {
      expect(body.total).toBe(SEED_ROWS.length);
      return;
    }
    expect(titlesOf(body)).toEqual(expectedTitles);
    expect(body.total).toBe(expectedTitles.length);
  });

  it.each([
    [
      'id asc',
      '?sortBy=id&sortDir=asc',
      [
        'Missing Consent form',
        'Late visit',
        'Drug temp excursion',
        'Unblinded email',
        'CONSENT withdrawn',
        '100% compliance gap',
      ],
    ],
    [
      'id desc',
      '?sortBy=id&sortDir=desc',
      [
        '100% compliance gap',
        'CONSENT withdrawn',
        'Unblinded email',
        'Drug temp excursion',
        'Late visit',
        'Missing Consent form',
      ],
    ],
    [
      'title asc',
      '?sortBy=title&sortDir=asc',
      [
        '100% compliance gap',
        'CONSENT withdrawn',
        'Drug temp excursion',
        'Late visit',
        'Missing Consent form',
        'Unblinded email',
      ],
    ],
    [
      'createdAt asc',
      '?sortBy=createdAt&sortDir=asc',
      [
        'Missing Consent form',
        '100% compliance gap',
        'Late visit',
        'Drug temp excursion',
        'Unblinded email',
        'CONSENT withdrawn',
      ],
    ],
    [
      'severity asc goes minor to critical, ties newest first',
      '?sortBy=severity&sortDir=asc',
      [
        'CONSENT withdrawn',
        'Late visit',
        '100% compliance gap',
        'Unblinded email',
        'Missing Consent form',
        'Drug temp excursion',
      ],
    ],
    [
      'severity desc goes critical to minor',
      '?sortBy=severity&sortDir=desc',
      [
        'Drug temp excursion',
        'Unblinded email',
        'Missing Consent form',
        'CONSENT withdrawn',
        'Late visit',
        '100% compliance gap',
      ],
    ],
    [
      'status asc follows the workflow open, in progress, resolved',
      '?sortBy=status&sortDir=asc',
      [
        'CONSENT withdrawn',
        'Drug temp excursion',
        '100% compliance gap',
        'Missing Consent form',
        'Late visit',
        'Unblinded email',
      ],
    ],
    [
      'severity sort with a filter',
      '?sortBy=severity&sortDir=desc&status=open',
      ['Drug temp excursion', 'Missing Consent form', 'CONSENT withdrawn', '100% compliance gap'],
    ],
  ])('sorts: %s', async (_name, query, expectedTitles) => {
    const { status, body } = await list(query);
    expect(status).toBe(200);
    expect(titlesOf(body)).toEqual(expectedTitles);
  });

  it('paginates a severity sort without gaps or repeats', async () => {
    const page1 = await list('?sortBy=severity&sortDir=desc&pageSize=4&page=1');
    const page2 = await list('?sortBy=severity&sortDir=desc&pageSize=4&page=2');
    expect([...titlesOf(page1.body), ...titlesOf(page2.body)]).toEqual([
      'Drug temp excursion',
      'Unblinded email',
      'Missing Consent form',
      'CONSENT withdrawn',
      'Late visit',
      '100% compliance gap',
    ]);
    expect(page2.body.total).toBe(6);
  });

  it('paginates and reports the total of all matches', async () => {
    const page1 = await list('?pageSize=4&page=1');
    const page2 = await list('?pageSize=4&page=2');
    const page3 = await list('?pageSize=4&page=3');
    expect(page1.body.items).toHaveLength(4);
    expect(page2.body.items).toHaveLength(2);
    expect(page3.body.items).toHaveLength(0);
    for (const { body } of [page1, page2, page3]) expect(body.total).toBe(6);
    expect(page2.body).toMatchObject({ page: 2, pageSize: 4 });
    const ids = [...page1.body.items, ...page2.body.items].map((item: TIssue) => item.id);
    expect(new Set(ids).size).toBe(6);
  });

  it.each([
    ['page 0', '?page=0'],
    ['page not a number', '?page=abc'],
    ['pageSize 0', '?pageSize=0'],
    ['pageSize over max', '?pageSize=101'],
    ['bad status', '?status=closed'],
    ['bad severity', '?severity=huge'],
    ['bad sortBy', '?sortBy=description'],
    ['bad sortDir', '?sortDir=up'],
  ])('rejects %s with 400', async (_name, query) => {
    const { status, body } = await list(query);
    expect(status).toBe(400);
    expect(body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
  });

  it('returns stats with every key', async () => {
    const response = await http().get('/api/issues/stats');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      byStatus: { open: 4, in_progress: 1, resolved: 1 },
      bySeverity: { minor: 3, major: 2, critical: 1 },
      byMonth: [{ month: '2025-05', count: 6 }],
    });
  });
});

describe('stats by month', () => {
  const { app, http } = useTestApp();

  beforeAll(async () => {
    const prisma = app().get(PrismaService);
    const site = await prisma.site.create({ data: { name: 'Site-1', location: 'US' } });
    const createdAtValues = [
      '2025-01-31T23:59:59Z',
      '2025-02-01T00:00:00Z',
      '2025-02-28T23:59:59Z',
      '2025-05-15T12:00:00Z',
    ];
    for (const value of createdAtValues) {
      const createdAt = new Date(value);
      await prisma.issue.create({
        data: {
          title: value,
          description: 'd',
          severity: 'minor',
          siteId: site.id,
          createdAt,
          updatedAt: createdAt,
        },
      });
    }
  });

  it('counts each UTC month in order and fills empty months with zero', async () => {
    const response = await http().get('/api/issues/stats');
    expect(response.status).toBe(200);
    expect(response.body.byMonth).toEqual([
      { month: '2025-01', count: 1 },
      { month: '2025-02', count: 2 },
      { month: '2025-03', count: 0 },
      { month: '2025-04', count: 0 },
      { month: '2025-05', count: 1 },
    ]);
  });
});

describe('stats on an empty database', () => {
  const { http } = useTestApp();

  it('returns zero for every key', async () => {
    const response = await http().get('/api/issues/stats');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      byStatus: { open: 0, in_progress: 0, resolved: 0 },
      bySeverity: { minor: 0, major: 0, critical: 0 },
      byMonth: [],
    });
  });
});
