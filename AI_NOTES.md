# AI Notes

> DRAFT — to be written by the developer. The facts under each heading were collected during the work, as material.

## 1. What I asked the AI to build, and what I wrote or changed myself

- The developer made every stack and process decision (see `docs/PLAN.md`, section III). The AI (Claude Code, Opus) proposed options and wrote the plan.
- The AI wrote the shared contract, the E2E test and the README. Two Sonnet subagents wrote the server and the frontend in parallel, test-first.

## 2. One place where the AI was wrong, and how I noticed

Candidates:
- The first search used Prisma `contains` (SQL `LIKE`). A test showed that `_` matched any character. The fix uses a literal match.
- The AI first recommended a CommonJS server with Jest. It also wrote that `:memory:` SQLite would work for tests, which is not true with Prisma.
- When logging developer decisions, the AI wrote reasons the developer never gave. The AI caught this and replaced them with "Not stated".

## 3. One AI suggestion I rejected, and why

Candidate: the AI recommended CommonJS for the server, to keep Jest. The developer chose ESM everywhere with Vitest, to avoid two competing module systems.

## 4. Roughly how long I spent in total

TODO
