-- CreateTable
CREATE TABLE "Tenant" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Member" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerifiedAt" TIMESTAMP(3),
    "deviceTokenHash" TEXT,
    "org" TEXT,
    "glyph" TEXT NOT NULL DEFAULT 'community-node',
    "sessionVersion" INTEGER NOT NULL DEFAULT 1,
    "tenantId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Case" (
    "id" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "tenantId" TEXT,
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
    "proposal" TEXT,
    "approvalStatus" TEXT,
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "executedAt" TIMESTAMP(3),
    "resolution" TEXT,
    "eventCount" INTEGER NOT NULL DEFAULT 0,
    "latestEventHash" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Case_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseEvent" (
    "id" TEXT NOT NULL,
    "sequence" INTEGER,
    "caseId" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "detail" TEXT,
    "tool" TEXT,
    "previousHash" TEXT,
    "hash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActionReceipt" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "adapter" TEXT NOT NULL,
    "externalRef" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActionReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Counter" (
    "id" TEXT NOT NULL,
    "value" INTEGER NOT NULL,

    CONSTRAINT "Counter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailToken" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "consumedAt" TIMESTAMP(3),

    CONSTRAINT "EmailToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationConnector" (
    "id" TEXT NOT NULL,
    "connectorId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "vendor" TEXT NOT NULL,
    "version" TEXT NOT NULL DEFAULT '1.0.0',
    "category" TEXT NOT NULL,
    "synthetic" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "configJson" TEXT NOT NULL DEFAULT '{}',
    "capabilitiesJson" TEXT NOT NULL DEFAULT '[]',
    "scopesJson" TEXT NOT NULL DEFAULT '[]',
    "lastHealth" TEXT,
    "lastHealthAt" TIMESTAMP(3),
    "consecutiveFailures" INTEGER NOT NULL DEFAULT 0,
    "suspended" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrationConnector_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConnectorCredential" (
    "id" TEXT NOT NULL,
    "connectorId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "authType" TEXT NOT NULL,
    "encrypted" BYTEA NOT NULL,
    "keyVersion" INTEGER NOT NULL DEFAULT 1,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConnectorCredential_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationEvent" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "schemaVersion" TEXT NOT NULL DEFAULT '1.0.0',
    "source" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "subject" TEXT NOT NULL,
    "correlationId" TEXT,
    "causationId" TEXT,
    "actorType" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "classification" TEXT NOT NULL DEFAULT 'organization_private',
    "dataJson" TEXT NOT NULL DEFAULT '{}',
    "status" TEXT NOT NULL DEFAULT 'published',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrationEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebhookEndpoint" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "secretHash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "failures" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WebhookEndpoint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebhookDelivery" (
    "id" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "eventId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'received',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "statusCode" INTEGER,
    "error" TEXT,
    "nextRetryAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WebhookDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncCursor" (
    "id" TEXT NOT NULL,
    "connectorId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "stream" TEXT NOT NULL,
    "cursor" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SyncCursor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalIdMap" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "provider" TEXT NOT NULL,
    "externalType" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "tavyraType" TEXT NOT NULL,
    "tavyraId" TEXT NOT NULL,
    "mappingVersion" TEXT NOT NULL DEFAULT '1.0.0',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExternalIdMap_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MappingProfile" (
    "id" TEXT NOT NULL,
    "connectorId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL DEFAULT '1.0.0',
    "rulesJson" TEXT NOT NULL DEFAULT '[]',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MappingProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommandReceipt" (
    "id" TEXT NOT NULL,
    "connectorId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "command" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "externalRef" TEXT,
    "status" TEXT NOT NULL DEFAULT 'submitted',
    "detail" TEXT NOT NULL DEFAULT '',
    "actorId" TEXT NOT NULL DEFAULT '',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CommandReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "McpServer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "authType" TEXT NOT NULL DEFAULT 'none',
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "riskClass" TEXT NOT NULL DEFAULT 'standard',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "McpServer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "McpToolGrant" (
    "id" TEXT NOT NULL,
    "serverId" TEXT NOT NULL,
    "agent" TEXT NOT NULL,
    "tool" TEXT NOT NULL,
    "scopes" TEXT NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "McpToolGrant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "A2AAgent" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "cardUrl" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "A2AAgent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationAudit" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "target" TEXT NOT NULL DEFAULT '',
    "detail" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntegrationAudit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChainNetwork" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "chainId" TEXT NOT NULL DEFAULT '',
    "cluster" TEXT NOT NULL DEFAULT '',
    "mode" TEXT NOT NULL DEFAULT 'development',
    "publishingEnabled" BOOLEAN NOT NULL DEFAULT false,
    "rpcLabel" TEXT NOT NULL DEFAULT 'unconfigured',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChainNetwork_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChainContract" (
    "id" TEXT NOT NULL,
    "networkKey" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'registry',
    "address" TEXT NOT NULL DEFAULT '',
    "adminRef" TEXT NOT NULL DEFAULT '',
    "publisherRef" TEXT NOT NULL DEFAULT '',
    "deployedAt" TIMESTAMP(3),
    "deployTxRef" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChainContract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProofBatch" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "merkleRoot" TEXT NOT NULL,
    "schemaVersion" INTEGER NOT NULL DEFAULT 1,
    "leafCount" INTEGER NOT NULL,
    "milestone" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "tenantId" TEXT NOT NULL DEFAULT 'tavyra-default',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProofBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProofBatchLeaf" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "leafIndex" INTEGER NOT NULL,
    "leafHash" TEXT NOT NULL,
    "schemaVersion" INTEGER NOT NULL DEFAULT 1,
    "saltRef" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "ProofBatchLeaf_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChainAnchor" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "networkKey" TEXT NOT NULL,
    "txRef" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "slotOrBlock" TEXT NOT NULL DEFAULT '',
    "confirmations" INTEGER NOT NULL DEFAULT 0,
    "finalized" BOOLEAN NOT NULL DEFAULT false,
    "error" TEXT NOT NULL DEFAULT '',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChainAnchor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WalletAccount" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "network" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WalletAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChainFeeRecord" (
    "id" TEXT NOT NULL,
    "networkKey" TEXT NOT NULL,
    "anchorId" TEXT NOT NULL DEFAULT '',
    "amountWei" TEXT NOT NULL DEFAULT '0',
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChainFeeRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChainHealthCheck" (
    "id" TEXT NOT NULL,
    "networkKey" TEXT NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "detail" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChainHealthCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WalletChallenge" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "network" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WalletChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChainIndexerCursor" (
    "id" TEXT NOT NULL,
    "networkKey" TEXT NOT NULL,
    "cursor" TEXT NOT NULL DEFAULT '0',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChainIndexerCursor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentRun" (
    "id" TEXT NOT NULL,
    "agent" TEXT NOT NULL,
    "workflowId" TEXT NOT NULL,
    "tenantId" TEXT,
    "caseId" TEXT,
    "caseRef" TEXT,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "approvalStatus" TEXT,
    "provider" TEXT NOT NULL DEFAULT 'deterministic',
    "model" TEXT NOT NULL DEFAULT '',
    "promptVersion" TEXT NOT NULL DEFAULT 'det-v1',
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "estimatedCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "errorCode" TEXT,
    "errorDetail" TEXT,
    "retryOfId" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentStep" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "agent" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "summary" TEXT,
    "confidence" DOUBLE PRECISION,
    "abstained" BOOLEAN NOT NULL DEFAULT false,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "traceId" TEXT,
    "errorCode" TEXT,
    "errorDetail" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ToolInvocation" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "agent" TEXT NOT NULL,
    "stepStage" TEXT,
    "tool" TEXT NOT NULL,
    "actionClass" TEXT NOT NULL,
    "policyAllowed" BOOLEAN NOT NULL DEFAULT false,
    "policyReason" TEXT NOT NULL DEFAULT '',
    "approvalId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PROPOSED',
    "connectorId" TEXT,
    "externalRef" TEXT,
    "idempotencyKey" TEXT,
    "requestId" TEXT,
    "correlationId" TEXT,
    "latencyMs" INTEGER,
    "errorDetail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ToolInvocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentCheckpoint" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "stateJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentCheckpoint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateLimitBucket" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "resetAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateLimitBucket_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "Member_email_key" ON "Member"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Member_deviceTokenHash_key" ON "Member"("deviceTokenHash");

-- CreateIndex
CREATE INDEX "Member_tenantId_idx" ON "Member"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Case_ref_key" ON "Case"("ref");

-- CreateIndex
CREATE INDEX "Case_ownerId_createdAt_idx" ON "Case"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "Case_stage_createdAt_idx" ON "Case"("stage", "createdAt");

-- CreateIndex
CREATE INDEX "Case_tenantId_createdAt_idx" ON "Case"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Case_ownerId_submissionKey_key" ON "Case"("ownerId", "submissionKey");

-- CreateIndex
CREATE UNIQUE INDEX "CaseEvent_sequence_key" ON "CaseEvent"("sequence");

-- CreateIndex
CREATE INDEX "CaseEvent_caseId_sequence_idx" ON "CaseEvent"("caseId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "ActionReceipt_caseId_key" ON "ActionReceipt"("caseId");

-- CreateIndex
CREATE UNIQUE INDEX "ActionReceipt_externalRef_key" ON "ActionReceipt"("externalRef");

-- CreateIndex
CREATE UNIQUE INDEX "EmailToken_tokenHash_key" ON "EmailToken"("tokenHash");

-- CreateIndex
CREATE INDEX "EmailToken_memberId_purpose_idx" ON "EmailToken"("memberId", "purpose");

-- CreateIndex
CREATE INDEX "IntegrationConnector_tenantId_status_idx" ON "IntegrationConnector"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationConnector_tenantId_connectorId_key" ON "IntegrationConnector"("tenantId", "connectorId");

-- CreateIndex
CREATE UNIQUE INDEX "ConnectorCredential_connectorId_key" ON "ConnectorCredential"("connectorId");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationEvent_eventId_key" ON "IntegrationEvent"("eventId");

-- CreateIndex
CREATE INDEX "IntegrationEvent_tenantId_eventType_createdAt_idx" ON "IntegrationEvent"("tenantId", "eventType", "createdAt");

-- CreateIndex
CREATE INDEX "IntegrationEvent_status_createdAt_idx" ON "IntegrationEvent"("status", "createdAt");

-- CreateIndex
CREATE INDEX "WebhookEndpoint_tenantId_provider_idx" ON "WebhookEndpoint"("tenantId", "provider");

-- CreateIndex
CREATE INDEX "WebhookDelivery_tenantId_direction_createdAt_idx" ON "WebhookDelivery"("tenantId", "direction", "createdAt");

-- CreateIndex
CREATE INDEX "WebhookDelivery_status_nextRetryAt_idx" ON "WebhookDelivery"("status", "nextRetryAt");

-- CreateIndex
CREATE UNIQUE INDEX "SyncCursor_tenantId_connectorId_stream_key" ON "SyncCursor"("tenantId", "connectorId", "stream");

-- CreateIndex
CREATE INDEX "ExternalIdMap_tenantId_tavyraType_tavyraId_idx" ON "ExternalIdMap"("tenantId", "tavyraType", "tavyraId");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalIdMap_tenantId_provider_externalType_externalId_key" ON "ExternalIdMap"("tenantId", "provider", "externalType", "externalId");

-- CreateIndex
CREATE INDEX "MappingProfile_tenantId_connectorId_idx" ON "MappingProfile"("tenantId", "connectorId");

-- CreateIndex
CREATE UNIQUE INDEX "CommandReceipt_idempotencyKey_key" ON "CommandReceipt"("idempotencyKey");

-- CreateIndex
CREATE INDEX "CommandReceipt_tenantId_status_createdAt_idx" ON "CommandReceipt"("tenantId", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "McpServer_tenantId_endpoint_key" ON "McpServer"("tenantId", "endpoint");

-- CreateIndex
CREATE UNIQUE INDEX "McpToolGrant_serverId_agent_tool_key" ON "McpToolGrant"("serverId", "agent", "tool");

-- CreateIndex
CREATE UNIQUE INDEX "A2AAgent_tenantId_cardUrl_key" ON "A2AAgent"("tenantId", "cardUrl");

-- CreateIndex
CREATE INDEX "IntegrationAudit_tenantId_createdAt_idx" ON "IntegrationAudit"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChainNetwork_key_key" ON "ChainNetwork"("key");

-- CreateIndex
CREATE UNIQUE INDEX "ChainContract_networkKey_kind_key" ON "ChainContract"("networkKey", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "ProofBatch_batchId_key" ON "ProofBatch"("batchId");

-- CreateIndex
CREATE UNIQUE INDEX "ProofBatchLeaf_batchId_leafIndex_key" ON "ProofBatchLeaf"("batchId", "leafIndex");

-- CreateIndex
CREATE INDEX "ChainAnchor_networkKey_status_idx" ON "ChainAnchor"("networkKey", "status");

-- CreateIndex
CREATE INDEX "WalletAccount_memberId_idx" ON "WalletAccount"("memberId");

-- CreateIndex
CREATE UNIQUE INDEX "WalletAccount_network_address_key" ON "WalletAccount"("network", "address");

-- CreateIndex
CREATE INDEX "ChainFeeRecord_networkKey_createdAt_idx" ON "ChainFeeRecord"("networkKey", "createdAt");

-- CreateIndex
CREATE INDEX "ChainHealthCheck_networkKey_createdAt_idx" ON "ChainHealthCheck"("networkKey", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "WalletChallenge_nonce_key" ON "WalletChallenge"("nonce");

-- CreateIndex
CREATE INDEX "WalletChallenge_memberId_network_idx" ON "WalletChallenge"("memberId", "network");

-- CreateIndex
CREATE UNIQUE INDEX "ChainIndexerCursor_networkKey_key" ON "ChainIndexerCursor"("networkKey");

-- CreateIndex
CREATE INDEX "AgentRun_tenantId_status_createdAt_idx" ON "AgentRun"("tenantId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "AgentRun_caseId_createdAt_idx" ON "AgentRun"("caseId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AgentRun_workflowId_agent_key" ON "AgentRun"("workflowId", "agent");

-- CreateIndex
CREATE INDEX "AgentStep_runId_createdAt_idx" ON "AgentStep"("runId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AgentStep_runId_stage_key" ON "AgentStep"("runId", "stage");

-- CreateIndex
CREATE UNIQUE INDEX "ToolInvocation_idempotencyKey_key" ON "ToolInvocation"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ToolInvocation_runId_createdAt_idx" ON "ToolInvocation"("runId", "createdAt");

-- CreateIndex
CREATE INDEX "ToolInvocation_agent_tool_createdAt_idx" ON "ToolInvocation"("agent", "tool", "createdAt");

-- CreateIndex
CREATE INDEX "AgentCheckpoint_runId_createdAt_idx" ON "AgentCheckpoint"("runId", "createdAt");

-- CreateIndex
CREATE INDEX "RateLimitBucket_resetAt_idx" ON "RateLimitBucket"("resetAt");

-- AddForeignKey
ALTER TABLE "Member" ADD CONSTRAINT "Member_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Case" ADD CONSTRAINT "Case_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Case" ADD CONSTRAINT "Case_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseEvent" ADD CONSTRAINT "CaseEvent_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActionReceipt" ADD CONSTRAINT "ActionReceipt_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailToken" ADD CONSTRAINT "EmailToken_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConnectorCredential" ADD CONSTRAINT "ConnectorCredential_connectorId_fkey" FOREIGN KEY ("connectorId") REFERENCES "IntegrationConnector"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommandReceipt" ADD CONSTRAINT "CommandReceipt_connectorId_fkey" FOREIGN KEY ("connectorId") REFERENCES "IntegrationConnector"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "McpToolGrant" ADD CONSTRAINT "McpToolGrant_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "McpServer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProofBatchLeaf" ADD CONSTRAINT "ProofBatchLeaf_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ProofBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChainAnchor" ADD CONSTRAINT "ChainAnchor_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ProofBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentRun" ADD CONSTRAINT "AgentRun_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentStep" ADD CONSTRAINT "AgentStep_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AgentRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ToolInvocation" ADD CONSTRAINT "ToolInvocation_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AgentRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentCheckpoint" ADD CONSTRAINT "AgentCheckpoint_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AgentRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
