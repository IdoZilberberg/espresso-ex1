# DEPLOYMENT — Trial Issue Log on AWS free tier

Phase II of [PLAN.md](PLAN.md). Written by Claude Code, model Opus 5.5, effort High, on 2026-11-29. Status: deployed on 2026-11-30 at https://d3fbqnc68dj3ig.cloudfront.net. Steps 1–6 and 8 are done; step 7 (an alarm fires on purpose) is not. Database: SQLite on an EBS volume, chosen by the developer on 2026-11-30 (PLAN U27).

**Goal:** the frontend, the API and the database all run on AWS free tier, and anyone on the public internet can open the app.

## I. Architecture

```
Browser ──HTTPS──> CloudFront (one URL: https://<id>.cloudfront.net)
                     ├── /*      ──> S3 bucket (built frontend, private, Origin Access Control)
                     └── /api/*  ──> EC2 t3.micro (Docker: NestJS API, Node 26) ──> SQLite file on an EBS volume
CloudWatch: dashboard, alarms, API logs.  SSM: shell access, deploy commands.  DLM: daily snapshots.  AWS Budgets: cost alert.
```

| # | Tier | AWS service | Why |
|---|---|---|---|
| I.1 | Frontend | S3 and CloudFront | Static files. CloudFront gives HTTPS on a free `cloudfront.net` domain. |
| I.2 | API | One EC2 `t3.micro`, Amazon Linux 2023, Docker | We control the Node version (26). The image runs the same way locally and on AWS. `t3.micro` is free-tier eligible under both free-tier plans. |
| I.3 | Database | SQLite file on its own EBS volume: `gp3`, 2 GB, mounted at `/data` and passed to the container. `DATABASE_URL=file:/data/app.db`. | No code change, and local development stays the same. A separate volume keeps the data when the server is replaced. |
| I.4 | Network | A new VPC with one public subnet for EC2. **No NAT gateway.** | Isolated from anything else in the account. A NAT gateway costs about $32 per month, and nothing here needs one. |
| I.5 | Region | `us-east-1` | Largest free-tier coverage. CloudFront metrics live there, so the dashboard needs one region only. |

Design points:

1. One URL for the UI and the API. CloudFront sends `/api/*` to EC2 and everything else to S3. The frontend already calls the relative path `/api`, so it needs no change and CORS stays off (PLAN I.4.8).
2. The `/api/*` route uses the managed policy `CachingDisabled` and allows all HTTP methods.
3. Deep links such as `/dashboard`: a small CloudFront Function rewrites paths without a file extension to `/index.html`. We do not use CloudFront "custom error responses", because they apply to the whole distribution and would turn the API's `404` into an HTML page.
4. The EC2 security group accepts HTTP only from the AWS-managed CloudFront prefix list. There is no SSH port; shell access is through SSM Session Manager.
5. The data volume has `prevent_destroy` in Terraform, so `terraform apply` cannot delete it by mistake. It must stay in the same Availability Zone as the server.
6. SQLite has no password and no network port. Only the API container can reach the file.
7. Terraform state lives in an S3 bucket with versioning, encryption and native locking (`use_lockfile`). No DynamoDB table is needed.

### Rejected options

| # | Option | Reason |
|---|---|---|
| I.6 | RDS PostgreSQL `db.t4g.micro` | Managed backups and database metrics, and the path to production (D3). Rejected for now: local development and tests would need a Postgres server (Docker), and the code must change (section III). |
| I.6a | SQLite on S3 or EFS | S3 cannot be mounted as a normal disk. SQLite locking is unreliable on network file systems such as EFS. |
| I.6b | SQLite on the root disk | The data is lost when the server is replaced. |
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
| II.5 | Database volume | `aws_ebs_volume`, `aws_volume_attachment` | `aws ec2 create-volume`, `attach-volume` |
| II.6 | Backups | `aws_dlm_lifecycle_policy` | `aws dlm create-lifecycle-policy` |
| II.7 | Monitoring | `aws_cloudwatch_dashboard`, `aws_cloudwatch_metric_alarm`, `aws_cloudwatch_log_group`, `aws_sns_topic` | `aws cloudwatch get-dashboard`, `describe-alarms` |
| II.8 | Cost | `aws_budgets_budget` | `aws budgets describe-budgets` |

Files: [infra/](../infra/) (Terraform, one root module, no third-party modules), [Dockerfile](../Dockerfile), [scripts/deploy.sh](../scripts/deploy.sh).

**Deploy process** (`scripts/deploy.sh`, about 30 lines, run from a laptop):

1. `npm test` (skip with `--skip-tests`), then `npm run build`. Stop on any failure.
2. Build the API image for `linux/amd64`, tag it with the git commit SHA, push it to ECR.
3. `aws s3 sync frontend/dist` to the bucket. Files in `assets/` get a one-year cache; `index.html` gets `no-cache`. Then invalidate `/index.html`.
4. `aws ssm send-command` on EC2: pull the image and restart the container (`--restart unless-stopped`, logs to CloudWatch). The container runs `prisma migrate deploy` when it starts, so a restart after a reboot also applies migrations. The script stops if the app code has uncommitted changes.
5. Smoke test: `curl https://<id>.cloudfront.net/api/health` must return `{"status":"ok"}`.
6. Rollback: check out the previous commit and run the script again. An image that is already in ECR is not built again.

CI on GitHub Actions (OIDC role, no stored keys) is a later step. It runs the same script.

## III. Code changes needed for PostgreSQL (later, not in Phase II)

Kept for the move to production. Not approved for Phase II (I.6). Written before the `Site` table was added; that table needs the same treatment.

1. `db/schema.prisma`: provider `postgresql`. New `init` migration. Replace `@prisma/adapter-better-sqlite3` with `@prisma/adapter-pg`.
2. `IssuesService` search: use `strpos(lower(title), lower($1)) > 0`, and quote the table name (`"Issue"`). Postgres lowercases names without quotes. Do not use `contains` as `db/README.md` step 4 suggests: it uses `LIKE`, which may bring back the `_` wildcard bug [Hypothesis; the existing test will show it].
3. Local development and tests need a Postgres server: add `docker-compose.yml` (PLAN I.3.4). The test helper and the end-to-end test create one temporary database per test file, instead of one temporary SQLite file.
4. Update `README.md` (run locally now needs Docker) and `db/README.md`.

Needed in Phase II for SQLite: only a `Dockerfile` (`node:26-slim`). The `prisma` CLI is a dev dependency today; the image needs it for `migrate deploy`.

## IV. Concerns

| # | Concern | Plan |
|---|---|---|
| IV.1 | Authentication | **Decided: none** ([PLAN.md](PLAN.md), U28). Sign-in is outside the time box. Anyone with the URL can create and delete issues and sites. Options for later: HTTP Basic auth for one hardcoded user (§14.3) in the same CloudFront Function, or Amazon Cognito for real users or single sign-on. |
| IV.2 | Performance | Skip. Known limits: `t3` instances run on CPU credits; the dashboard shows the credit balance. One server and one SQLite file: writes are serialised. Slow-query monitoring (D3) waits for Postgres. |
| IV.3 | Monitoring | One CloudWatch dashboard, `trial-issue-log`, with four rows: **API server** (CPU, CPU credits, memory and disk use from the CloudWatch agent, network); **Database** (data volume: disk use of `/data` from the CloudWatch agent, read and write operations, queue length); **Traffic** (CloudFront requests, 4xx and 5xx error rates); **Logs** (latest API errors). Four alarms, emailed through SNS: EC2 status check failed, CloudFront 5xx above 5%, `/data` disk use above 80%, EC2 CPU credits below 20. |
| IV.4 | Cost | An AWS Budget of $5 per month that emails at 80% of actual cost and at 100% of forecast cost. Run `terraform destroy` when the review is over. |
| IV.5 | Backups | Daily EBS snapshots of the data volume (Data Lifecycle Manager), kept 7 days. Restore: create a volume from a snapshot and attach it. [Hypothesis: a snapshot of a running SQLite file is crash-consistent, which SQLite recovers from; to be checked once with a restore.] |
| IV.6 | Security | Root account with MFA and not used. CLI uses an IAM user or SSO profile. EC2 uses an instance role, not keys. S3 blocks all public access. |

**Free tier.** Accounts created before 2025-07-15 have the 12-month free tier: this plan should cost about $0. Newer accounts have the credit-based Free plan: this plan uses about $12 of credits per month [estimate: EC2, EBS, snapshots, public IPv4]. Step 2 checks which plan the account has.

## V. Steps

1. Developer: approve or change the decisions in sections I and IV. The database is decided: SQLite on EBS (I.3).
2. Developer: create an IAM user or SSO profile for the CLI. Configure it locally as a named profile (`aws configure --profile …`) and give Claude the profile name, not the keys. Then check the free-tier plan (`aws freetier get-account-plan-state`). Result on 2026-11-30: the credit-based Free plan, $100 of credits, ends 2027-05-30.
3. Create the Terraform state bucket with the CLI.
4. Add the `Dockerfile`. Check locally that the image starts and serves `/api/health`.
5. `terraform apply`: network, EC2, data volume, snapshots, S3, CloudFront, monitoring, budget. Confirm the SNS email subscription.
6. Run `scripts/deploy.sh`. Open the CloudFront URL and check every feature by hand.
7. Check that the dashboard shows data and that one alarm fires (for example, stop the container).
8. Update `README.md`: a "Deploy" section and the public URL (PLAN II.5, §9, §12.2).
9. After the review: remove `prevent_destroy` from the data volume in [compute.tf](../infra/compute.tf) (it also blocks `terraform destroy`), run `terraform destroy`, then delete the state bucket, the snapshots, and the IAM user `trial-issue-log-deployer`.
