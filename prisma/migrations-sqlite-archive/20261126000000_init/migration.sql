-- CreateTable
CREATE TABLE "Member" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "deviceTokenHash" TEXT,
    "org" TEXT,
    "glyph" TEXT NOT NULL DEFAULT 'community-node',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Case" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ref" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "description" TEXT,
    "privacyProtected" BOOLEAN NOT NULL DEFAULT true,
    "submissionKey" TEXT,
    "checksum" TEXT,
    "riskScore" INTEGER NOT NULL DEFAULT 0,
    "duplicateOfRef" TEXT,
    "stage" TEXT NOT NULL DEFAULT 'queued',
    "status" TEXT NOT NULL DEFAULT 'Triaging',
    "priority" TEXT NOT NULL DEFAULT 'routine',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Case_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Member" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CaseEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sequence" INTEGER,
    "caseId" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "detail" TEXT,
    "tool" TEXT,
    "previousHash" TEXT,
    "hash" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CaseEvent_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ActionReceipt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "caseId" TEXT NOT NULL,
    "adapter" TEXT NOT NULL,
    "externalRef" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ActionReceipt_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Counter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "value" INTEGER NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Member_email_key" ON "Member"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Member_deviceTokenHash_key" ON "Member"("deviceTokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "Case_ref_key" ON "Case"("ref");

-- CreateIndex
CREATE UNIQUE INDEX "Case_submissionKey_key" ON "Case"("submissionKey");

-- CreateIndex
CREATE INDEX "Case_ownerId_createdAt_idx" ON "Case"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "Case_stage_createdAt_idx" ON "Case"("stage", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CaseEvent_sequence_key" ON "CaseEvent"("sequence");

-- CreateIndex
CREATE INDEX "CaseEvent_caseId_sequence_idx" ON "CaseEvent"("caseId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "ActionReceipt_caseId_key" ON "ActionReceipt"("caseId");

-- CreateIndex
CREATE UNIQUE INDEX "ActionReceipt_externalRef_key" ON "ActionReceipt"("externalRef");
