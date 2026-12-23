ALTER TABLE "content_audit_events" ADD COLUMN "legalHoldUntil" TIMESTAMP(3);
CREATE INDEX "content_audit_events_createdAt_legalHoldUntil_idx" ON "content_audit_events"("createdAt", "legalHoldUntil");
ALTER TABLE "content_versions" ADD COLUMN "supersededAt" TIMESTAMP(3), ADD COLUMN "legalHoldUntil" TIMESTAMP(3);
CREATE INDEX "content_versions_supersededAt_legalHoldUntil_idx" ON "content_versions"("supersededAt", "legalHoldUntil");
