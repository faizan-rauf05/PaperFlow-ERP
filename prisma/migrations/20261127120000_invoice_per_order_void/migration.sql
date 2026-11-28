-- Invoices belong to the order (issued once it's customer-approved), not to a
-- delivery note, and "cancelled" invoices are now "void".

-- Status and notification wording
ALTER TYPE "InvoiceStatus" RENAME VALUE 'CANCELLED' TO 'VOID';
ALTER TYPE "NotificationType" RENAME VALUE 'DELIVERY_READY_TO_INVOICE' TO 'ORDER_READY_TO_INVOICE';

-- Cancel -> void
ALTER TABLE "Invoice" RENAME COLUMN "cancelledAt" TO "voidedAt";
ALTER TABLE "Invoice" RENAME COLUMN "cancelReason" TO "voidReason";
UPDATE "AuditLog" SET "action" = 'INVOICE_VOIDED' WHERE "action" = 'INVOICE_CANCELLED';

-- Invoices no longer reference delivery notes
DROP INDEX "Invoice_deliveryNoteId_idx";
ALTER TABLE "Invoice" DROP CONSTRAINT "Invoice_deliveryNoteId_fkey";
ALTER TABLE "Invoice" DROP COLUMN "deliveryNoteId";

-- ...and delivery notes no longer carry an "invoiced" flag
DROP INDEX "DeliveryNote_status_invoiced_idx";
ALTER TABLE "DeliveryNote" DROP COLUMN "invoiced";
CREATE INDEX "DeliveryNote_status_idx" ON "DeliveryNote"("status");
