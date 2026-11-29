import 'reflect-metadata';

import fs from 'node:fs';
import path from 'node:path';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module.js';
import { IssuesService } from './issues.service.js';

const SEED_CSV_PATH = path.resolve(import.meta.dirname, '../../issues.csv');

const seed = async (): Promise<void> => {
  const logger = new Logger('Seed');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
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
