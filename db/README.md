# Database

This folder holds the database schema and migrations. The API reads and writes data through Prisma.

## Files

1. [`schema.prisma`](schema.prisma): the Prisma schema. It is the source of truth for the tables.
2. [`migrations/`](migrations/): SQL files made by `npm run db:migrate`. Commit them.
3. `dev.db`: the local SQLite file. Git ignores it. Set `DATABASE_URL` (for example `file:/path/to/other.db`) to use another file.

## Table `Issue`

| Column      | Type     | Notes                                                   |
| ----------- | -------- | ------------------------------------------------------- |
| id          | integer  | Primary key, counts up by itself.                       |
| title       | text     | Required.                                               |
| description | text     | Required.                                               |
| siteId      | integer  | Required. Foreign key to `Site.id`.                     |
| severity    | enum     | `minor`, `major` or `critical`.                         |
| status      | enum     | `open`, `in_progress` or `resolved`. Default `open`.    |
| createdAt   | datetime | Default: the time of insert. The CSV import can set it. |
| updatedAt   | datetime | Prisma sets it on every update.                         |

## Table `Site`

| Column    | Type     | Notes                             |
| --------- | -------- | --------------------------------- |
| id        | integer  | Primary key, counts up by itself. |
| name      | text     | Required and unique.              |
| location  | enum     | `US`, `UK`, `EU` or `JP`.         |
| createdAt | datetime | Default: the time of insert.      |

A site that has issues cannot be deleted (the foreign key uses `RESTRICT`).

The migration `20261130090000_sites` moved the old `Issue.site` text into this table. It sets the location from the site number: 1xx is US, 2xx is EU, 3xx is UK, 4xx is JP. A site name that matches no rule stops the migration.

Prisma stores each enum as a text column. SQLite has no enum type, so the database does not check the values. The API checks them with Zod.

## Indexes

1. `status`, `severity`: the list page filters on them, and the dashboard counts by them.
2. `createdAt`: the list is sorted by it.
3. `siteId`: the list joins issues to their site.

## Why SQLite and Prisma

1. SQLite is one file. A new clone runs with no database server.
2. Prisma gives a typed client and versioned migrations. It hides the SQL, so the API logs every query in development.
3. On AWS, the SQLite file lives on its own disk (EBS), with daily snapshots. See [docs/AWS.md](../docs/AWS.md).

## Path to Postgres

1. Change `provider` in [`schema.prisma`](schema.prisma) to `postgresql`.
2. Replace the SQLite driver adapter in [`server/src/prisma.service.ts`](../server/src/prisma.service.ts) with the Postgres adapter.
3. Make the migrations again on an empty Postgres database. Old SQLite migrations do not work on Postgres.
4. Check the title search. The raw `instr(lower(title), ...)` query in `IssuesService` is written for SQLite. Prisma `contains` may treat `_` and `%` as wildcards; an existing API test checks this.
