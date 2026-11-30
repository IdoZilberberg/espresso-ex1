# AI Notes

I wrote this myself with a bit of AI touch ups for grammar.

## 1. What I asked the AI to build, and what I wrote or changed myself

1.1 I asked the AI to create a 3-tier app (front, back, db). 
I decided on all high-level techs, either from personal experience or by comparing options provided by Claude. 

1.2 I optimized for these:
- Simplicity of development - this is a POC-style project, I want it up and running in a short time, and to have fast iteration (which makes a dramatic difference in dev speed and quality in my experience). 
- Best practices - don't use less known or very new frameworks.

1.3 Asked Opus to make the plan and also write [`docs/PLAN.md`](docs/PLAN.md). Then had a couple of Sonnet subagents implement it. Most of the smaller changes afterwards were with Sonnet. Sometimes Sonnet would seem to drift so I switched to Opus.

1.4 I did not go all out with Claude by using Fable, launching a /goal and letting it iterate on its own. 
I don't have the Fable tokens for it on my home Pro plan, and the spec was simple enough to let Opus+Sonnet do the initial run of scaffolding the app and then refine myself with some back and forth. The app is super quick to launch so iterations were fast.

## 2. One place where the AI was wrong, and how I noticed

One case which seems minor but is indicative of why an experienced human developer is useful:
Claude initially created a monorepo with 3 separate node_modules (for frontend, server and shared). This in itself is a smell - there is no need for it and I had Claude redo this with one node_modules. 

But then, on top of that, Claude tried to run an "npm dedupe" command to get rid of the extra node_modules. I was not familiar with what dedupe does, but still this smelled wrong so I stopped it mid-way and told Claude I want drastic refactoring instead of taking a cautious and complex approach. Over time I noticed Claude would do too much work and achieve too little - this case called for a more aggressive action because this app is in an initial stage and Claude's decision would have subtly kept dependencies we don't need.

BTW, this is something to watch for in code reviews between developers - *make sure we don't let Claude introduce undue complexity*.


## 3. One AI suggestion I rejected, and why

Well, here are 3 things - the first two are architectural so the choice here is significant. The third one is common-sense but it's not something I'd expect Claude to be able to figure out.

3.1 Claude recommended CommonJS for the server, to keep using Jest as the testing framework. This would have introduced 2 module systems in the same repo (frontend uses ESM).
I chose ESM everywhere with Vitest instead of Jest, to avoid two competing module systems.

3.2 I chose SQLite over Postgres for simplicity in both local development and AWS deployment.
The initial development has a lot of fast iterations. Once this settles a bit we can move to Postgres still at low cost, and use AWS RDS. Claude initially suggested Postgres (AWS RDS) for AWS.

3.3 Claude suggested using Espresso in the app's wording. I rejected it on the grounds of this app being a simple demo that must not confuse any reader with any affiliation to the real company.

## 4. Roughly how long I spent in total

4.1 About 3-4 hours on Phase I:

4.1.1 Setting up the Mac with global Claude rules and skills (cognitive-load for code, EVERYTHING is numbered in chat sessions, hard rules as guards against accidental deletions, etc.)

4.1.2 Prep of the repo with README.md, initial PLAN.md with the 2 phases

4.1.3 Actual coding (took a few minutes of Claude work)

4.1.4 Theming the default useless Look & Feel into something less objectionable, more in line with the Espresso theme.

4.1.5 Revisiting the tests

4.2 About 2 hours on Phase II, AWS: from no active AWS account and none of the tools installed (Docker, Terraform, AWS CLI) to a working deployment. See [`docs/AWS.md`](docs/AWS.md).

4.2.1 AWS account setup + various installations: about 1 hour.
4.2.2 Installed AWS MCP skills (probably redundant)
