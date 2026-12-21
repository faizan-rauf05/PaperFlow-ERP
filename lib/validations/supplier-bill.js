import { z } from "zod";
import { dateString, optionalText, parseNumberInput, requiredNumber, blankToUndefined } from "@/lib/validations/number-fields";

/**
 * Supplier bill form. Validates RAW form input, so the same schema gives
 * field errors in the browser and guards the API. Supplier payments reuse
 * paymentSchema (lib/validations/billing.js).
 */

const attachmentUrls = z.array(z.string().url()).max(10, "At most 10 photos").optional().default([]);

export const supplierBillSchema = z.object({
  supplierId: z.string({ required_error: "Choose the supplier" }).trim().min(1, "Choose the supplier"),
  billNo: z.string({ required_error: "Enter the supplier's invoice number" }).trim().min(1, "Enter the supplier's invoice number").max(60),
  billDate: dateString("Invoice date"),
  dueDate: z.preprocess(blankToUndefined, dateString("Due date").optional()),
  currency: z.enum(["KWD", "USD", "EUR"], { errorMap: () => ({ message: "Choose the currency" }) }),
  total: z.preprocess(
    parseNumberInput,
    requiredNumber("Invoice total")
      .positive("The total must be greater than 0")
      .max(999999999, "The total is too large")
      .refine((v) => Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-6, "The total can have at most 3 decimals"),
  ),
  receiptIds: z.array(z.string()).max(500).optional().default([]),
  notes: optionalText(500, "Notes"),
  attachmentUrls,
});
