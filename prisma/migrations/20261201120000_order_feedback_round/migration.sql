-- Customer ownership by a sales person
ALTER TABLE "Customer" ADD COLUMN "salesRepId" TEXT;
CREATE INDEX "Customer_salesRepId_idx" ON "Customer"("salesRepId");
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_salesRepId_fkey" FOREIGN KEY ("salesRepId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Handle: none / twisted / flat (was a yes/no flag; "with handle" becomes twisted)
CREATE TYPE "HandleType" AS ENUM ('NONE', 'TWISTED', 'FLAT');
ALTER TABLE "OrderLine" ADD COLUMN "handleType" "HandleType" NOT NULL DEFAULT 'NONE';
UPDATE "OrderLine" SET "handleType" = 'TWISTED' WHERE "withHandle" = true;
ALTER TABLE "OrderLine" DROP COLUMN "withHandle";

-- Paper gsm, cliche profit/discount, per-line approved price
ALTER TABLE "OrderLine" ADD COLUMN "paperGsm" INTEGER NOT NULL DEFAULT 60;
ALTER TABLE "OrderLine" ADD COLUMN "clicheProfitPct" DECIMAL(7,2);
ALTER TABLE "OrderLine" ADD COLUMN "clicheDiscount" DECIMAL(14,4);
ALTER TABLE "OrderLine" ADD COLUMN "approvedLineTotal" DECIMAL(14,4);

-- Order history
CREATE TABLE "OrderEvent" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "actorId" TEXT,
    "type" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "remarks" TEXT,
    "changes" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OrderEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "OrderEvent_orderId_createdAt_idx" ON "OrderEvent"("orderId", "createdAt");
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "ProductionOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
