# Trial Issue Log

A small app to track issues found during a clinical-trial site visit. You can create, edit, resolve and delete issues, filter the list, import a CSV file, and see counts on a dashboard.

Three tiers, in one npm package with one `node_modules`:

| Folder | Content |
|---|---|
| [`server/`](server/) | API: NestJS, Prisma, SQLite |
| [`frontend/`](frontend/) | UI: React 19, Vite, Mantine, TanStack Query |
| [`shared/`](shared/) | Zod schemas and types used by both the API and the frontend |
| [`db/`](db/) | Prisma schema, migrations, and a description of the table ([db/README.md](db/README.md)) |
| [`e2e/`](e2e/) | Playwright end-to-end test |

The plan and every decision, with reasons, are in [docs/PLAN.md](docs/PLAN.md).

## Run locally

Requirements: Node 26 (see [`.nvmrc`](.nvmrc)) and npm 11.

```sh
nvm use
npm install
npm run db:migrate   # creates db/dev.db
npm run db:seed      # adds the sample sites, then imports issues.csv
npm run dev                    # API on :3000, UI on http://localhost:5173
```

The frontend dev server forwards `/api` to the API, so open http://localhost:5173.

If port 3000 or 5173 is busy, run `PORT=3001 API_TARGET=http://localhost:3001 npm run dev`. The UI then takes the next free port, which it prints.

To view and edit the database in the browser, run `npm run db:studio` (Prisma Studio).

## Tests

```sh
npx playwright install chromium   # once
npm test
```

`npm test` runs the unit and API tests (Vitest, one config at the root), then the end-to-end test (Playwright). The end-to-end test starts its own API on port 3100 with a new temporary database, and its own UI on port 5174. It does not touch `db/dev.db`.

Other checks: `npm run lint`, `npm run typecheck`.

### Which tests, and why first

1. **API tests** ([`server/test/`](server/test/), 98 tests). They call the real NestJS app over HTTP against a real SQLite file. Most real bugs in this app live here: validation, filters, sort, paging, counts and CSV import. One of them found a real bug: an underscore in the search box matched any character, because SQL `LIKE` treats `_` as a wildcard.
2. **Shared schema tests** ([`shared/index.test.ts`](shared/index.test.ts), 34 tests). The API and the UI both trust these schemas, so a mistake here breaks both.
3. **UI component tests** (`frontend/src/**/*.test.tsx`, 58 tests). They check that the UI sends the right requests and shows the right errors. `fetch` is replaced with a fake.
4. **One end-to-end test** ([`e2e/issues.e2e.ts`](e2e/issues.e2e.ts)). It checks that the three tiers work together: create, import, search, resolve, dashboard counts, delete.

All tests were written before the code, and seen failing first, with two exceptions. The end-to-end test was written after the features, so it was checked by breaking a label on purpose. A few API cases were added during a fix. See [docs/PLAN.md](docs/PLAN.md), D7.

### Tests to add next, in order

1. End-to-end: edit an issue, filter by status and severity, page through a long list, import a CSV file with bad rows.
2. API: concurrent updates to the same issue.
3. Accessibility checks on both pages.
4. Load test of the list with many thousands of issues. The search loads matching ids first, which gets slow on a very large table.

## API

Base path `/api`. JSON in and out. Bad input returns `400`:

```json
{ "statusCode": 400, "error": "Bad Request", "message": "Validation failed", "details": [{ "path": "title", "message": "..." }] }
```

| # | Method and path | Result |
|---|---|---|
| 1 | `GET /api/health` | `{ "status": "ok" }` |
| 2 | `GET /api/issues?q=&status=&severity=&page=&pageSize=&sortBy=&sortDir=` | `{ items, total, page, pageSize }`. `sortBy`: `id`, `title`, `site`, `severity`, `status` or `createdAt` (default). `sortDir`: `asc` or `desc` (default) |
| 3 | `GET /api/issues/stats` | `{ byStatus, bySeverity }` |
| 4 | `GET /api/issues/:id` | One issue, or `404` |
| 5 | `POST /api/issues` | `201` and the new issue. Status defaults to `open` |
| 6 | `PATCH /api/issues/:id` | The updated issue. Send only the fields to change |
| 7 | `DELETE /api/issues/:id` | `204` |
| 8 | `POST /api/issues/import` | Form field `file`, a CSV file of at most 1 MB (larger returns `413`). Returns `{ imported, rejected: [{ row, errors, csvLine }], csvHeader }` |
| 9 | `GET /api/sites` | All sites, `[{ id, name, location }]`, sorted by name |
| 10 | `POST /api/sites` | `201` and the new site. Body `{ name, location }`; `location` is `US`, `UK`, `EU` or `JP`. A name that exists returns `409` |

Examples:

```sh
curl -X POST localhost:3000/api/issues -H 'Content-Type: application/json' \
  -d '{"title":"Late visit","description":"Week 4 visit on week 6","siteId":2,"severity":"minor"}'
curl 'localhost:3000/api/issues?q=consent&status=open'
curl -X PATCH localhost:3000/api/issues/1 -H 'Content-Type: application/json' -d '{"status":"resolved"}'
curl -F file=@issues.csv localhost:3000/api/issues/import
curl localhost:3000/api/issues/stats
```

CSV import: the header must have `title`, `description`, `site` and `severity`. `status` and `createdAt` are optional. Good rows are saved together in one transaction. Bad rows are skipped, and the response lists each one with its line number. The `site` column holds a site name. A row whose site is not in the Site table is rejected; add the site on the Admin page first.

## Styling

Colours, fonts and radii are set once in the Mantine theme ([`frontend/src/theme.ts`](frontend/src/theme.ts)). Layout and look of our own components live in CSS modules (`*.module.css`) next to each component, so the TSX holds no inline styles. Fonts are npm packages (`@fontsource`), so the app makes no requests to outside servers.

## Choices and trade-offs

1. **NestJS.** Modules, dependency injection and pipes give a clear structure that a team can grow. The cost is more boilerplate than a minimal framework.
2. **SQLite through Prisma.** No database server to install, and typed queries. For production, change the provider to Postgres; see [db/README.md](db/README.md).
3. **React with Mantine.** Ready-made tables, forms and modals. Mantine installs as a normal npm package.
4. **One Zod contract in [`shared/`](shared/).** The API and the UI validate with the same schemas, so they cannot disagree.
5. **ESM everywhere, compiled with SWC.** One module system. The API restarts in about one second after a change.
6. **Not done yet:** authentication, an audit trail of changes, and deployment to AWS. See [docs/PLAN.md](docs/PLAN.md).

## Other documents

1. [AI_NOTES.md](AI_NOTES.md): how AI tools were used.
2. [PRODUCT_NOTES.md](PRODUCT_NOTES.md): thoughts about the product.
3. [issues.csv](issues.csv): sample data.
