import 'reflect-metadata';

import fs from 'node:fs';
import path from 'node:path';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import type { TSiteCreate } from '#shared';

import { AppModule } from './app.module.js';
import { IssuesService } from './issues.service.js';
import { PrismaService } from './prisma.service.js';

const SEED_CSV_PATH = path.resolve(import.meta.dirname, '../../issues.csv');
const SEED_SITES: ReadonlyArray<TSiteCreate> = [
  { name: 'Site-101', location: 'US' },
  { name: 'Site-202', location: 'EU' },
  { name: 'Site-303', location: 'UK' },
  { name: 'Site-404', location: 'JP' },
];

const seed = async (): Promise<void> => {
  const logger = new Logger('Seed');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const prisma = app.get(PrismaService);
    for (const site of SEED_SITES) {
      await prisma.site.upsert({ where: { name: site.name }, create: site, update: {} });
    }
    const result = await app.get(IssuesService).importCsv(fs.readFileSync(SEED_CSV_PATH));
    logger.log(`Imported ${result.imported} issues, rejected ${result.rejected.length}`);
  } finally {
    await app.close();
  }
};

seed().catch((error: unknown) => {
  new Logger('Seed').error('Seed failed', error);
  process.exitCode = 1;
});
