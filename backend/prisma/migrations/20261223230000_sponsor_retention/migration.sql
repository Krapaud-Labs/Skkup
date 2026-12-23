ALTER TABLE "sponsors" ADD COLUMN "deactivatedAt" TIMESTAMP(3);
CREATE INDEX "sponsors_actif_deactivatedAt_idx" ON "sponsors"("actif", "deactivatedAt");

UPDATE "sponsors" AS sponsor
SET "deactivatedAt" = (
  SELECT event."createdAt"
  FROM "content_audit_events" AS event
  WHERE event."entityType" = 'Sponsor'
    AND event."entityId" = sponsor."id"
    AND event."action" = 'SPONSOR_UPDATED'
    AND event."metadata"->'changes' ? 'actif'
  ORDER BY event."createdAt" DESC
  LIMIT 1
)
WHERE sponsor."actif" = false
  AND (
    SELECT event."metadata"->'changes'->>'actif'
    FROM "content_audit_events" AS event
    WHERE event."entityType" = 'Sponsor'
      AND event."entityId" = sponsor."id"
      AND event."action" = 'SPONSOR_UPDATED'
      AND event."metadata"->'changes' ? 'actif'
    ORDER BY event."createdAt" DESC
    LIMIT 1
  ) = 'false';
