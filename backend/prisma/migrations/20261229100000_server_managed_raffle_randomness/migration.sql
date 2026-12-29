-- Additive migration for the server-managed raffle protocol.
-- Historical results remain identified as legacy; no historical randomness
-- proof is fabricated by this migration.
DO $preflight$
BEGIN
  IF to_regclass('public.raffles') IS NULL THEN
    RAISE EXCEPTION 'Preflight failed: public.raffles is missing';
  END IF;

  IF to_regclass('public.raffle_draw_audits') IS NULL THEN
    RAISE EXCEPTION 'Preflight failed: public.raffle_draw_audits is missing';
  END IF;
END
$preflight$;

ALTER TYPE "RaffleStatus" ADD VALUE IF NOT EXISTS 'EN_ATTENTE_BEACON';
ALTER TYPE "RaffleStatus" ADD VALUE IF NOT EXISTS 'RONDE_MANQUEE';

ALTER TABLE "raffles"
  ADD COLUMN "randomnessProtocolVersion" TEXT,
  ADD COLUMN "legacySeedCommitment" TEXT,
  ADD COLUMN "drandChainHash" TEXT,
  ADD COLUMN "drandRound" TEXT,
  ADD COLUMN "drandScheduledAt" TIMESTAMP(3),
  ADD COLUMN "participantsFrozenAt" TIMESTAMP(3),
  ADD COLUMN "beaconRandomness" TEXT,
  ADD COLUMN "beaconSignature" TEXT,
  ADD COLUMN "drawAlgorithmVersion" TEXT;

-- Preserve the prior operator commitment and explicitly label every existing
-- raffle as legacy, according to what the old implementation actually did.
UPDATE "raffles"
SET
  "randomnessProtocolVersion" = CASE
    WHEN "statut" = 'TIRE' AND "engagementGraine" IS NOT NULL THEN 'legacy-manual-v1'
    WHEN "statut" = 'TIRE' THEN 'legacy-csprng-v0'
    WHEN "engagementGraine" IS NOT NULL THEN 'legacy-manual-v1'
    ELSE 'legacy-csprng-v0'
  END,
  "legacySeedCommitment" = "engagementGraine";

CREATE TABLE "raffle_server_seeds" (
  "raffleId" TEXT NOT NULL,
  "seed" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "raffle_server_seeds_pkey" PRIMARY KEY ("raffleId")
);

CREATE TABLE "raffle_draw_participants" (
  "raffleId" TEXT NOT NULL,
  "ticketId" TEXT NOT NULL,
  "position" INTEGER NOT NULL,

  CONSTRAINT "raffle_draw_participants_pkey" PRIMARY KEY ("raffleId", "ticketId")
);

CREATE UNIQUE INDEX "raffle_draw_participants_raffleId_position_key"
  ON "raffle_draw_participants"("raffleId", "position");

CREATE INDEX "raffle_draw_participants_raffleId_position_idx"
  ON "raffle_draw_participants"("raffleId", "position");

ALTER TABLE "raffle_server_seeds"
  ADD CONSTRAINT "raffle_server_seeds_raffleId_fkey"
  FOREIGN KEY ("raffleId") REFERENCES "raffles"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "raffle_draw_participants"
  ADD CONSTRAINT "raffle_draw_participants_raffleId_fkey"
  FOREIGN KEY ("raffleId") REFERENCES "raffles"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
