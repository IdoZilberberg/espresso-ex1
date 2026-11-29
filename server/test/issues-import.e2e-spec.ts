import fs from 'node:fs';
import path from 'node:path';
import type request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';

import type { TImportResult, TIssueListResponse } from '#shared';

import { createSites, useTestApp } from './helpers.js';

const HEADER = 'title,description,site,severity,status,createdAt';
const SAMPLE_CSV_PATH = path.resolve(import.meta.dirname, '../../issues.csv');
const BYTE_ORDER_MARK = String.fromCharCode(0xfeff);
const ONE_MEGABYTE = 1024 * 1024;

describe('POST /api/issues/import', () => {
  const { app, http } = useTestApp();

  beforeAll(async () => {
    await createSites(app(), [
      { name: 'Site-1', location: 'US' },
      { name: 'Site-101', location: 'US' },
      { name: 'Site-202', location: 'EU' },
      { name: 'Site-303', location: 'UK' },
      { name: 'Site-404', location: 'JP' },
    ]);
  });

  const upload = (content: string | Buffer, fieldName = 'file'): request.Test =>
    http()
      .post('/api/issues/import')
      .attach(fieldName, Buffer.from(content), { filename: 'issues.csv', contentType: 'text/csv' });
  const listAll = async (): Promise<TIssueListResponse> => {
    const response = await http().get('/api/issues?pageSize=100');
    return response.body as TIssueListResponse;
  };

  it('imports the sample file and keeps createdAt', async () => {
    const before = (await listAll()).total;
    const response = await upload(fs.readFileSync(SAMPLE_CSV_PATH));
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ imported: 8, rejected: [], csvHeader: HEADER });
    const after = await listAll();
    expect(after.total - before).toBe(8);
    const imported = after.items.find((item) => item.title === 'Missing consent form');
    expect(imported?.createdAt).toBe('2025-05-01T09:00:00.000Z');
    expect(imported?.updatedAt).toBe('2025-05-01T09:00:00.000Z');
  });

  it('uses defaults when status and createdAt are empty', async () => {
    const csv = `${HEADER}\nNo extras,Some text,Site-1,minor,,\n`;
    const response = await upload(csv);
    expect(response.body).toEqual({ imported: 1, rejected: [], csvHeader: HEADER });
    const created = (await listAll()).items.find((item) => item.title === 'No extras');
    expect(created?.status).toBe('open');
    expect(Date.now() - new Date(created?.createdAt ?? 0).getTime()).toBeLessThan(60_000);
  });

  it('imports valid rows and reports rejected rows with file line numbers', async () => {
    const csv = [
      HEADER,
      'Good one,Text,Site-1,major,open,2025-06-01T10:00:00Z',
      ',Text,Site-1,major,open,',
      'Bad severity,Text,Site-1,huge,open,',
      'Bad date,Text,Site-1,minor,open,yesterday',
      'Good two,Text,Site-1,critical,resolved,',
      'Two problems,,Site-1,nope,open,',
    ].join('\n');
    const before = (await listAll()).total;
    const response = await upload(csv);
    expect(response.status).toBe(200);
    const result = response.body as TImportResult;
    expect(result.imported).toBe(2);
    expect(result.rejected.map((rejected) => rejected.row)).toEqual([3, 4, 5, 7]);
    expect(result.rejected[0]?.errors).toEqual([expect.stringContaining('title')]);
    expect(result.rejected[3]?.errors).toHaveLength(2);
    expect((await listAll()).total - before).toBe(2);
  });

  it('rejects a row whose site is not in the Site table, and returns its CSV line', async () => {
    const unknownSiteLine = 'Unknown site row,Text,Site-999,minor,open,';
    const csv = [HEADER, 'Known site row,Text,Site-101,minor,open,', unknownSiteLine].join('\n');
    const response = await upload(csv);
    expect(response.body).toEqual({
      imported: 1,
      rejected: [
        {
          row: 3,
          errors: ['site: Unknown site "Site-999". Add it on the Admin page first.'],
          csvLine: unknownSiteLine,
        },
      ],
      csvHeader: HEADER,
    });
  });

  it('returns the CSV line of a rejected row without its line ending', async () => {
    const badLine = 'Bad,Text,Site-1,huge,open,';
    const response = await upload(`${HEADER}\r\n${badLine}\r\n`);
    expect(response.body.rejected[0].csvLine).toBe(badLine);
  });

  it('counts the line of a row after a multi-line quoted field', async () => {
    const csv = [
      HEADER,
      'Multi,"line\ntext",Site-1,minor,open,',
      'Bad,Text,Site-1,huge,open,',
    ].join('\n');
    const response = await upload(csv);
    expect(response.body.rejected.map((rejected: { row: number }) => rejected.row)).toEqual([4]);
  });

  it('rejects rows with the wrong number of columns instead of failing the file', async () => {
    const csv = `${HEADER}\nShort,Text\nGood,Text,Site-1,minor,open,\n`;
    const response = await upload(csv);
    expect(response.status).toBe(200);
    expect(response.body.imported).toBe(1);
    expect(response.body.rejected.map((rejected: { row: number }) => rejected.row)).toEqual([2]);
  });

  it('accepts a file with only a header', async () => {
    const response = await upload(`${HEADER}\n`);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ imported: 0, rejected: [], csvHeader: HEADER });
  });

  it('accepts a byte order mark and Windows line endings', async () => {
    const csv = `${BYTE_ORDER_MARK}${HEADER}\r\nWindows,Text,Site-1,minor,open,\r\n`;
    const response = await upload(csv);
    expect(response.body).toEqual({ imported: 1, rejected: [], csvHeader: HEADER });
  });

  it('imports nothing when every row is bad', async () => {
    const before = (await listAll()).total;
    const response = await upload(`${HEADER}\n,,,,,\n`);
    expect(response.status).toBe(200);
    expect(response.body.imported).toBe(0);
    expect(response.body.rejected).toHaveLength(1);
    expect((await listAll()).total).toBe(before);
  });

  it('creates duplicates when the same file is imported twice', async () => {
    const csv = `${HEADER}\nTwice,Text,Site-1,minor,open,\n`;
    await upload(csv);
    await upload(csv);
    const twice = (await listAll()).items.filter((item) => item.title === 'Twice');
    expect(twice).toHaveLength(2);
  });

  it.each([
    ['an empty file', ''],
    ['a file with only spaces', '   \n'],
    ['a missing required column', 'title,description,site,status\nA,B,C,open\n'],
    ['an unparsable file', `${HEADER}\n"unterminated,Text,Site-1,minor,open,\n`],
  ])('returns 400 for %s', async (_name, content) => {
    const response = await upload(content);
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
    expect(typeof response.body.message).toBe('string');
  });

  it('returns 413 for a file larger than 1 MB', async () => {
    const response = await upload(`${HEADER}\n${'x'.repeat(ONE_MEGABYTE + 1)}`);
    expect(response.status).toBe(413);
    expect(response.body).toMatchObject({ statusCode: 413, error: 'Payload Too Large' });
  });

  it('returns 400 when no file is sent', async () => {
    const response = await http().post('/api/issues/import');
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
  });

  it('returns 400 when the file is in a field other than "file"', async () => {
    const response = await upload(`${HEADER}\n`, 'other');
    expect(response.status).toBe(400);
  });
});
