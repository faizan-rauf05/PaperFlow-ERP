-- CreateEnum
CREATE TYPE "PayMethod" AS ENUM ('CASH', 'BANK_TRANSFER');

-- CreateEnum
CREATE TYPE "PayrollStatus" AS ENUM ('DRAFT', 'APPROVED', 'PAID');

-- CreateEnum
CREATE TYPE "OvertimeType" AS ENUM ('FIXED', 'HOURLY', 'DOUBLE_HOURLY');

-- CreateEnum
CREATE TYPE "AdjustmentKind" AS ENUM ('BONUS', 'DEDUCTION');

-- AlterTable
ALTER TABLE "Employee" ADD COLUMN     "allowance" DECIMAL(12,3) NOT NULL DEFAULT 0,
ADD COLUMN     "basicSalary" DECIMAL(12,3),
ADD COLUMN     "paymentMethod" "PayMethod" NOT NULL DEFAULT 'CASH';

-- CreateTable
CREATE TABLE "PayrollRun" (
    "id" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "status" "PayrollStatus" NOT NULL DEFAULT 'DRAFT',
    "daysPerMonth" INTEGER NOT NULL,
    "standardHours" DECIMAL(4,2) NOT NULL,
    "notes" TEXT,
    "createdById" TEXT,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "paidById" TEXT,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollLine" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "employeeNo" TEXT NOT NULL,
    "employeeName" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL,
    "basicSalary" DECIMAL(12,3) NOT NULL,
    "allowance" DECIMAL(12,3) NOT NULL,
    "paymentMethod" "PayMethod" NOT NULL,
    "overtimeTotal" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "bonusTotal" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "deductionTotal" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "netPay" DECIMAL(12,3) NOT NULL,

    CONSTRAINT "PayrollLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollOvertime" (
    "id" TEXT NOT NULL,
    "lineId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "type" "OvertimeType" NOT NULL,
    "hours" DECIMAL(5,2),
    "amount" DECIMAL(12,3) NOT NULL,
    "note" TEXT,

    CONSTRAINT "PayrollOvertime_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollAdjustment" (
    "id" TEXT NOT NULL,
    "lineId" TEXT NOT NULL,
    "kind" "AdjustmentKind" NOT NULL,
    "amount" DECIMAL(12,3) NOT NULL,
    "note" TEXT NOT NULL,

    CONSTRAINT "PayrollAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PayrollRun_month_key" ON "PayrollRun"("month");

-- CreateIndex
CREATE INDEX "PayrollLine_employeeId_idx" ON "PayrollLine"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "PayrollLine_runId_employeeId_key" ON "PayrollLine"("runId", "employeeId");

-- CreateIndex
CREATE INDEX "PayrollOvertime_lineId_idx" ON "PayrollOvertime"("lineId");

-- CreateIndex
CREATE INDEX "PayrollAdjustment_lineId_idx" ON "PayrollAdjustment"("lineId");

-- AddForeignKey
ALTER TABLE "PayrollLine" ADD CONSTRAINT "PayrollLine_runId_fkey" FOREIGN KEY ("runId") REFERENCES "PayrollRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollLine" ADD CONSTRAINT "PayrollLine_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollOvertime" ADD CONSTRAINT "PayrollOvertime_lineId_fkey" FOREIGN KEY ("lineId") REFERENCES "PayrollLine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollAdjustment" ADD CONSTRAINT "PayrollAdjustment_lineId_fkey" FOREIGN KEY ("lineId") REFERENCES "PayrollLine"("id") ON DELETE CASCADE ON UPDATE CASCADE;
