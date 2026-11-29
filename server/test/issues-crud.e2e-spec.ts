import { describe, expect, it } from 'vitest';

import type { TIssue } from '#shared';

import { useTestApp } from './helpers.js';

const validIssue = {
  title: 'Missing consent form',
  description: 'Consent form not in file for patient 003',
  site: 'Site-101',
  severity: 'major',
};

describe('issues CRUD', () => {
  const { http } = useTestApp();
  const createIssue = async (body: object = validIssue): Promise<TIssue> => {
    const response = await http().post('/api/issues').send(body);
    return response.body as TIssue;
  };

  describe('POST /api/issues', () => {
    it('creates an issue with status open and ISO dates', async () => {
      const response = await http().post('/api/issues').send(validIssue);
      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ ...validIssue, status: 'open' });
      expect(typeof response.body.id).toBe('number');
      expect(new Date(response.body.createdAt).toISOString()).toBe(response.body.createdAt);
      expect(new Date(response.body.updatedAt).toISOString()).toBe(response.body.updatedAt);
    });

    it('keeps an explicit status', async () => {
      const issue = await createIssue({ ...validIssue, status: 'in_progress' });
      expect(issue.status).toBe('in_progress');
    });

    it('trims text fields', async () => {
      const issue = await createIssue({ ...validIssue, title: '  Padded  ' });
      expect(issue.title).toBe('Padded');
    });

    it.each([
      ['empty body', {}, ['title', 'description', 'site', 'severity']],
      ['blank title', { ...validIssue, title: '   ' }, ['title']],
      ['title too long', { ...validIssue, title: 'x'.repeat(201) }, ['title']],
      ['description too long', { ...validIssue, description: 'x'.repeat(5001) }, ['description']],
      ['site too long', { ...validIssue, site: 'x'.repeat(101) }, ['site']],
      ['bad severity', { ...validIssue, severity: 'huge' }, ['severity']],
      ['bad status', { ...validIssue, status: 'closed' }, ['status']],
      ['title is a number', { ...validIssue, title: 5 }, ['title']],
    ])('rejects %s with 400 and details', async (_name, body, expectedPaths) => {
      const response = await http().post('/api/issues').send(body);
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
      const paths = response.body.details.map((detail: { path: string }) => detail.path);
      expect(paths.sort()).toEqual([...expectedPaths].sort());
      expect(typeof response.body.details[0].message).toBe('string');
    });

    it('rejects malformed JSON with 400 in the API error shape', async () => {
      const response = await http()
        .post('/api/issues')
        .set('Content-Type', 'application/json')
        .send('{not json');
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
    });
  });

  describe('GET /api/issues/:id', () => {
    it('returns the issue', async () => {
      const created = await createIssue();
      const response = await http().get(`/api/issues/${created.id}`);
      expect(response.status).toBe(200);
      expect(response.body).toEqual(created);
    });

    it('returns 404 when missing', async () => {
      const response = await http().get('/api/issues/999999');
      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        statusCode: 404,
        error: 'Not Found',
        message: 'Issue 999999 not found',
      });
    });

    it.each(['abc', '1.5', '1e2', '99999999999999999999'])('returns 400 for id %s', async (id) => {
      const response = await http().get(`/api/issues/${id}`);
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
    });

    it.each(['0', '-1'])('returns 404 for id %s', async (id) => {
      const response = await http().get(`/api/issues/${id}`);
      expect(response.status).toBe(404);
    });
  });

  describe('PATCH /api/issues/:id', () => {
    it('updates only the sent fields and moves updatedAt', async () => {
      const created = await createIssue();
      await new Promise((resolve) => setTimeout(resolve, 10));
      const response = await http().patch(`/api/issues/${created.id}`).send({ status: 'resolved' });
      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        ...created,
        status: 'resolved',
        updatedAt: expect.any(String),
      });
      expect(response.body.updatedAt > created.updatedAt).toBe(true);
      expect(response.body.createdAt).toBe(created.createdAt);
    });

    it('returns 404 when missing', async () => {
      const response = await http().patch('/api/issues/999999').send({ status: 'resolved' });
      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ statusCode: 404, error: 'Not Found' });
    });

    it.each([
      ['empty body', {}],
      ['bad severity', { severity: 'huge' }],
      ['blank title', { title: ' ' }],
    ])('rejects %s with 400', async (_name, body) => {
      const created = await createIssue();
      const response = await http().patch(`/api/issues/${created.id}`).send(body);
      expect(response.status).toBe(400);
      expect(response.body.details.length).toBeGreaterThan(0);
    });

    it('returns 400 for an invalid id', async () => {
      const response = await http().patch('/api/issues/abc').send({ title: 'x' });
      expect(response.status).toBe(400);
    });
  });

  describe('DELETE /api/issues/:id', () => {
    it('deletes with 204 and the issue is gone', async () => {
      const created = await createIssue();
      const response = await http().delete(`/api/issues/${created.id}`);
      expect(response.status).toBe(204);
      expect(response.text).toBe('');
      const after = await http().get(`/api/issues/${created.id}`);
      expect(after.status).toBe(404);
    });

    it('returns 404 when missing', async () => {
      const response = await http().delete('/api/issues/999999');
      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ statusCode: 404, error: 'Not Found' });
    });

    it('returns 400 for an invalid id', async () => {
      const response = await http().delete('/api/issues/abc');
      expect(response.status).toBe(400);
    });
  });
});
