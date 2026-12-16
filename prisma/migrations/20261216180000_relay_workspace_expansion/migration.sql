-- AlterTable
ALTER TABLE "Case" ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "assignedTeam" TEXT,
ADD COLUMN     "assignedToId" TEXT,
ADD COLUMN     "categoryConfidence" DOUBLE PRECISION,
ADD COLUMN     "dueAt" TIMESTAMP(3),
ADD COLUMN     "duplicateScore" DOUBLE PRECISION,
ADD COLUMN     "escalatedAt" TIMESTAMP(3),
ADD COLUMN     "language" TEXT,
ADD COLUMN     "reopenedCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "resolutionEvidenceRef" TEXT,
ADD COLUMN     "resolutionOutcome" TEXT,
ADD COLUMN     "sentiment" TEXT,
ADD COLUMN     "severityOverride" TEXT,
ADD COLUMN     "suggestedCategory" TEXT;

-- AlterTable
ALTER TABLE "Member" ADD COLUMN     "language" TEXT NOT NULL DEFAULT 'en',
ADD COLUMN     "notifyOnComment" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyOnResolution" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'UTC';

-- CreateTable
CREATE TABLE "CaseComment" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "caseId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "visibility" TEXT NOT NULL DEFAULT 'participants',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseTag" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "caseId" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseEvidence" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "caseId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'link',
    "url" TEXT,
    "sha256" TEXT,
    "status" TEXT NOT NULL DEFAULT 'submitted',
    "addedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseLink" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "caseId" TEXT NOT NULL,
    "linkedCaseId" TEXT NOT NULL,
    "relation" TEXT NOT NULL DEFAULT 'related',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseFeedback" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "caseId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CaseFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedView" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "memberId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "filterJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedView_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SlaPolicy" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "category" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'any',
    "responseMinutes" INTEGER NOT NULL,
    "resolutionMinutes" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SlaPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CaseComment_caseId_createdAt_idx" ON "CaseComment"("caseId", "createdAt");

-- CreateIndex
CREATE INDEX "CaseComment_tenantId_idx" ON "CaseComment"("tenantId");

-- CreateIndex
CREATE INDEX "CaseTag_tag_idx" ON "CaseTag"("tag");

-- CreateIndex
CREATE INDEX "CaseTag_tenantId_idx" ON "CaseTag"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "CaseTag_caseId_tag_key" ON "CaseTag"("caseId", "tag");

-- CreateIndex
CREATE INDEX "CaseEvidence_caseId_createdAt_idx" ON "CaseEvidence"("caseId", "createdAt");

-- CreateIndex
CREATE INDEX "CaseEvidence_tenantId_idx" ON "CaseEvidence"("tenantId");

-- CreateIndex
CREATE INDEX "CaseLink_caseId_idx" ON "CaseLink"("caseId");

-- CreateIndex
CREATE INDEX "CaseLink_tenantId_idx" ON "CaseLink"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "CaseLink_caseId_linkedCaseId_relation_key" ON "CaseLink"("caseId", "linkedCaseId", "relation");

-- CreateIndex
CREATE INDEX "CaseFeedback_tenantId_idx" ON "CaseFeedback"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "CaseFeedback_caseId_memberId_key" ON "CaseFeedback"("caseId", "memberId");

-- CreateIndex
CREATE INDEX "SavedView_tenantId_idx" ON "SavedView"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "SavedView_memberId_name_key" ON "SavedView"("memberId", "name");

-- CreateIndex
CREATE INDEX "SlaPolicy_tenantId_idx" ON "SlaPolicy"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "SlaPolicy_category_priority_key" ON "SlaPolicy"("category", "priority");

-- AddForeignKey
ALTER TABLE "CaseComment" ADD CONSTRAINT "CaseComment_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseTag" ADD CONSTRAINT "CaseTag_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseEvidence" ADD CONSTRAINT "CaseEvidence_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseLink" ADD CONSTRAINT "CaseLink_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseLink" ADD CONSTRAINT "CaseLink_linkedCaseId_fkey" FOREIGN KEY ("linkedCaseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseFeedback" ADD CONSTRAINT "CaseFeedback_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseFeedback" ADD CONSTRAINT "CaseFeedback_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedView" ADD CONSTRAINT "SavedView_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

