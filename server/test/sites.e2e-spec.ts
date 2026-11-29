import { beforeAll, describe, expect, it } from 'vitest';

import type { TIssueListResponse, TSite } from '#shared';

import { createSites, useTestApp } from './helpers.js';

describe('sites API', () => {
  const { app, http } = useTestApp();

  it('creates a site with 201 and a trimmed name', async () => {
    const response = await http().post('/api/sites').send({ name: ' Site-505 ', location: 'EU' });
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: expect.any(Number), name: 'Site-505', location: 'EU' });
  });

  it('lists sites sorted by name', async () => {
    await createSites(app(), [
      { name: 'Zeta site', location: 'JP' },
      { name: 'Alpha site', location: 'UK' },
    ]);
    const response = await http().get('/api/sites');
    expect(response.status).toBe(200);
    const names = (response.body as TSite[]).map((site) => site.name);
    expect(names).toEqual([...names].sort());
    expect(names).toEqual(expect.arrayContaining(['Alpha site', 'Zeta site']));
  });

  it('rejects a duplicate name with 409', async () => {
    await createSites(app(), [{ name: 'Site-606', location: 'US' }]);
    const response = await http().post('/api/sites').send({ name: 'Site-606', location: 'UK' });
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ statusCode: 409, error: 'Conflict' });
    expect(response.body.message).toContain('Site-606');
  });

  it.each([
    ['empty body', {}, ['location', 'name']],
    ['blank name', { name: ' ', location: 'US' }, ['name']],
    ['unknown location', { name: 'Site-707', location: 'FR' }, ['location']],
  ])('rejects %s with 400 and details', async (_name, body, expectedPaths) => {
    const response = await http().post('/api/sites').send(body);
    expect(response.status).toBe(400);
    const paths = response.body.details.map((detail: { path: string }) => detail.path);
    expect(paths.sort()).toEqual(expectedPaths);
  });
});

describe('issue list sorted by site', () => {
  const { app, http } = useTestApp();

  beforeAll(async () => {
    const [bravo, alpha] = await createSites(app(), [
      { name: 'Bravo', location: 'US' },
      { name: 'Alpha', location: 'EU' },
    ]);
    for (const [title, site] of [
      ['On bravo', bravo],
      ['On alpha', alpha],
    ] as const) {
      await http()
        .post('/api/issues')
        .send({ title, description: 'd', siteId: site?.id, severity: 'minor' });
    }
  });

  it.each([
    ['asc', ['On alpha', 'On bravo']],
    ['desc', ['On bravo', 'On alpha']],
  ])('sorts by site name %s', async (sortDir, expectedTitles) => {
    const response = await http().get(`/api/issues?sortBy=site&sortDir=${sortDir}`);
    const body = response.body as TIssueListResponse;
    expect(body.items.map((issue) => issue.title)).toEqual(expectedTitles);
    expect(body.items.map((issue) => issue.site)).toEqual(
      sortDir === 'asc' ? ['Alpha', 'Bravo'] : ['Bravo', 'Alpha'],
    );
  });
});
