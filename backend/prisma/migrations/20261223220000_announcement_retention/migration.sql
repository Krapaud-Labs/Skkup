ALTER TABLE "announcements" ADD COLUMN "archivedAt" TIMESTAMP(3);

CREATE INDEX "announcements_status_archivedAt_idx" ON "announcements"("status", "archivedAt");

UPDATE "announcements" AS announcement
SET "archivedAt" = (
  SELECT event."createdAt"
  FROM "content_audit_events" AS event
  WHERE event."entityType" = 'Announcement'
    AND event."entityId" = announcement."id"
    AND event."action" = 'ANNOUNCEMENT_ARCHIVED'
  ORDER BY event."createdAt" DESC
  LIMIT 1
)
WHERE announcement."status" = 'ARCHIVED';
