ALTER TABLE "users" ADD COLUMN "codeParrainage" TEXT;
ALTER TABLE "users" ADD COLUMN "parrainId" TEXT;

UPDATE "users"
SET "codeParrainage" = UPPER(SUBSTRING(MD5("id" || RANDOM()::TEXT), 1, 12))
WHERE "codeParrainage" IS NULL;

ALTER TABLE "users" ALTER COLUMN "codeParrainage" SET NOT NULL;
ALTER TABLE "users" ALTER COLUMN "codeParrainage" SET DEFAULT UPPER(SUBSTRING(MD5(GEN_RANDOM_UUID()::TEXT), 1, 12));
CREATE UNIQUE INDEX "users_codeParrainage_key" ON "users"("codeParrainage");
CREATE INDEX "users_parrainId_idx" ON "users"("parrainId");
ALTER TABLE "users" ADD CONSTRAINT "users_parrainId_fkey"
  FOREIGN KEY ("parrainId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
