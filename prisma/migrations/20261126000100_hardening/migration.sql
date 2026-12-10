-- Persist the governed proposal/approval/execution lifecycle.
ALTER TABLE "Case" ADD COLUMN "proposal" TEXT;
ALTER TABLE "Case" ADD COLUMN "approvalStatus" TEXT;
ALTER TABLE "Case" ADD COLUMN "approvedBy" TEXT;
ALTER TABLE "Case" ADD COLUMN "approvedAt" DATETIME;
ALTER TABLE "Case" ADD COLUMN "executedAt" DATETIME;
ALTER TABLE "Case" ADD COLUMN "resolution" TEXT;
ALTER TABLE "Case" ADD COLUMN "eventCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Case" ADD COLUMN "latestEventHash" TEXT;

-- Idempotency keys are unique per owner, not globally.
DROP INDEX "Case_submissionKey_key";
CREATE UNIQUE INDEX "Case_ownerId_submissionKey_key" ON "Case"("ownerId", "submissionKey");
