import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import Database from 'better-sqlite3';
import request from 'supertest';
import { afterAll, beforeAll } from 'vitest';

import type { TSite, TSiteCreate } from '#shared';

import { AppModule, configureApp } from '../src/app.module.js';

const MIGRATIONS_DIR = path.resolve(import.meta.dirname, '../../db/migrations');

const applyMigrations = (dbPath: string): void => {
  const migrationNames = fs
    .readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const db = new Database(dbPath);
  for (const name of migrationNames) {
    db.exec(fs.readFileSync(path.join(MIGRATIONS_DIR, name, 'migration.sql'), 'utf8'));
  }
  db.close();
};

export const useTestApp = (): {
  app: () => INestApplication;
  http: () => ReturnType<typeof request>;
} => {
  let app: INestApplication;
  let tempDir: string;

  beforeAll(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trial-issues-'));
    const dbPath = path.join(tempDir, 'test.db');
    applyMigrations(dbPath);
    process.env.DATABASE_URL = `file:${dbPath}`;

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });
  afterAll(async () => {
    await app.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  return { app: () => app, http: () => request(app.getHttpServer()) };
};

export const createSites = async (
  app: INestApplication,
  sites: ReadonlyArray<TSiteCreate>,
): Promise<TSite[]> => {
  const created: TSite[] = [];
  for (const site of sites) {
    const response = await request(app.getHttpServer()).post('/api/sites').send(site);
    if (response.status !== 201) {
      throw new Error(`Creating site ${site.name} failed with ${response.status}`);
    }
    created.push(response.body as TSite);
  }
  return created;
};
