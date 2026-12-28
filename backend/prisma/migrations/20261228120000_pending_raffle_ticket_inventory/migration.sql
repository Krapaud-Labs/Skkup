-- Preflight: this migration is additive. Abort if the expected baseline is
-- missing or if an unexpected nullable raffle reference already exists.
DO $preflight$
BEGIN
  IF to_regclass('public.raffle_tickets') IS NULL THEN
    RAISE EXCEPTION 'Preflight failed: public.raffle_tickets is missing';
  END IF;

  IF to_regclass('public.scratch_cards') IS NULL THEN
    RAISE EXCEPTION 'Preflight failed: public.scratch_cards is missing';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "raffle_tickets"
    WHERE "raffleId" IS NULL
  ) THEN
    RAISE EXCEPTION 'Preflight failed: raffle_tickets already contains pending rows';
  END IF;
END
$preflight$;

-- Preserve every existing raffle assignment while allowing a newly won
-- Premium ticket to wait for an open raffle.
ALTER TABLE "raffle_tickets"
  ALTER COLUMN "raffleId" DROP NOT NULL;

ALTER TABLE "raffle_tickets"
  ADD COLUMN "sourceScratchCardId" TEXT;

CREATE UNIQUE INDEX "raffle_tickets_sourceScratchCardId_key"
  ON "raffle_tickets"("sourceScratchCardId");

ALTER TABLE "raffle_tickets"
  ADD CONSTRAINT "raffle_tickets_sourceScratchCardId_fkey"
  FOREIGN KEY ("sourceScratchCardId")
  REFERENCES "scratch_cards"("id")
  ON DELETE SET NULL
  ON UPDATE CASCADE;
