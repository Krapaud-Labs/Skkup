ALTER TABLE "raffle_winners"
  ADD COLUMN "remiseClotureeAt" TIMESTAMP(3),
  ALTER COLUMN "ticketId" DROP NOT NULL;

ALTER TABLE "raffle_winners"
  DROP CONSTRAINT "raffle_winners_ticketId_fkey",
  ADD CONSTRAINT "raffle_winners_ticketId_fkey"
    FOREIGN KEY ("ticketId") REFERENCES "raffle_tickets"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "raffle_winners_userId_remiseClotureeAt_idx"
  ON "raffle_winners"("userId", "remiseClotureeAt");

CREATE INDEX "raffle_winners_remiseClotureeAt_idx"
  ON "raffle_winners"("remiseClotureeAt");

ALTER TABLE "raffle_winners"
  ADD COLUMN "remiseClotureeParId" TEXT;

ALTER TABLE "raffle_winners"
  ADD CONSTRAINT "raffle_winners_remiseClotureeParId_fkey"
    FOREIGN KEY ("remiseClotureeParId") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "shop_purchases"
  ADD COLUMN "retentionExpiresAt" TIMESTAMP(3);

CREATE INDEX "shop_purchases_retentionExpiresAt_idx"
  ON "shop_purchases"("retentionExpiresAt");
