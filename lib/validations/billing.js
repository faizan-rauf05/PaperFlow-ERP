import { z } from "zod";
import { PAYMENT_METHODS } from "@/lib/billing";
import { dateString, optionalText, parseNumberInput, requiredNumber } from "@/lib/validations/number-fields";

/**
 * Delivery / invoice / payment forms. Like the other schemas these validate
 * RAW form input, so the same schema gives field errors in the browser and
 * guards the API.
 */

const optionalCount = (label) =>
  z.preprocess(
    parseNumberInput,
    z
      .number({ invalid_type_error: `${label} must be a number` })
      .int(`${label} must be a whole number`)
      .min(0, `${label} can't be negative`)
      .optional(),
  );

const proofUrls = z.array(z.string().url()).max(10, "At most 10 photos").optional().default([]);

export const deliveryNoteSchema = z.object({
  orderId: z.string().min(1, "Choose an order"),
  driverName: optionalText(100, "Driver name"),
  vehicleNo: optionalText(30, "Vehicle number"),
  notes: optionalText(500, "Notes"),
  lines: z
    .array(
      z.object({
        orderLineId: z.string().min(1),
        // 0 / blank = this line isn't on this delivery.
        bags: z.preprocess(
          parseNumberInput,
          z.number({ invalid_type_error: "Bags must be a number" }).min(0, "Bags can't be negative").optional(),
        ),
        cartons: optionalCount("Cartons"),
      }),
    )
    .refine((lines) => lines.some((l) => (l.bags ?? 0) > 0), "Enter bags for at least one line"),
});

export const markDeliveredSchema = z.object({
  deliveredOn: dateString("Delivery date"),
  receivedByName: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : v),
    z.string({ required_error: "Enter who received the goods" }).min(1, "Enter who received the goods").max(100),
  ),
  proofUrls,
});

export const cancelSchema = z.object({
  reason: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : v),
    z.string({ required_error: "Enter a reason" }).min(3, "Enter a reason").max(300),
  ),
});

export const issueInvoiceSchema = z.object({
  deliveryNoteId: z.string().min(1, "Choose a delivery note"),
  notes: optionalText(500, "Notes"),
});

export const paymentSchema = z.object({
  amount: z.preprocess(
    parseNumberInput,
    requiredNumber("Amount")
      .positive("Amount must be greater than 0")
      .refine((v) => Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-6, "Amount can have at most 3 decimals (fils)"),
  ),
  method: z.enum(PAYMENT_METHODS.map((m) => m.value), { errorMap: () => ({ message: "Choose a payment method" }) }),
  paidOn: dateString("Payment date"),
  reference: optionalText(100, "Reference"),
  notes: optionalText(500, "Notes"),
  proofUrls,
});
