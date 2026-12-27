ALTER TABLE "users"
  ADD COLUMN "cguVersion" TEXT,
  ADD COLUMN "cguAcceptedAt" TIMESTAMP(3),
  ADD COLUMN "reglementVersion" TEXT,
  ADD COLUMN "reglementAcceptedAt" TIMESTAMP(3),
  ADD COLUMN "attestationAgeResidenceVersion" TEXT,
  ADD COLUMN "attestationAgeResidenceAt" TIMESTAMP(3);
