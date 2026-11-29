# The Trial Issue Log Project:

## 1. Goal

Build a system to track issues discovered during a clinical trial site visit. The app should let a user:

- 1.1 Create/edit/resolve issues
- 1.2 See a list with basic filters
- 1.3 View a simple dashboard (counts by status & severity)

The system should come with a clear Readme file to explain how can I run it on my local machine. The best-case scenario (and please leave it to the end), is a system that has a repository that I can pull from and a working version on AWS that I can try from my browser.

Please use your time wisely, it is not meant for you to dedicate more than 3-5 hours on the system (not including learning time if needed) - whatever you manage to do, please send it over, I will review it. After that we will be in touch and you can explain what you managed and didn’t manage to do in the time you had.

**Keep it simple, but working end-to-end at each point: database + backend API + frontend UI, deployed on AWS free tier is a +.**

## 2. AI Tools

You may use AI coding tools (Claude Code, Cursor, Copilot or similar). We use them every day too. We care about how you used them, not whether you did.

Please add to the repo either your AI session export (in Claude Code, the `/export` command)

or a short `AI_NOTES.md`, half a page is enough, covering:

- 2.1 What you asked the AI to build, and what you wrote or changed yourself
- 2.2 One place where the AI was wrong, and how you noticed
- 2.3 One AI suggestion you rejected, and why
- 2.4 Roughly how long you spent in total

## 3. Tech Constraints (must)

- 3.1 **Language/Runtime:** Node.js (LTS)
- 3.2 **Framework:** Any Node framework that works for you. Please explain your choice.
- 3.3 **Database:** Whatever you see fit - please explain what led you to the decision (for the home assignment, and if we would take this to production and grow the product)
- 3.4 **Frontend:** Your choice (we are using React) - please explain what led you to the decision (for the home assignment, and if we would take this to production and grow the product)
- 3.5 **Deploy:** AWS free tier

## 4. Core Features (what to build)

- 4.1 **CRUD for Issues**
    - 4.1.1 Fields:
        - 4.1.1.1 `id` (auto)
        - 4.1.1.2 `title` (string, required)
        - 4.1.1.3 `description` (text, required)
        - 4.1.1.4 `site` (string, e.g., “Site-101”)
        - 4.1.1.5 `severity` (enum: `minor | major | critical`)
        - 4.1.1.6 `status` (enum: `open | in_progress | resolved`)
        - 4.1.1.7 `createdAt` (datetime)
        - 4.1.1.8 `updatedAt` (datetime)
    - 4.1.2 Create, read (list + detail), update, delete.
- 4.2 **List & Filters**
    - 4.2.1 Table/list of issues with:
        - 4.2.1.1 Text search on `title`
        - 4.2.1.2 Filter by `status` and `severity`
        - 4.2.1.3 Sort by `createdAt` (desc)
- 4.3 **Dashboard**
    - 4.3.1 Simple counts:
        - 4.3.1.1 By `status` (open/in_progress/resolved)
        - 4.3.1.2 By `severity` (minor/major/critical)
- 4.4 **Import Data**
    - 4.4.1 Provide an **“Import CSV”** button or a **one-time script/endpoint** to ingest a provided CSV (see sample below).
    - 4.4.2 On success, show issues in the list.
- 4.5 **Basic UX**
    - 4.5.1 Clean page with:
        - 4.5.1.1 Create Issue form
        - 4.5.1.2 Issues table with filters
        - 4.5.1.3 Dashboard summary chips/cards

## 5. API - As you see fit.

Use JSON. Validate inputs; return 400s on bad data.

## 6. DB Schema  - as you see fit based on DB selection

Please explain your choice

## 7. A sample CSV that you used should be provided in the repo as `issues.csv`.

Here is an example:

```csv
title,description,site,severity,status,createdAt
Missing consent form,Consent form not in file for patient 003,Site-101,major,open,2025-05-01T09:00:00Z
Late visit,Visit week 4 occurred on week 6,Site-202,minor,in_progress,2025-05-03T12:30:00Z
Drug temp excursion,IP stored above max temp for 6 hours,Site-101,critical,open,2025-05-10T08:15:00Z
Unblinded email,Coordinator emailed treatment arm to CRA,Site-303,major,resolved,2025-05-14T16:00:00Z
```

## 8. Frontend (suggested)

- 8.1 Issues page:
    - 8.1.1 Top area: **Create Issue** form (title, description, site, severity)
    - 8.1.2 Filters: search box, dropdowns for status & severity
    - 8.1.3 Table of issues: title, site, severity, status, createdAt; actions: **Edit**, **Resolve** (sets status), **Delete**
    - 8.1.4 **Upload batch (from csv file)**
- 8.2 Dashboard page: two rows of chips graphs:
    - 8.2.1 `Open: X · In Progress: Y · Resolved: Z`
    - 8.2.2 `Minor: A · Major: B · Critical: C`
- 8.3 Navigation?
- 8.4 Other pages - as you see fit

## 9. Deployment & Architecture:

**You should be able to deploy your app to AWS using the free tier. Please explain (and, if possible, demonstrate) how you would push your app to the cloud. Describe the process and why you believe this is the best approach, as well as the best practices you follow.**

## 10. Tests (required)

Add the tests you think matter most for this app. What to test, at which level (unit, API, end-to-end) and how many is your call. We read that choice as part of the review.

The tests should run with a single command documented in the README. In the README, add a short testing section:

- 10.1 Which tests you wrote, and why those first
- 10.2 Which tests you would add next if you had more time, and in what order

## 11. Beyond the MVP

We build software for clinical trials. Once the MVP works, take a step back and think about the space and about what you built. Add a short `PRODUCT_NOTES.md` to the repo (one page at most, bullets are fine) with your thoughts on:

- 11.1 **The space:** Will you build something different or will you add something based on our domain?
- 11.2 **Growth:** if this MVP were in real use, what would you build next, and why those first?
- 11.3 **Gaps:** what would you need to improve or strengthen before trial teams rely on it every day?
- 11.4 **Assumptions:** if there are any assumptions you took along the way that worth mentioning.

We are not looking for market research or a polished document. We want to learn how you think about the product as well as the code. Plan around 30 minutes for this, as part of the time box.

## 12. Deliverables

- 12.1 **GitHub repo** with:
    - 12.1.1 `README.md` (setup, run, tests, deploy, endpoint examples, trade-offs)
    - 12.1.2 `server/` (or root) Node app code
    - 12.1.3 `frontend/` (if applicable) or templates
    - 12.1.4 `db/` (Schema/Tables/Description)
    - 12.1.5 Tests, runnable with one command from the README
    - 12.1.6 `AI_NOTES.md` or your AI session export (see AI Tools)
    - 12.1.7 `PRODUCT_NOTES.md` (see Beyond the MVP)
    - 12.1.8 `issues.csv`
- 12.2 **Working AWS URL,** we can open - if you managed to push it to AWS
- 12.3 Input validation + minimal error handling

## 13. What we’ll evaluate

- 13.1 **Architecture and the ability to explain what you have**
- 13.2 **Code quality & structure**
- 13.3 **Simplicity under a time box** (good choices, not over-engineering)
- 13.4 **Working demo** (end-to-end correctness, as much as you manage to do)
- 13.5 **API & data modeling** (clean schema, validations)
- 13.6 **Deployment hygiene**
- 13.7 **Tests** (what you chose to test, and whether those tests would catch a real bug)
- 13.8 **Use of AI tools** (how you used them, and how you checked what they produced)
- 13.9 **Product thinking** (your view of the space and where this product should go next)

## 14. Nice-to-Have (only if time remains)

- 14.1 Inline “Resolve” button that flips `status` → `resolved`
- 14.2 Pagination (server-side or client-side)
- 14.3 Lightweight auth stub (single hardcoded user)
