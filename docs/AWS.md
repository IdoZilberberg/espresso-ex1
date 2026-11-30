# AWS — Requirements for Phase II

This file lists what the AWS deployment must achieve, the decisions, and the deployed components (section IV). The technical proposal is in [DEPLOYMENT.md](DEPLOYMENT.md). The phase is outlined in [PLAN.md](PLAN.md), section II. References such as §9 point to sections of the [homework](./Espresso%20home%20assignment%20-%20Founding%20Engineer.md).

## Next Steps

1. Developer: decide how the reviewer gets repository access. → III.4
2. Developer: after the review, remove the AWS resources. → [DEPLOYMENT.md](DEPLOYMENT.md), step 9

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
| II.2 | The app keeps SQLite on AWS (III.1). | Developer, 2026-11-30 |
| II.3 | Claude gets a named AWS command-line profile, never the access keys. | [DEPLOYMENT.md](DEPLOYMENT.md), V.2 |
| II.4 | Every outward-facing step (create resources, deploy, destroy) is confirmed by the developer first. Exception: Terraform runs without asking each time; the developer allowed this on 2026-11-30. | Global working rules; developer, 2026-11-30 |
| II.5 | The data needs no migration: it can be recreated from [issues.csv](../issues.csv) and the local database. | Developer, 2026-11-30 |
| II.6 | The company's name does not appear in the UI, the code or AWS resource names. | [PLAN.md](PLAN.md), U23 |
| II.7 | The app makes no requests to outside servers (fonts and assets are bundled). | [PLAN.md](PLAN.md), U25 |
| II.8 | Cost stays at or near zero: a budget alert, and the resources are removed after the review. | [DEPLOYMENT.md](DEPLOYMENT.md), IV.4 |

## III. Decisions

| # | Decision | Options | Result |
|---|---|---|---|
| III.1 | Database on AWS | 1. SQLite on the server's disk. 2. A managed database (Postgres on RDS). | **Option 1**, on its own EBS disk ([PLAN.md](PLAN.md), U27). Option 2 needs code and test changes ([DEPLOYMENT.md](DEPLOYMENT.md), section III). |
| III.2 | Sign-in | 1. None. 2. One hardcoded user with HTTP Basic auth (§14.3). 3. Amazon Cognito, for real users or single sign-on. | **Option 1**, on purpose: sign-in is outside the time box. Anyone with the URL can create and delete issues and sites. The developer does not favour Cognito: its user search is weak, which is inconvenient at scale ([PLAN.md](PLAN.md), U28). |
| III.3 | Which AWS free-tier plan the account has | 12-month free tier, or the newer credit-based plan. | **Credit-based Free plan**: $100 of credits, ends 2027-05-30. Checked on 2026-11-30. |
| III.4 | Repository access for the reviewer | Add the reviewer as a collaborator, or make the repository public. | **Open.** The repository is private today. |

## IV. Deployed components

The app runs at https://d3fbqnc68dj3ig.cloudfront.net. Terraform in [infra/](../infra/) creates every component except the Terraform state bucket. The reasons for each choice are in [DEPLOYMENT.md](DEPLOYMENT.md).

![AWS deployment](AWS_Architecture.svg)

| # | Component | Role |
|---|---|---|
| IV.1 | CloudFront | The one public HTTPS address. Sends `/api/*` to the API and everything else to S3. A CloudFront Function sends page links such as `/dashboard` to `index.html`. |
| IV.2 | S3 web bucket | Holds the built frontend. Private: only CloudFront can read it. |
| IV.3 | VPC, public subnet, internet gateway | The network for the API server, in one Availability Zone. No NAT gateway. |
| IV.4 | Security group | Accepts HTTP on port 80 from CloudFront only. No SSH port. |
| IV.5 | EC2 `t3.micro` with Elastic IP | Runs the API in Docker (NestJS, Node 26). The container applies database migrations when it starts. An IAM role gives it access to ECR, CloudWatch and SSM, so it holds no keys. |
| IV.6 | EBS volume, 2 GB | Holds the SQLite file at `/data`. Separate from the server disk, so the data survives a server replacement. |
| IV.7 | Data Lifecycle Manager | Takes a snapshot of the EBS volume every day and keeps 7. |
| IV.8 | ECR | Stores the API image. Each image is tagged with its git commit. |
| IV.9 | Systems Manager (SSM) | Runs the deploy commands on the server, and gives shell access without SSH. |
| IV.10 | CloudWatch | One dashboard (server, database disk, traffic, errors), API logs kept 7 days, and 4 alarms. |
| IV.11 | SNS and AWS Budgets | Email the alarms, and a warning when the monthly cost passes $5. |
| IV.12 | S3 state bucket | Holds the Terraform state. Created once with the AWS CLI. |

[scripts/deploy.sh](../scripts/deploy.sh) releases a new version: tests, build, image push, frontend upload, API restart, and a health check.
