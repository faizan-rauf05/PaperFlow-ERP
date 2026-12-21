-- Dashboards and order lists filter orders by creation date (and by sales rep).
CREATE INDEX "ProductionOrder_createdAt_idx" ON "ProductionOrder"("createdAt");
CREATE INDEX "ProductionOrder_salesRepId_createdAt_idx" ON "ProductionOrder"("salesRepId", "createdAt");
