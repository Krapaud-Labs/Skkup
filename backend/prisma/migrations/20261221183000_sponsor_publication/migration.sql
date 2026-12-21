ALTER TABLE "sponsors" ADD COLUMN "publie" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "sponsors_publie_actif_idx" ON "sponsors"("publie", "actif");
