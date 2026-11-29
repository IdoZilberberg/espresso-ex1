# Product Notes

## 1. The space

The app is a POC of a ticketing system, a little like Jira.
Since it's simple, it makes a lot of shortcuts such as no auth, rudimentary Site management (not asked for in the task description but is a pretty basic necessity), etc.

## 2. Growth: what to build next, and why first

First thing - Auth - the admin screen is not accessible to every user. There would be at least 3 classes of users:
(a) Regular users - can create, edit issues.
(b) Admin users - can enter the Admin screen, can resolve issues, possibly can delete issues.

This will be further refined later. Resolving is not the same as deleting. There may be specific users who are allowed to edit issues, although everyone may be allowed to create issues.

There should be an Owner (Assignee) to an issue. The owner may or may not have the authority to resolve the issue - maybe only the manager of the owner can do that. So there may be a need for an Org tree of employees.

There may be an approval flow for issues - who is allowed to resolve which issues, maybe based on the Site (like an Expenses system where some employees are allowed to approve an expense of a specific dept or Site).

There may be a comments section within each issue (Jira-style).

## 3. Gaps before trial teams rely on it every day

### Resilience
Deploy on 2 or more zones in an AWS region, or consider multi-region (which is a pain so avoid it initially unless HIPAA / SOC2 or other compliance needs it).

### DB
Have a backup policy that retains recent copies more often, e.g. every 4 hours, retain for a week. Every day retain for 2 months, every week retain for a year, every month retain indefinitely or up to max required by legal per whatever compliance or regulations in each geography.

Similar ideas goes for S3 data - multi zones or multi-region.

### Auditing
All operations are logged to some write-only table for compliance, debugging, performance analysis of employees/personnel.

### Large data handling
Obviously over 50 or so issues would require paging, which would introduce challenges on sorting between pages.

Text search over a large dataset may require a specialized DB (e.g. Elastic) so some flavor of SQL or Mongo (e.g. Atlas Search) capable of fast text search.

## 4. Assumptions

### Overall nature of the system
I assume it to be like a ticketing system and a little like a Procurement system simply because these kinds of systems are those I'm most familiar with. It could be the personas using the system, the data flow (creating issues, transition between statuses, editing) is entirely different from what I envision.

### AI in the app itself
Didn't use any. The app is deterministic in the current form. A chatbot could be used to help fill in the initial Issue form, but the decision to create the issue rests on the user clicking "Create". This at least prevents accidental creation of incorrect issues. 

AI can be used for searching (e.g. "Find all minor unresolved issues in Site-202 from December 2025") - this also translates to a deterministic DB query.




## 5. Future features

1. **Mobile app.** Monitors log issues while they walk a site, often with a poor connection. A mobile app could capture an issue in a few taps, attach a photo, work offline, and sync later. It needs authentication first, because the device leaves the office.
