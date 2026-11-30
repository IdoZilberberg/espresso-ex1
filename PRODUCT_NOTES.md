# Product Notes

I wrote this myself with a bit of AI touch ups for grammar.

## 1. The space

The app is a POC of a ticketing system, a little like Jira.
Since it's simple, it takes a lot of shortcuts such as no auth, rudimentary Site management (not asked for in the task description but is a pretty basic necessity), etc.

I'm aware that the industry this has to operate in has many constraints, regulations, compliance requirements etc.
In the time I had to invest, I reduced this to a "ticketing system", so the following sections have some ideas off the top of my head on how to grow it.

## 2. Growth: what to build next, and why first

First thing - Auth - the admin screen is not accessible to every user. There would be at least 2 classes of users:
(a) Regular users - can create, edit issues.
(b) Admin users - can enter the Admin screen, can resolve issues, possibly can delete issues.

This will be further refined later. Resolving is not the same as deleting. There may be specific users who are allowed to edit issues, although everyone may be allowed to create issues.

There should be an Owner (Assignee) to an issue. The owner may or may not have the authority to resolve the issue - maybe only the manager of the owner can do that. So there may be a need for an Org tree of employees.

There may be an approval flow for issues - who is allowed to resolve which issues, maybe based on the Site (like an Expenses system where some employees are allowed to approve an expense of a specific dept or Site).

There may be a comments section within each issue (Jira-style).

## 3. Gaps before trial teams rely on it every day

### Resilience
Deploy on 2 or more zones in an AWS region, or consider multi-region (which is a pain so avoid it initially unless HIPAA / SOC2 or other compliance needs it).
Today the app runs on one server in one zone, see [docs/AWS.md](docs/AWS.md).

### DB
Have a backup policy that retains recent copies more often, e.g. every 4 hours, retain for a week. Every day retain for 2 months, every week retain for a year, every month retain indefinitely or up to max required by legal per whatever compliance or regulations in each geography.

Similar ideas go for S3 data - multi zones or multi-region.

### Auditing
All operations are logged to some write-only table for compliance, debugging, performance analysis of employees/personnel.

### Large data handling
Obviously over 50 or so issues would require paging, which would introduce challenges on sorting between pages.

Text search over a large dataset may require a specialized DB (e.g. Elastic) or some flavor of SQL or Mongo (e.g. Atlas Search) capable of fast text search.

## 4. Assumptions

### Overall nature of the system
I assume it's like a ticketing / Procurement / Expenses system because I'm familiar with these systems.
It's quite likely the personas using the system, the data flow (creating issues, transition between statuses, editing) is entirely different from what I had in mind.

### AI in the app itself
The app itself does not have any chatbot or any other API-based AI. The app is fully deterministic. A first step can be a chatbot used to help fill in the initial Issue form, but the decision to create the issue rests on the user clicking "Create". This at least prevents accidental creation of incorrect issues. 

AI can be used for searching (e.g. "Find all minor unresolved issues in Site-202 from December 2025") - this also translates to a deterministic DB query.


## 5. Future features

1. **Mobile app.** Monitors log issues while they walk a site, often with a poor connection. A mobile app could capture an issue in a few taps, attach a photo, work offline, and sync later. It needs authentication first, because the device leaves the office.

2. MCP Server - let other systems open issues in our app via chat. Not complicated technically for such a small feature surface (our API is quite small and MCP will sit on top of it), main challenge is authentication / authorization. I dealt with adding MCP to our app at my workplace.

Also everyone has MCP these days, it's quite a basic expectation even if not strictly necessary.