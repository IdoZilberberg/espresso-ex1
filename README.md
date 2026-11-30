# Trial Issue Log

A small app to track issues found during a clinical-trial site visit. 

You can create, edit, resolve and delete issues, filter the list, import a CSV file, and see counts on a dashboard.

## See Also

1. [AI_NOTES.md](AI_NOTES.md): how AI tools were used.
2. [PRODUCT_NOTES.md](PRODUCT_NOTES.md): thoughts about the product.
3. [docs/PLAN.md](docs/PLAN.md): the plan and every decision, with reasons.
4. [docs/AWS.md](docs/AWS.md): the AWS deployment: requirements, decisions and components.
5. [issues.csv](issues.csv): original sample data, 8 issues.
6. [more_issues.csv](more_issues.csv): more sample data, 200 issues over about 21 months.

## Repository access

This repository is public until the review is complete.

## Architecture

### Tiers

Three tiers, in one npm package with one `node_modules`:

| Folder | Content |
|---|---|
| [`server/`](server/) | API: NestJS, Prisma, SQLite |
| [`frontend/`](frontend/) | UI: React 19, Vite, Mantine, TanStack Query |
| [`shared/`](shared/) | Zod schemas and types used by both the API and the frontend |
| [`db/`](db/) | Prisma schema, migrations, and a description of the tables ([db/README.md](db/README.md)) |
| [`e2e/`](e2e/) | Playwright end-to-end test |

### Components

![Component diagram: frontend, server and database tiers, the shared contract and the tests](docs/App_Architecture.svg)

### AWS deployment

![AWS deployment: CloudFront, S3, EC2 with Docker, SQLite on EBS, monitoring, managed by Terraform](docs/AWS_Architecture.svg)

Details are in the "Deploy" section and in [docs/AWS.md](docs/AWS.md).

### API

Base path `/api`. JSON in and out. Bad input returns `400`:

```json
{ "statusCode": 400, "error": "Bad Request", "message": "Validation failed", "details": [{ "path": "title", "message": "..." }] }
```

| # | Method and path | Result |
|---|---|---|
| 1 | `GET /api/health` | `{ "status": "ok" }` |
| 2 | `GET /api/issues?q=&status=&severity=&page=&pageSize=&sortBy=&sortDir=` | `{ items, total, page, pageSize }`. `sortBy`: `id`, `title`, `site`, `severity`, `status` or `createdAt` (default). `sortDir`: `asc` or `desc` (default) |
| 3 | `GET /api/issues/stats` | `{ byStatus, bySeverity, byMonth }`. `byMonth` is `[{ month, count }]`, for example `{ "month": "2025-03", "count": 8 }` |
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

## Running locally

Tested under Node 26.

```sh
nvm use
npm install
npm run db:migrate   # creates db/dev.db
npm run db:seed      # adds some sample sites, then imports issues.csv
npm run dev                    # API on :3000, UI on http://localhost:5173
```

The frontend dev server forwards `/api` to the API, so open http://localhost:5173.

Do not skip `npm run db:seed`, or add your sites on the Admin page first. The CSV import rejects a row whose site does not exist. Importing the more_issues.csv will partially fail because of missing Sites (on purpose - demonstrates how the user should recover from bad data)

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

1. **API tests** ([`server/test/`](server/test/), 99 tests). They call the real NestJS app over HTTP against a real SQLite file. This tests validation, filters, sort, paging, counts and CSV import.
2. **Contract tests** ([`shared/index.test.ts`](shared/index.test.ts), 34 tests). The API and the UI both use the types under shared/, so the tests guard against accidental breaks there.
3. **UI tests** ([`frontend/src/`](frontend/src/), 78 tests). They check that the UI sends the right requests and shows the right errors. `fetch` is replaced with a fake.
4. **One end-to-end test** ([`e2e/issues.e2e.ts`](e2e/issues.e2e.ts)). It checks that the three tiers work together: create, import, search, resolve, dashboard counts, delete.

All tests were written before the code (TDD style though it's overkill for this small app), and seen failing first, with two exceptions. The end-to-end test was written after the features, so it was checked by breaking a label on purpose.

### Tests to add next, in order

1. End-to-end: edit an issue, filter by status and severity, page through a long list, import a CSV file with bad rows.
2. API: concurrent updates to the same issue.
3. Accessibility checks on all three pages (Issues, Dashboard, Admin).
4. Load test of the list with many thousands of issues. The search loads matching ids first, which gets slow on a very large table.

## Styling

Colours, fonts and radii are set once in the Mantine theme ([`frontend/src/theme.ts`](frontend/src/theme.ts)). Layout and look of our own components live in CSS modules (`*.module.css`) next to each component, so the TSX holds no inline styles. Fonts are npm packages (`@fontsource`), so the app makes no requests to outside servers.

## Choices and trade-offs

1. **NestJS.** Modules, dependency injection and pipes give a clear structure that a team can grow. The cost is more boilerplate than a minimal framework.
2. **SQLite through Prisma.** See "Database" below.
3. **React with Mantine.** See "Frontend" below.
4. **One Zod contract in [`shared/`](shared/).** The API and the UI validate with the same schemas, so they cannot disagree.
5. **ESM everywhere, compiled with SWC.** One module system. The API restarts in about one second after a change.
6. **Sites have their own table.** The homework describes `site` as a text field. Here an issue points to a row in the Site table, so a typing mistake cannot create a new site, and each site has one location. Responses still include the site name in `site`. Create and update requests send `siteId`.
7. **Default sort.** The table opens sorted by severity (Critical first), and newest first within each severity. The homework asks for newest first: click "Created" once. The API default is newest first.
8. **Not done yet:** authentication and an audit trail of changes. See [docs/PLAN.md](docs/PLAN.md).

### Database

1. **For this assignment:** SQLite is one file. A reviewer runs the app with no database server. Prisma gives typed queries and versioned migrations.
2. **The limits of SQLite:** one writer at a time, and the data lives on the disk of one server. On AWS, the only backup is a daily snapshot of that disk (see "Deploy").
3. **For production:** use a managed relational database. The data is relational: issues belong to sites, and users and an audit trail would also link to issues. Postgres is the main candidate, but this is not decided. The tables are described in [db/README.md](db/README.md).

### Frontend

1. **For this assignment:** the reviewer's team uses React (assignment §3.4). Mantine gives ready-made tables, forms and dialogs, so there is little styling code. TanStack Query loads, caches and refreshes the server data. Vite starts and rebuilds fast.
2. **For production and growth:** the build is static files, so it can be served from a content delivery network and scaled apart from the API. The shared Zod schemas keep the frontend and the API in step as the product grows.
3. **To add before production:** sign-in, error monitoring, accessibility checks, and splitting the JavaScript bundle (the build warns that it is larger than 500 kB).

## Deploy

**Live app:** https://d3fbqnc68dj3ig.cloudfront.net (AWS, `us-east-1`). The requirements, the components and a diagram are in [docs/AWS.md](docs/AWS.md). The plan and every decision are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

1. **Services:** Amazon CloudFront gives one HTTPS address. It serves the frontend from a private S3 bucket and sends `/api` to the API. The API runs in Docker on one `t3.micro` EC2 server. The SQLite file lives on its own EBS disk at `/data`, so it survives a server replacement.
2. **Why:** it fits the AWS free tier, the frontend needs no change and no cross-origin setup, and local development stays the same.
3. **Infrastructure:** Terraform in [infra/](infra/) creates every resource. The Terraform state is in an S3 bucket.
4. **Release:** [scripts/deploy.sh](scripts/deploy.sh) runs the tests, builds the frontend and the API image (tagged with the git commit), uploads the frontend, and restarts the API through AWS Systems Manager. The container applies the database migrations when it starts. The script stops if the app code has uncommitted changes. Last, it checks `/api/health`. To roll back, check out the earlier commit and run the script again.
5. **Practices:** no SSH port; the server accepts traffic only from CloudFront; no access keys on the server; daily disk snapshots, kept 7 days; a CloudWatch dashboard and four email alarms; a monthly budget alert.
6. **No sign-in, on purpose:** it is outside the time box. Anyone with the address can change the data. See [docs/AWS.md](docs/AWS.md), III.2.

To deploy from a new clone (needs the AWS CLI, Terraform and Docker):

```sh
export AWS_PROFILE=<your profile>
cp infra/terraform.tfvars.example infra/terraform.tfvars   # set alert_email
terraform -chdir=infra init
terraform -chdir=infra apply
scripts/deploy.sh
```

The state bucket name in `infra/versions.tf` belongs to one AWS account. Another account must create its own bucket first ([docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), step 3).
