ALTER TABLE "users" ADD COLUMN "retentionNoticeSentAt" TIMESTAMP(3);
CREATE INDEX "users_role_retentionNoticeSentAt_derniereVisiteAt_idx"
  ON "users"("role", "retentionNoticeSentAt", "derniereVisiteAt");

ALTER TABLE "points_transactions" ADD COLUMN "retentionExpiresAt" TIMESTAMP(3);
CREATE INDEX "points_transactions_retentionExpiresAt_idx"
  ON "points_transactions"("retentionExpiresAt");

ALTER TABLE "watch_sessions" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "watch_sessions" DROP CONSTRAINT "watch_sessions_userId_fkey";
ALTER TABLE "watch_sessions" ADD CONSTRAINT "watch_sessions_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "points_transactions" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "points_transactions" DROP CONSTRAINT "points_transactions_userId_fkey";
ALTER TABLE "points_transactions" ADD CONSTRAINT "points_transactions_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "shop_purchases" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "shop_purchases" DROP CONSTRAINT "shop_purchases_userId_fkey";
ALTER TABLE "shop_purchases" ADD CONSTRAINT "shop_purchases_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "raffle_tickets" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "raffle_tickets" DROP CONSTRAINT "raffle_tickets_userId_fkey";
ALTER TABLE "raffle_tickets" ADD CONSTRAINT "raffle_tickets_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "raffle_winners" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "raffle_winners" DROP CONSTRAINT "raffle_winners_userId_fkey";
ALTER TABLE "raffle_winners" ADD CONSTRAINT "raffle_winners_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "scratch_cards" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "scratch_cards" DROP CONSTRAINT "scratch_cards_userId_fkey";
ALTER TABLE "scratch_cards" ADD CONSTRAINT "scratch_cards_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "fraud_flags" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "fraud_flags" DROP CONSTRAINT "fraud_flags_userId_fkey";
ALTER TABLE "fraud_flags" ADD CONSTRAINT "fraud_flags_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
