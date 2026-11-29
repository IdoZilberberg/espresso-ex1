# AI Notes

## 1. What I asked the AI to build, and what I wrote or changed myself

### My comments

1.1 I asked the AI to create a 3-tier app (front, back, db). 
I decided on the high-level techs, either from personal experience or by comparing options provided by Claude. 

1.2 I optimized for simplicity of development, less code, and best practices. 
The rationale is that given this is a POC-style project, I want it up and running in a short time, and to have fast iteration (which makes a dramatic difference in dev speed and quality in my experience). 

### Claude comments

1.3 The developer made every stack and process decision (see [`docs/PLAN.md`](docs/PLAN.md), section III). The AI (Claude Code, Opus) proposed options and wrote the plan.

1.4 The AI wrote the shared contract, the E2E test and the README. Two Sonnet subagents wrote the server and the frontend in parallel, test-first.

## 2. One place where the AI was wrong, and how I noticed

### My comments

2.1 In the choice between having 2 module systems - CommonJS for backend (Jest needed it) and ESM for frontend - vs having a single module system - ESM for all - I chose ESM for all the repo, even though it meant using Vitest, which I had never worked with. I consulted and found that Vitest is quite similar to Jest, which I already knew, and the benefit was a simpler arch throughout the app.

2.2 Testing / DB

### My comments

To do: add my comments

### Claude comments

Candidates:

2.3 The first search used Prisma `contains` (SQL `LIKE`). A test showed that `_` matched any character. The fix uses a literal match.

2.4 The AI first recommended a CommonJS server with Jest. It also wrote that `:memory:` SQLite would work for tests, which is not true with Prisma.

2.5 When logging developer decisions, the AI wrote reasons the developer never gave. The AI caught this and replaced them with "Not stated".

## 3. One AI suggestion I rejected, and why

### My comments

3.1 Claude suggested using Espresso in the app's wording. I rejected it on the grounds of this app being a simple demo that must not confuse any reader with any affiliation to the real company.

3.2 UI changes I asked for after using the app:

3.2.1 A Clear button resets the search, status and severity filters above the Issues table.

3.2.2 The Issues table sorts on its 6 columns, starting with a read-only ID column (the database ID). The API sorts, so the order covers all pages, not only the current page.

3.2.2.1 The table opens sorted by severity (Critical first), newest first within each severity. A small X next to ID ("Default sort") restores this order.

3.2.3 The "Actions" heading is gone, so the row buttons do not look like a 6th data column.

3.2.4 Create Issue moved into a dialog, opened by a "+ Create Issue" button (plus icon) at the top right.

3.2.5 The app name and titles now use the body sans-serif font (Inter Tight), not the serif font.

Candidate: the AI recommended CommonJS for the server, to keep Jest. The developer chose ESM everywhere with Vitest, to avoid two competing module systems.

3.3 Sometimes Claude need to be kicked to be unblocked - for example it kept asking about migrating the DB on every schema change until I explained at some length that this is a POC and it should just change the schema and fix the data - on prod we would of course do a proper migration.

## 4. Roughly how long I spent in total

### My comments

4.1 About 3-4 hours on Phase I:

4.1.1 Setting up the Mac with global Claude rules and skills (cognitive-load for code, EVERYTHING is numbered in chat sessions, hard rules as guards against accidental deletions, etc.)

4.1.2 Prep of the repo with README.md, initial PLAN.md with the 2 phases

4.1.3 Actual coding (took a few minutes of Claude work)

4.1.4 Theming the default useless Look & Feel into something less objectionable, more in line with the Espresso theme.

4.1.5 Revisiting the tests

4.2 <TODO: estimate Phase II: AWS>

Not implemented yet. If I don't get to it, this is how this section remains.
