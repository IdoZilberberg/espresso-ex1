-- CreateTable
CREATE TABLE "Site" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "Site_name_key" ON "Site"("name");

-- Data: one site per distinct Issue.site. The location comes from the site number:
-- 1xx = US, 2xx = EU, 3xx = UK, 4xx = JP (business rule from the product owner).
-- A name that matches no rule gets NULL, so the NOT NULL check stops the migration
-- instead of guessing a location. Add a rule here before running it again.
INSERT INTO "Site" ("name", "location")
SELECT DISTINCT "site",
    CASE
        WHEN "site" LIKE 'Site-1__' THEN 'US'
        WHEN "site" LIKE 'Site-2__' THEN 'EU'
        WHEN "site" LIKE 'Site-3__' THEN 'UK'
        WHEN "site" LIKE 'Site-4__' THEN 'JP'
    END
FROM "Issue";

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Issue" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "siteId" INTEGER NOT NULL,
    "severity" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Issue_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Issue" ("createdAt", "description", "id", "severity", "siteId", "status", "title", "updatedAt")
SELECT "Issue"."createdAt", "Issue"."description", "Issue"."id", "Issue"."severity", "Site"."id", "Issue"."status", "Issue"."title", "Issue"."updatedAt"
FROM "Issue" JOIN "Site" ON "Site"."name" = "Issue"."site";
DROP TABLE "Issue";
ALTER TABLE "new_Issue" RENAME TO "Issue";
CREATE INDEX "Issue_status_idx" ON "Issue"("status");
CREATE INDEX "Issue_severity_idx" ON "Issue"("severity");
CREATE INDEX "Issue_createdAt_idx" ON "Issue"("createdAt");
CREATE INDEX "Issue_siteId_idx" ON "Issue"("siteId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
