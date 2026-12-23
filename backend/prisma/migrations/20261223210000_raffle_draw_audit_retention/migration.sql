ALTER TABLE "raffle_draw_audits" ALTER COLUMN "adminUserId" DROP NOT NULL;
ALTER TABLE "raffle_draw_audits" DROP CONSTRAINT "raffle_draw_audits_adminUserId_fkey";
ALTER TABLE "raffle_draw_audits" ADD CONSTRAINT "raffle_draw_audits_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
