import { describe, expect, it } from 'vitest';

import {
  csvIssueRowSchema,
  issueCreateSchema,
  issueListQuerySchema,
  issueUpdateSchema,
  siteCreateSchema,
} from './index.ts';

const VALID_CREATE = {
  title: 'Missing consent form',
  description: 'Consent form not in file for patient 003',
  siteId: 1,
  severity: 'major',
};

describe('issueCreateSchema', () => {
  it('defaults status to open', () => {
    const parsed = issueCreateSchema.parse(VALID_CREATE);
    expect(parsed.status).toBe('open');
  });

  it('reports a missing siteId as Required', () => {
    const result = issueCreateSchema.safeParse({ ...VALID_CREATE, siteId: null });
    expect(result.error?.issues[0]?.message).toBe('Required');
  });

  it('reports a blank text field as Required', () => {
    const result = issueCreateSchema.safeParse({ ...VALID_CREATE, title: '   ' });
    expect(result.error?.issues[0]?.message).toBe('Required');
  });

  it('trims text fields', () => {
    const parsed = issueCreateSchema.parse({ ...VALID_CREATE, title: '  Late visit  ' });
    expect(parsed.title).toBe('Late visit');
  });

  it.each([
    ['missing title', { ...VALID_CREATE, title: undefined }],
    ['blank title', { ...VALID_CREATE, title: '   ' }],
    ['missing description', { ...VALID_CREATE, description: undefined }],
    ['missing siteId', { ...VALID_CREATE, siteId: undefined }],
    ['siteId as text', { ...VALID_CREATE, siteId: 'Site-101' }],
    ['siteId zero', { ...VALID_CREATE, siteId: 0 }],
    ['siteId not whole', { ...VALID_CREATE, siteId: 1.5 }],
    ['unknown severity', { ...VALID_CREATE, severity: 'huge' }],
    ['unknown status', { ...VALID_CREATE, status: 'closed' }],
    ['title too long', { ...VALID_CREATE, title: 'x'.repeat(201) }],
  ])('rejects %s', (_label, input) => {
    expect(issueCreateSchema.safeParse(input).success).toBe(false);
  });
});

describe('issueUpdateSchema', () => {
  it('accepts a single field', () => {
    expect(issueUpdateSchema.parse({ status: 'resolved' })).toEqual({ status: 'resolved' });
  });

  it('does not add a default status', () => {
    expect(issueUpdateSchema.parse({ title: 'New' })).toEqual({ title: 'New' });
  });

  it('rejects an empty update', () => {
    expect(issueUpdateSchema.safeParse({}).success).toBe(false);
  });

  it('rejects an invalid field value', () => {
    expect(issueUpdateSchema.safeParse({ severity: 'huge' }).success).toBe(false);
  });
});

describe('issueListQuerySchema', () => {
  it('applies paging and sort defaults', () => {
    expect(issueListQuerySchema.parse({})).toEqual({
      page: 1,
      pageSize: 20,
      sortBy: 'createdAt',
      sortDir: 'desc',
    });
  });

  it('coerces query-string numbers', () => {
    const parsed = issueListQuerySchema.parse({ page: '2', pageSize: '50' });
    expect(parsed).toMatchObject({ page: 2, pageSize: 50 });
  });

  it('drops a blank search term', () => {
    expect(issueListQuerySchema.parse({ q: '  ' }).q).toBeUndefined();
  });

  it.each([
    ['page 0', { page: '0' }],
    ['page size over the maximum', { pageSize: '101' }],
    ['unknown status', { status: 'closed' }],
    ['unknown severity', { severity: 'huge' }],
  ])('rejects %s', (_label, input) => {
    expect(issueListQuerySchema.safeParse(input).success).toBe(false);
  });
});

describe('siteCreateSchema', () => {
  it('trims the name and keeps the location', () => {
    expect(siteCreateSchema.parse({ name: ' Site-505 ', location: 'EU' })).toEqual({
      name: 'Site-505',
      location: 'EU',
    });
  });

  it.each([
    ['blank name', { name: '  ', location: 'US' }],
    ['name too long', { name: 'x'.repeat(101), location: 'US' }],
    ['missing location', { name: 'Site-505' }],
    ['unknown location', { name: 'Site-505', location: 'FR' }],
  ])('rejects %s', (_label, input) => {
    expect(siteCreateSchema.safeParse(input).success).toBe(false);
  });
});

describe('csvIssueRowSchema', () => {
  const VALID_ROW = {
    title: 'Missing consent form',
    description: 'Consent form not in file for patient 003',
    site: 'Site-101',
    severity: 'major',
    status: 'in_progress',
    createdAt: '2025-05-03T12:30:00Z',
  };

  it('parses createdAt into a Date', () => {
    const parsed = csvIssueRowSchema.parse(VALID_ROW);
    expect(parsed.createdAt).toEqual(new Date('2025-05-03T12:30:00Z'));
  });

  it('treats an empty createdAt as missing', () => {
    expect(csvIssueRowSchema.parse({ ...VALID_ROW, createdAt: '' }).createdAt).toBeUndefined();
  });

  it('defaults an empty status cell to open', () => {
    expect(csvIssueRowSchema.parse({ ...VALID_ROW, status: '' }).status).toBe('open');
  });

  it('rejects a malformed createdAt', () => {
    expect(csvIssueRowSchema.safeParse({ ...VALID_ROW, createdAt: 'yesterday' }).success).toBe(
      false,
    );
  });
});
