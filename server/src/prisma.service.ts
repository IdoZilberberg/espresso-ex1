import { Injectable, Logger } from '@nestjs/common';
import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

import { DEFAULT_DATABASE_URL } from './config.js';
import { PrismaClient } from './generated/prisma/client.js';

const shouldLogQueries = (): boolean =>
  process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Prisma');

  constructor() {
    const url = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
    super({
      adapter: new PrismaBetterSqlite3({ url }),
      log: shouldLogQueries() ? [{ emit: 'event', level: 'query' }] : [],
    });
  }

  async onModuleInit(): Promise<void> {
    if (shouldLogQueries()) {
      // Prisma types $on from the constructor's log option; that option is chosen at runtime
      // here, so the generic resolves to never and the event name needs a cast.
      this.$on('query' as never, (event: { query: string; params: string; duration: number }) => {
        this.logger.debug(`${event.query} -- params ${event.params} (${event.duration} ms)`);
      });
    }
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
