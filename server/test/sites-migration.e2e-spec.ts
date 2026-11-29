import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const MIGRATIONS_DIR = path.resolve(import.meta.dirname, '../../db/migrations');
const INIT_MIGRATION = '20261129134100_init';
const SITES_MIGRATION = '20261130090000_sites';

const readMigration = (name: string): string =>
  fs.readFileSync(path.join(MIGRATIONS_DIR, name, 'migration.sql'), 'utf8');

const insertIssue = (db: Database.Database, title: string, site: string): void => {
  db.prepare(
    `INSERT INTO "Issue" (title, description, site, severity, status, createdAt, updatedAt)
     VALUES (?, 'd', ?, 'minor', 'open', 0, 0)`,
  ).run(title, site);
};

describe('sites migration', () => {
  let tempDir: string;
  let db: Database.Database;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trial-issues-migration-'));
    db = new Database(path.join(tempDir, 'test.db'));
    db.exec(readMigration(INIT_MIGRATION));
  });
  afterEach(() => {
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('creates one site per distinct name, with the location from the name, and links issues', () => {
    insertIssue(db, 'A', 'Site-101');
    insertIssue(db, 'B', 'Site-101');
    insertIssue(db, 'C', 'Site-212');
    insertIssue(db, 'D', 'Site-303');
    insertIssue(db, 'E', 'Site-404');

    db.exec(readMigration(SITES_MIGRATION));

    const sites = db.prepare('SELECT name, location FROM "Site" ORDER BY name').all();
    expect(sites).toEqual([
      { name: 'Site-101', location: 'US' },
      { name: 'Site-212', location: 'EU' },
      { name: 'Site-303', location: 'UK' },
      { name: 'Site-404', location: 'JP' },
    ]);
    const issues = db
      .prepare(
        `SELECT i.title, s.name AS site FROM "Issue" i JOIN "Site" s ON s.id = i.siteId
         ORDER BY i.id`,
      )
      .all();
    expect(issues).toEqual([
      { title: 'A', site: 'Site-101' },
      { title: 'B', site: 'Site-101' },
      { title: 'C', site: 'Site-212' },
      { title: 'D', site: 'Site-303' },
      { title: 'E', site: 'Site-404' },
    ]);
  });

  it('fails instead of guessing when a site name matches no location rule', () => {
    insertIssue(db, 'A', 'Clinic-Boston');
    expect(() => db.exec(readMigration(SITES_MIGRATION))).toThrow(/NOT NULL/);
  });

  it('works on an empty database', () => {
    db.exec(readMigration(SITES_MIGRATION));
    expect(db.prepare('SELECT count(*) AS n FROM "Site"').get()).toEqual({ n: 0 });
  });
});
