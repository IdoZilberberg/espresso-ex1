# DEPLOYMENT — Trial Issue Log on AWS free tier

Phase II of [PLAN.md](PLAN.md). Written by Claude Code, model Opus 5.5, effort High, on 2026-11-29. Status: proposal, waiting for developer approval (section V). **Open:** the database. The app stays on SQLite for now, so I.3 and section III (PostgreSQL) are not approved. This proposal was written before the `Site` table was added.

**Goal:** the frontend, the API and the database all run on AWS free tier, and anyone on the public internet can open the app.

## I. Architecture

```
Browser ──HTTPS──> CloudFront (one URL: https://<id>.cloudfront.net)
                     ├── /*      ──> S3 bucket (built frontend, private, Origin Access Control)
                     └── /api/*  ──> EC2 t3.micro (Docker: NestJS API, Node 26) ──> RDS PostgreSQL db.t4g.micro
CloudWatch: dashboard, alarms, API logs.  SSM: shell access, deploy commands, secrets.  AWS Budgets: cost alert.
```

| # | Tier | AWS service | Why |
|---|---|---|---|
| I.1 | Frontend | S3 and CloudFront | Static files. CloudFront gives HTTPS on a free `cloudfront.net` domain. |
| I.2 | API | One EC2 `t3.micro`, Amazon Linux 2023, Docker | We control the Node version (26). The image runs the same way locally and on AWS. `t3.micro` is free-tier eligible under both free-tier plans. |
| I.3 | Database | RDS PostgreSQL `db.t4g.micro`, single AZ, 20 GB | Managed backups and database metrics with no extra work. D3 already chose Postgres on RDS for production. |
| I.4 | Network | A new VPC: one public subnet (EC2), two private subnets (RDS). **No NAT gateway.** | Isolated from anything else in the account. A NAT gateway costs about $32 per month, and nothing here needs one. |
| I.5 | Region | `us-east-1` | Largest free-tier coverage. CloudFront metrics live there, so the dashboard needs one region only. |

Design points:

1. One URL for the UI and the API. CloudFront sends `/api/*` to EC2 and everything else to S3. The frontend already calls the relative path `/api`, so it needs no change and CORS stays off (PLAN I.4.8).
2. The `/api/*` route uses the managed policy `CachingDisabled` and allows all HTTP methods.
3. Deep links such as `/dashboard`: a small CloudFront Function rewrites paths without a file extension to `/index.html`. We do not use CloudFront "custom error responses", because they apply to the whole distribution and would turn the API's `404` into an HTML page.
4. The EC2 security group accepts HTTP only from the AWS-managed CloudFront prefix list. There is no SSH port; shell access is through SSM Session Manager.
5. RDS is not publicly accessible. It accepts port 5432 only from the EC2 security group.
6. The database password is a `random_password` in Terraform, stored as an SSM Parameter Store `SecureString` (free). Secrets Manager costs $0.40 per secret per month, so we do not use it.
7. Terraform state lives in an S3 bucket with versioning, encryption and native locking (`use_lockfile`). No DynamoDB table is needed.

### Rejected options

| # | Option | Reason |
|---|---|---|
| I.6 | SQLite on the EC2 disk (EBS) | Simplest, with no code change. But the database cannot be monitored or backed up on its own, and the app cannot grow past one server. **This is the fallback if the Postgres change (section III) takes too long.** |
| I.7 | Lambda and API Gateway | NestJS and Prisma need an adapter, and cold starts. The app shape changes. |
| I.8 | ECS Fargate with a load balancer | Fargate has no free tier. More services to manage. |
| I.9 | Elastic Beanstalk, App Runner | They hide the setup, which is harder to explain. App Runner has no free tier. |

## II. Terraform and AWS CLI

Terraform is the source of truth for every resource. The AWS CLI does the deploy steps and the checks. Every service below has both a Terraform resource and a CLI command.

| # | Component | Terraform resource | AWS CLI |
|---|---|---|---|
| II.1 | State bucket | created once by CLI (it holds the state) | `aws s3api create-bucket`, `put-bucket-versioning` |
| II.2 | Network | `aws_vpc`, `aws_subnet`, `aws_internet_gateway`, `aws_security_group` | `aws ec2 create-vpc …` |
| II.3 | Frontend | `aws_s3_bucket`, `aws_cloudfront_distribution`, `aws_cloudfront_origin_access_control`, `aws_cloudfront_function` | `aws s3 sync`, `aws cloudfront create-invalidation` |
| II.4 | API | `aws_instance`, `aws_eip`, `aws_iam_role`, `aws_ecr_repository` | `aws ecr …`, `aws ssm send-command` |
| II.5 | Database | `aws_db_instance`, `aws_db_subnet_group`, `aws_db_parameter_group` | `aws rds describe-db-instances` |
| II.6 | Secrets | `aws_ssm_parameter` (SecureString) | `aws ssm get-parameter --with-decryption` |
| II.7 | Monitoring | `aws_cloudwatch_dashboard`, `aws_cloudwatch_metric_alarm`, `aws_cloudwatch_log_group`, `aws_sns_topic` | `aws cloudwatch get-dashboard`, `describe-alarms` |
| II.8 | Cost | `aws_budgets_budget` | `aws budgets describe-budgets` |

Files: `infra/` (Terraform, one root module, no third-party modules), `Dockerfile`, `scripts/deploy.sh`.

**Deploy process** (`scripts/deploy.sh`, about 30 lines, run from a laptop):

1. `npm ci`, `npm test`, `npm run build`. Stop on any failure.
2. Build the API image for `linux/amd64`, tag it with the git commit SHA, push it to ECR.
3. `aws s3 sync frontend/dist` to the bucket. Files in `assets/` get a one-year cache; `index.html` gets `no-cache`. Then invalidate `/index.html`.
4. `aws ssm send-command` on EC2: pull the image, run `prisma migrate deploy`, restart the container (`--restart unless-stopped`, logs to CloudWatch).
5. Smoke test: `curl https://<id>.cloudfront.net/api/health` must return `{"status":"ok"}`.
6. Rollback: run step 4 with the previous SHA.

CI on GitHub Actions (OIDC role, no stored keys) is a later step. It runs the same script.

## III. Code changes needed for PostgreSQL

1. `db/schema.prisma`: provider `postgresql`. New `init` migration. Replace `@prisma/adapter-better-sqlite3` with `@prisma/adapter-pg`.
2. `IssuesService` search: use `strpos(lower(title), lower($1)) > 0`, and quote the table name (`"Issue"`). Postgres lowercases names without quotes. Do not use `contains` as `db/README.md` step 4 suggests: it uses `LIKE`, which may bring back the `_` wildcard bug [Hypothesis; the existing test will show it].
3. Local development and tests need a Postgres server: add `docker-compose.yml` (PLAN I.3.4). The test helper and the end-to-end test create one temporary database per test file, instead of one temporary SQLite file.
4. `Dockerfile` (`node:26-slim`). The `prisma` CLI is a dev dependency today; the image needs it for `migrate deploy`.
5. Update `README.md` (run locally now needs Docker) and `db/README.md`.

This changes the local setup: a new clone needs Docker to run the tests. That is the main cost of this plan.

## IV. Concerns

| # | Concern | Plan |
|---|---|---|
| IV.1 | Authentication | **Open: decide in Phase II.** The app has no sign-in, so anyone with the URL can create and delete issues and sites. Recommendation: HTTP Basic auth for one hardcoded user (§14.3) in the same CloudFront Function, about 30 minutes [estimate]. The password comes from a Terraform variable that is not committed. |
| IV.2 | Performance | Skip. Known limits: `t3` and `db.t4g` instances run on CPU credits; the dashboard shows the credit balance. RDS logs queries slower than 500 ms (`log_min_duration_statement`) to CloudWatch, as D3 promised. |
| IV.3 | Monitoring | One CloudWatch dashboard, `trial-issue-log`, with four rows: **API server** (CPU, CPU credits, memory and disk use from the CloudWatch agent, network); **Database** (CPU, CPU credits, free memory, free storage, connections, read and write IOPS); **Traffic** (CloudFront requests, 4xx and 5xx error rates); **Logs** (latest API errors). Four alarms, emailed through SNS: EC2 status check failed, CloudFront 5xx above 5%, RDS free storage below 2 GB, EC2 CPU credits below 20. |
| IV.4 | Cost | An AWS Budget of $5 per month that emails at 80% of actual cost and at 100% of forecast cost. Run `terraform destroy` when the review is over. |
| IV.5 | Backups | RDS automated backups, kept 7 days. |
| IV.6 | Security | Root account with MFA and not used. CLI uses an IAM user or SSO profile. EC2 uses an instance role, not keys. S3 blocks all public access. |

**Free tier.** Accounts created before 2025-07-15 have the 12-month free tier: this plan should cost about $0. Newer accounts have the credit-based Free plan: this plan uses about $25 of credits per month [estimate: EC2, RDS, storage, public IPv4]. Step 2 checks which plan the account has.

## V. Steps

1. Developer: approve or change the decisions in sections I and III. Main choice: RDS Postgres (I.3) or SQLite on EBS (I.6).
2. Developer: create an IAM user or SSO profile for the CLI. Configure it locally as a named profile (`aws configure --profile …`) and give Claude the profile name, not the keys. Then check the free-tier plan (`aws freetier get-account-plan-state`) [Assumption: command not yet verified].
3. Create the Terraform state bucket with the CLI.
4. Make the Postgres code changes (section III), test-first. All tests pass locally.
5. `terraform apply`: network, database, EC2, S3, CloudFront, monitoring, budget. Confirm the SNS email subscription.
6. Run `scripts/deploy.sh`. Open the CloudFront URL and check every feature by hand.
7. Check that the dashboard shows data and that one alarm fires (for example, stop the container).
8. Update `README.md`: a "Deploy" section and the public URL (PLAN II.5, §9, §12.2).
9. After the review: `terraform destroy`, and delete the state bucket.
