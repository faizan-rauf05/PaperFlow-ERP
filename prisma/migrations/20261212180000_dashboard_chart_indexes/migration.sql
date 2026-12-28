-- CreateIndex
CREATE INDEX "ProductionStage_stageType_status_completedAt_idx" ON "ProductionStage"("stageType", "status", "completedAt");

-- CreateIndex
CREATE INDEX "Invoice_issueDate_idx" ON "Invoice"("issueDate");

-- CreateIndex
CREATE INDEX "CustomerQuoteApproval_status_respondedAt_idx" ON "CustomerQuoteApproval"("status", "respondedAt");
