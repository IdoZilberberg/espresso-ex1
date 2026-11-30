# PLAN — Trial Issue Log

Source: [homework md](./Espresso%20home%20assignment%20-%20Founding%20Engineer.md). References such as §4.2 point to sections of that file.

## Next Steps

1. Developer: review and approve the assumptions listed in I.4. → I.4
2. Developer: write [`AI_NOTES.md`](../AI_NOTES.md) and [`PRODUCT_NOTES.md`](../PRODUCT_NOTES.md) (drafts with collected facts exist). → I.2, step 6
3. Developer: after the review, remove the AWS resources. → [DEPLOYMENT.md](DEPLOYMENT.md), step 9

---

## I. Phase I — All features, running locally

**Definition of done:**

1. A new clone of the repo runs locally with the commands in [`README.md`](../README.md).
2. Every feature in §4, §5, §7, §8 and §10 works across all three tiers: database, API and frontend.
3. All deliverables in §12.1 exist.

### I.0 Local environment

1. nvm 0.41.0.
2. Node v26.13.1, the default version in nvm. Node 26 is the pinned version for this repo.
3. npm 11.20.0.

### I.1 Decision log

| # | Area | Decision | Rejected | Reasoning |
|---|------|----------|----------|-----------|
| D1 | Repo | npm. One [`package.json`](../package.json) and one `node_modules` at the root; folders [`server/`](../server/), [`frontend/`](../frontend/), [`shared/`](../shared/), [`db/`](../db/). (npm workspaces at first; replaced by U15.) | pnpm; Nest monorepo mode; Nx; npm workspaces | npm is the industry standard. It ships with Node, so there is nothing extra to install. It avoids possible pnpm compatibility problems. We know it well. The folder layout matches §12.1. |
| D2 | Backend | NestJS (TypeScript, Node LTS) | Fastify, Hono | We know NestJS. It imposes a structure (modules, dependency injection, validation pipes), and that structure is easy to explain (§13.1). Unproven hypothesis: AI tools work better inside a strict structure. Cost: more boilerplate code. |
| D3 | Database access | SQLite through Prisma (migrations and a typed client) | Drizzle, raw SQL | The code is simpler, but the SQL is hidden. To see the SQL, we log Prisma queries now. In production, we monitor slow queries in the database. We expect Prisma to be easy to use; this is intuition, based on Mongoose, which is similar. For production, we move to a managed relational database. Postgres is the main candidate. Phase II kept SQLite on AWS (U27, [AWS.md](AWS.md)). |
| D4 | Frontend | React 19, Vite, TypeScript, TanStack Query, React Router, Mantine | shadcn/ui | Mantine is an industry standard. It installs as a normal npm package. shadcn/ui needs its own CLI to copy components into the repo. That is one more build step, and we already have enough. |
| D5 | Validation | Zod schemas in [`shared/`](../shared/), used by the API and by the frontend forms | class-validator | The `Issue` contract is defined in one place. The API returns 400 on bad data (§5). |
| D6 | Tests | Vitest for all unit and API tests: Vitest and Supertest for the API, with a new temporary SQLite file for each test file (in-memory SQLite does not work with Prisma: each connection gets its own empty database); Vitest and Testing Library for the frontend. Playwright for E2E (end-to-end) tests in the browser. All in Phase I. | Jest; E2E tests later | We take testing seriously from the start. One root command, `npm test`, runs all tests (§10). One test runner for the whole repo, with native ESM support (D8). Jest's ESM support is still experimental. We do not know Vitest yet; we accept that cost. |
| D7 | Process | TDD: write a test, run it and see it fail, write the code, run the test and see it pass | Tests after code | Follows from D6. We may drop TDD if it is too slow for the time limit. If we drop it, we record that here. |
| D8 | Module system and compiler | ESM in every package ([`server/`](../server/), [`frontend/`](../frontend/), [`shared/`](../shared/)). No CommonJS. SWC compiles the server (`swc --watch` plus `node --watch`; the Nest CLI is not needed), and `unplugin-swc` does the same in Vitest. | CommonJS server; `tsc`; `tsx`/esbuild | One module system, not two. Fast restarts. NestJS needs decorator metadata, so the server needs a compiler. SWC emits that metadata and is fast; esbuild does not emit it. If missing ESM support blocks development, we revisit this decision. |

### I.2 Steps

Status on 2026-11-29: steps 1–5 are done. Step 6 is done except [`AI_NOTES.md`](../AI_NOTES.md) and [`PRODUCT_NOTES.md`](../PRODUCT_NOTES.md), which are drafts for the developer. A new clone from GitHub was checked with the README commands: install, migrate, seed, `npm test` (143 unit and API tests, 1 end-to-end test), lint, typecheck and `npm run dev` all work.

Every step uses TDD (D7). Each feature gets its tests in the same step, not in step 5.

1. Set up the repo: workspaces, TypeScript config, lint and format, root scripts (`dev`, `test`, `lint`). Set up Vitest and Playwright first. Then add a health endpoint and an empty frontend page, each with its test.
2. Database: the `Issue` model (§4.1.1), enums for `severity` and `status`, and indexes on `status`, `severity` and `createdAt`. A migration. A [`db/README.md`](../db/README.md).
3. API:
   - 3.1 Create, read (list and detail), update and delete on `/issues`.
   - 3.2 List parameters: `q` (search in title), `status`, `severity`, sort by `createdAt` descending, pagination (§14.2).
   - 3.3 `GET /issues/stats`: counts by status and by severity.
   - 3.4 `POST /issues/import`: upload a CSV file, validate each row, report which rows were accepted and which were rejected.
   - 3.5 Validation and an error handler, so that every 400 and 404 response has the same JSON shape.
4. Frontend:
   - 4.1 Issues page: create form, filters, table, Edit / Resolve / Delete buttons, CSV upload (§8.1).
   - 4.2 Dashboard page: counts by status and by severity (§8.2).
   - 4.3 Navigation between the two pages.
5. Missing tests (§10): add the edge cases and CSV error rows not yet covered. Add one E2E test of the main user flow. Write the testing section of the README (§10.1, §10.2).
6. Documents and deliverables: [`README.md`](../README.md) (setup, run, tests, endpoints, trade-offs), [`issues.csv`](../issues.csv), [`AI_NOTES.md`](../AI_NOTES.md) or the `/export` file, [`PRODUCT_NOTES.md`](../PRODUCT_NOTES.md).

### I.3 Possible non-functional additions (not scheduled; we decide later)

1. Audit trail of changes to issues: who changed what, and when. This matters for clinical-trial records.
2. Simple authentication with one hardcoded user (§14.3).
3. Structured logging with request IDs.
4. Docker Compose, to run the whole app locally with one command.
5. CI (continuous integration) on GitHub Actions: lint, type check, tests.
6. Remove the `overrides` in [`package.json`](../package.json) (U18) when stable Prisma (7.11 or 8) and `@swc/cli` no longer depend on the vulnerable versions. Check with `npm audit`.

### I.4 Assumptions made during implementation (waiting for approval)

1. `id` is an auto-increment integer.
2. Every issue has a site from the `Site` table (it was free text at first; see [`db/README.md`](../db/README.md)). Site name at most 100 characters, title at most 200, description at most 5000.
3. Create sets status to `open`. Any status can change to any other status; a resolved issue can be reopened.
4. Delete is a hard delete. No audit trail yet (I.3.1).
5. CSV import: required columns are `title`, `description`, `site`, `severity`. `status` (blank means `open`) and `createdAt` (blank means now) are optional. `updatedAt` is set equal to `createdAt`. Good rows are saved in one transaction; bad rows, including rows with an unknown site, are skipped and reported by line number. Importing the same file twice creates duplicates. Maximum file size 1 MB.
6. Search on title is a literal, case-insensitive substring match (ASCII letters only, as in SQLite).
7. API under `/api`, no version prefix. Updates use PATCH. The list returns `{ items, total, page, pageSize }`, default page size 20, maximum 100.
8. The frontend reaches the API through the Vite dev proxy. CORS is off.
9. Lint and format: ESLint and Prettier.
10. Work is committed directly to `master` (U22). Branch naming (a5 item 15) is not decided.
11. npm 11 blocks install scripts by default. These were approved in [`package.json`](../package.json) (`allowScripts`): `better-sqlite3`, `@prisma/engines`, `prisma`, `@swc/core`, `fsevents`.

---

## II. Phase II — Deploy on AWS free tier (outline only)

Status on 2026-11-30: deployed. The outline below is the first draft. The requirements, decisions and components are in [AWS.md](AWS.md); the plan is in [DEPLOYMENT.md](DEPLOYMENT.md).

**Definition of done:** the app is available at a public URL. The deployment can be repeated, and [`README.md`](../README.md) explains how (§9, §12.2).

1. Check which free tier the AWS account has: the older 12-month free tier, or the credit-based plan for newer accounts. [Assumption: not checked yet.]
2. Choose a target. Options:
   - 2.1 One EC2 server: Docker, SQLite on an EBS disk, Nginx serving the built frontend. This is the cheapest option and the closest to the local setup.
   - 2.2 S3 and CloudFront for the frontend; the API on EC2 or Lambda; Postgres on RDS. This is closer to a production setup, but has more services to manage.
3. Infrastructure as code (tool not chosen yet), and a deployment script or CI job.
4. Secrets, HTTPS, and backups of the database file: not decided yet.
5. **Reminder:** when the deployment is done, update [`README.md`](../README.md): add a "Deploy" section (§9, §12.1.1) with the steps and the reasons for the approach, and add the AWS URL (§12.2).

---

## III. Developer Decisions

This section lists every decision the developer made explicitly, for the homework review. Each entry gives the developer's reason. The full technical reasoning is in I.1.

| # | Date | Decision | Developer's reason | Recorded in |
|---|------|----------|--------------------|-------------|
| U1 | 2026-11-29 | Scope is at least the homework. Non-functional requirements may be added later. | Founding-engineer role. | I.3 |
| U2 | 2026-11-29 | Phase I: all homework features. Done when the app runs locally with all features. | Not stated. | I |
| U3 | 2026-11-29 | Phase II: deploy on AWS free tier. Outline only for now. | Not stated. (The homework puts AWS deployment last, §1.) | II |
| U4 | 2026-11-29 | npm, not pnpm. | Industry standard. Ships with Node. Avoids possible pnpm compatibility problems. Developer has used npm a lot. | D1 |
| U5 | 2026-11-29 | NestJS for the backend. | Known framework with an imposed structure. Intuition, not proven: AI tools work better with it. Developer has used NestJS before. | D2 |
| U6 | 2026-11-29 | Prisma for database access. | Simpler code, even though it hides the SQL. The SQL is made visible through query logging and slow-query monitoring. Developer friendly. Intuition, based on experience with Mongoose. | D3 |
| U7 | 2026-11-29 | Mantine for frontend components, not shadcn/ui. | Industry standard. A normal npm package. shadcn/ui needs its own CLI, which is one more build step. | D4 |
| U8 | 2026-11-29 | Playwright E2E tests are part of Phase I. | Testing is taken seriously from the start. | D6 |
| U9 | 2026-11-29 | TDD: write a test, run it and see it fail, write the code, run the test and see it pass. | Testing is taken seriously from the start. May be dropped if too heavy. | D7 |
| U10 | 2026-11-29 | Repo rule for code comments: add a comment only when the code cannot be understood without it. | Not stated. Examples of valid comments given: an unexpected external API contract, or a business rule that looks arbitrary. | [`CLAUDE.md`](../CLAUDE.md) |
| U11 | 2026-11-29 | Repo rules for low cognitive load in code, and plain English in documents. | For the code reviewer of this repo. | [`CLAUDE.md`](../CLAUDE.md) |
| U12 | 2026-11-29 | Local environment: nvm 0.41.0, Node v26.13.1 (nvm default), npm 11.20.0. | Already installed. | I.0 |
| U13 | 2026-11-29 | ESM in every package. No CommonJS. SWC compiles the server. | One module system, not two competing systems. Fastest developer iteration. Revisit if missing ESM support blocks development. | D8 |
| U14 | 2026-11-29 | Vitest for all unit and API tests. No Jest. | Vitest supports ESM natively. Developer does not know Vitest yet, and accepts that cost. | D6 |
| U15 | 2026-11-29 | Refactor for the least code: one [`package.json`](../package.json) and one `node_modules`, DRY, no code that is not needed. Duplication only later, as an optimisation, after discussion. | This is a first draft. | Whole repo |
| U16 | 2026-11-29 | Accept behaviour changes that remove code: a file over 1 MB returns 413 (not 400); `:id` uses Nest's `ParseIntPipe` (`0` and `-1` return 404); the "Required" message lives in the shared schemas. | Least code. | [`server/`](../server/), [`shared/`](../shared/) |
| U17 | 2026-11-29 | Keep the `/api/health` endpoint and the seed script. | Not stated. | [`server/`](../server/) |
| U18 | 2026-11-29 | Remove the npm audit warnings by upgrading packages. Stop if code must change. | Security: vulnerable packages are acceptable only in a first version. | [`package.json`](../package.json) (`overrides`: `effect` 3.22.5, `minimatch` 11.0.9) |
| U19 | 2026-11-29 | An `:id` beyond Prisma's 32-bit `Int` range returns `400 "Invalid request"`: the error filter maps Prisma's validation error to 400. | Not stated. | [`server/src/api-exception.filter.ts`](../server/src/api-exception.filter.ts) |
| U20 | 2026-11-29 | Do not commit yet. (Replaced by U22.) | Not stated. | I.4.10 |
| U21 | 2026-11-29 | Add `npm run db:studio` (Prisma Studio, with a `file://` URL). | Not stated. | [`package.json`](../package.json), [`README.md`](../README.md) |
| U22 | 2026-11-29 | Commit all Phase I work directly to `master` and push. No feature branch. | Not stated. | I.4.10 |
| U23 | 2026-11-29 | UI look: logo [`img/hw-logo1.png`](../img/hw-logo1.png); theme similar to the company's site (colours, fonts); footer with About, Contact us (email), Privacy (coming soon), author line; a feedback widget that is a labelled demo; ISO 8601 build time at the very bottom, no build number. The company's name must not appear in the UI or in code, only in `.md` files. | The app looked ugly. | [`frontend/`](../frontend/) |
| U24 | 2026-11-29 | Styling follows Mantine best practice: theme in `theme.ts`, CSS modules for our components. Replaces the request for CSS that is fully separate from the TSX. | Not stated. | [`README.md`](../README.md) "Styling" |
| U25 | 2026-11-29 | All assets offline: fonts from npm (`@fontsource`), no requests to outside servers. | Not stated. | [`package.json`](../package.json) |
| U26 | 2026-11-29 | Add "Future features" with a mobile app to [`PRODUCT_NOTES.md`](../PRODUCT_NOTES.md). | Not stated. | [`PRODUCT_NOTES.md`](../PRODUCT_NOTES.md) |
| U27 | 2026-11-30 | Phase II database: keep SQLite, on its own EBS volume on the EC2 server. Not RDS Postgres for now. | Not stated. Postgres would change local development and tests. | [`DEPLOYMENT.md`](DEPLOYMENT.md) I.3, I.6 |
| U28 | 2026-11-30 | No sign-in on the deployed app. | Outside the time box. Later options: a mocked user and password, or Amazon Cognito for real users or single sign-on. The developer does not favour Cognito: its user search is weak, which is inconvenient at scale. | [`AWS.md`](AWS.md) III.2 |

---

## IV. Token usage

| # | Date | Work | Agent and model | Tokens | Tool calls | Duration |
|---|------|------|-----------------|--------|------------|----------|
| IV.1 | 2026-11-29 | Phase I: server and database | Subagent, Sonnet | 102,601 | 36 | 8.2 min |
| IV.2 | 2026-11-29 | Phase I: frontend | Subagent, Sonnet | 94,892 | 23 | 4.5 min |
| IV.3 | 2026-11-29 | Planning, shared contract, E2E test, README, review of subagent work | Main session, Opus | Context: about 117k tokens in messages at the end of Phase I. `/usage`: 28% at the same point. | — | — |
| IV.4 | 2026-11-29 | Refactor to one package, DRY (U15) | Subagent, Sonnet | 133,834 | 36 | 6.4 min |
| IV.5 | 2026-11-29 | Phase II deployment plan, [DEPLOYMENT.md](DEPLOYMENT.md) | Main session, Opus, effort High | Not measured | 8 | — |

Notes on IV.3:

1. The 117k is the size of the conversation context, not the total tokens processed. Each turn re-reads the context, so the total processed is higher; most of it is served from the prompt cache.
2. The 28% is the figure `/usage` showed. Assumption, not checked: it includes the subagents in IV.1 and IV.2.
