# Presentation

General overview:
Prep of this file: about 2 hours

AI work:
Concise answers, showing Verified vs Hypothesis, everything is numbered.
Opus medium, no need for more mostly. Coding is Sonnet unless a major refactor.
Tip: "3-5 lines on "X" subject" - usually enough if you know your tech at leat in high level. Dig deeper on specifics and still keep it 3-5 lines.

In prep for app growth, experiment with refactoring the app into smaller files to keep Sonnet a viable option or you'll suffer on token cost.
I really used very little tokens - my home Pro usage never reached the 5h limit though I worked at least for full 5h. This is how I roll at work too. People blast through their Fable allowance and I wasn't even close except for really initial planning of large projects (like a Mongo/mongoose upgrade) that spanned the full code base.

monorepo with frontend/, server/ and shared/ folders. 
Initially they were entirely separate with their own node_modules, I didn't want that for such a small POC.

Backend: 
Issues controller (handles HTTP), Issues Service (business logic), Prisma service (DB). API is REST, simple. I didn't go with GraphQL which was my go-to for the last 6 years, too much setup and it's a whole separate discussion. I'd do GQL for the decorators (auth protections) but maybe REST has solutions for this without the GQL overhead.

Front: SPA with 3 pages, all loaded up front. Interesting note (I'm not a FE person) - CF rewrites the path to be index.html. This goes to s3, fetches index.html which then reads the pathname off the URL and its React Router gets the right page. It took 3 targered questions to Claude to "get" the idea. See also README.md for choices and tradeoffs.

DB: 
Prisma is the ORM (less direct SQL, this was my choice)
On AWS it's on EBS. Not using Postgres RDS, not enough time to deal with that.
Started with Issue table, then expanded to Site table, obvious enough to be included in this POC.
Migration is automatic but in a real scenario I wouldn't trust it (would write it myself).
Not scalable for prod (one disk, single concurrent writer (SQLite), daily backup, no RDS monitoring). DB searches get translated to LIKE which does Full Table Scan (raises a thought on what it means to let AI create the actual queries and will it detect slow queries, we need separate alerting from DB side for sure).

AWS: 
Public access: CF only. /api goes to the backend, the rest goes to S3 index.html.
Backend: Docker image on EC2. Image stored on ECR, built on my laptop. The Dockerfile points to /data for the DB's db file. /data is an EBS mount.
Not public, has SG with access from CF only.
TF: State is on S3, it builds all AWS components on AWS except its own state bucket (manually created).
I didn't do CloudTrail - prod system must have it. Positively useful from experience with foulplay on Cognito users.
SSM: also interesting concept I didn't know (I didn't have it on my EC2 at work) - deploy script sends the command to SSM to get the new docker image. SSM Agent on EC2 periodically polls SSM for work, gets this pending commands, executes it. So no inbound traffic to EC2, only outbound.

Deployment: Docker build --> ECR --> Tell EC2 to take it via SSM | Update S3 and invalidate CF. Migrate DB as needed. In reality, probably have to split the 3 tier deployment. Must deal with correct dep order or deploy updates in non-breaking manner, especially for prod. In most cases the is simply no reason for even short downtime.

Testing:
API tests: business logic - sorting, csv, paging etc
Contract tests: Zod (which is shared between FE and BE)
UI tests: verifies proper API calls from FE, proper errors shown
E2E: start a full app, does the full flow (happy-path).
Code Quality: lints, typechecks, cognitive-load rules (CLAUDE.md).
Catching bugs: not demonstrated (AI says yes but it's a small one). I think the Zod tests are the really good part - at work we didn't use Zod for FE<-->BE contract and suffered for it one bug at a time.

TDD: write test -> fail -> write code -> pass

Zod: validate schemas, enforce rules (e.g. page size), some transforms (trims, defaults, toInt, ISO dates). It check Requests, not Responses (time constraints, code complexity, no deep reason for it).


CSV import: simple code, the partial success flow was my idea from work, very useful to report specific failures (much less prod issues coming down to Eng). Here I didn't implement dedup so importing same data will dup it.
Not scalable - loads the whole thing in one file, one batch, one page, no progress indicator.

Dashboard:
Uses Mantime charts, nothing to elaborate here. Could have used an external solution (I know Looker, Atlas MongoCharts) for heavy dashboards. Not to confuse with Grafana for operational data.

Missing: no auth at all, I don't like Cognito because of poor search on large userbase, would try something else (Okta, Google, etc). App Audit (asn an App feature, not related to AWS Audit via CloudTrail), Rate limiter (CloudFlare, maybe AWS based), Security (Wiz etc)
HIPAA must require it I guess.

Product thoughts:
The time constraint means I focused on a working, deployed app, but without regard to the unique requirements of the business domain it's supposed to work under. 
The proposed app was too simple even for a POC so I added the Site table, monthly chart + 200 mocked Issues to "feel" the app with data a little more.

Multizone deployment - GDPR etc. At work we had EU customers insisting on AWS EU region. A two-region app has VERY different deployment for a single-region app that was not built with multi-region in mind.

Data integrity, sanitizing sensitive info from logs, git, local files on laptops - but still keeping it possible to debug (e.g. log 4 first and last chars of emails, of tokens).

Security - bring a security person or part-time or consultant sooner rather than later. This is no small matter - the system is a prime target for hacking attempts through it into the larger underlying integrated systems, or vice versa.

I'm very much interested in solving the business side challenges - in fact this is what makes the whole thing interesting - architecting the software to solve business challenges in a future-proof way (as much as possible). I personally wrote an app that got crushed under its own weight (and cost me many nights) so I know what it feels like. AI will not protect against that, it might even expedite the process without proper rules and guardrails.

There will be constraints and tight schedules and requests from customers who are design partners to make changes that we might not be happy to make general, but still have a business need to satisfy them. It's up to Eng to make it happen without trashing the app with clutter and making it unworkable to developers and AI down the road. It is really a big challenge. Maybe the biggest. We didn't discuss AI in the app itself (chatbot for internal natural lang search, MCP for external NL search, model training).






