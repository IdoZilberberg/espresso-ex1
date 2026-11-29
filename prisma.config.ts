import { defineConfig } from 'prisma/config';

import { DEFAULT_DATABASE_URL } from './server/src/config.ts';

export default defineConfig({
  schema: 'db/schema.prisma',
  migrations: { path: 'db/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL },
});
