DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "fraud_flags"
    WHERE "watchSessionId" IS NOT NULL
    GROUP BY "watchSessionId", "type"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot add fraud flag uniqueness: duplicate non-null (watchSessionId, type) rows exist; review and resolve them before retrying this migration.';
  END IF;
END $$;

DROP INDEX "fraud_flags_watchSessionId_idx";

CREATE UNIQUE INDEX "fraud_flags_watchSessionId_type_key"
ON "fraud_flags"("watchSessionId", "type");
