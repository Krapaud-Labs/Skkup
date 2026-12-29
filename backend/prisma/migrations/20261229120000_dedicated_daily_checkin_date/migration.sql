ALTER TABLE "users"
ADD COLUMN "dernierCheckinAt" TIMESTAMP(3);

-- Older check-ins that credited points have an explicit, typed ledger row.
-- Backfill only that reliable evidence. The newer card-only check-ins do not
-- write this ledger type; their last date is ambiguous because
-- `derniereVisiteAt` also changes at login and during watch activity.
UPDATE "users" AS account
SET "dernierCheckinAt" = (
  SELECT MAX(daily_tx."createdAt")
  FROM "points_transactions" AS daily_tx
  WHERE daily_tx."userId" = account."id"
    AND daily_tx."type" = 'VISITE_QUOTIDIENNE'
);

-- Accounts without an explicit historical check-in remain null and receive
-- one card at their first check-in after deployment. If their previous streak
-- cannot be proven from a dated daily-check-in ledger row, the next streak
-- starts at day one instead of granting an unverifiable milestone bonus.
