# AWS — Requirements for Phase II

This file lists what the AWS deployment must achieve, and the decisions still open. The technical proposal is in [DEPLOYMENT.md](DEPLOYMENT.md). The phase is outlined in [PLAN.md](PLAN.md), section II. References such as §9 point to sections of the [homework](./Espresso%20home%20assignment%20-%20Founding%20Engineer.md).

## Next Steps

1. Developer: decide the open points in section III. → III
2. Developer: approve or change [DEPLOYMENT.md](DEPLOYMENT.md) to match. → [DEPLOYMENT.md](DEPLOYMENT.md), section V
3. Developer: give the AWS command-line profile name (not the keys). → II.3

## I. Requirements from the homework

| # | Requirement | Source |
|---|---|---|
| I.1 | The frontend, the API and the database run on the AWS free tier. | §3.5, §1 |
| I.2 | The reviewer can open a working URL in a browser and try every feature. | §1, §12.2, §13.4 |
| I.3 | Explain, and if possible show, how the app is pushed to the cloud: the process, why this approach is the best, and the best practices followed. | §9 |
| I.4 | The [README.md](../README.md) has a "Deploy" section with the steps and the reasons, and the AWS URL. | §12.1.1, §12.2 |
| I.5 | Deployment hygiene is part of the review. | §13.6 |
| I.6 | Keep it simple. Do this last, after the local app works. | §1, §13.3 |

## II. Requirements from the developer

| # | Requirement | Source |
|---|---|---|
| II.1 | Phase II runs in its own session, after Phase I. | Developer, 2026-11-30 |
| II.2 | The app uses SQLite today. A different database is discussed when AWS starts; it is not decided. | Developer, 2026-11-30 |
| II.3 | Claude gets a named AWS command-line profile, never the access keys. | [DEPLOYMENT.md](DEPLOYMENT.md), V.2 |
| II.4 | Every outward-facing step (create resources, deploy, destroy) is confirmed by the developer first. | Global working rules |
| II.5 | The data needs no migration: it can be recreated from [issues.csv](../issues.csv) and the local database. | Developer, 2026-11-30 |
| II.6 | The company's name does not appear in the UI, the code or AWS resource names. | [PLAN.md](PLAN.md), U23 |
| II.7 | The app makes no requests to outside servers (fonts and assets are bundled). | [PLAN.md](PLAN.md), U25 |
| II.8 | Cost stays at or near zero: a budget alert, and the resources are removed after the review. | [DEPLOYMENT.md](DEPLOYMENT.md), IV.4 |

## III. Open decisions

| # | Decision | Options | Notes |
|---|---|---|---|
| III.1 | Database on AWS | 1. SQLite on the server's disk. 2. A managed database (Postgres on RDS). | Option 1 needs no code change. Option 2 needs code and test changes ([DEPLOYMENT.md](DEPLOYMENT.md), section III). |
| III.2 | Sign-in | 1. None. 2. One hardcoded user with HTTP Basic auth (§14.3). | Without sign-in, anyone with the URL can create and delete issues and sites. See [DEPLOYMENT.md](DEPLOYMENT.md), IV.1. |
| III.3 | Which AWS free-tier plan the account has | 12-month free tier, or the newer credit-based plan. | Changes the expected cost. Not checked yet. |
| III.4 | Repository access for the reviewer | Add the reviewer as a collaborator, or make the repository public. | The repository is private today. |
