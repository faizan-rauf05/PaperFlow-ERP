import { z } from "zod";
import { blankToUndefined, dateString, optionalMoney, parseNumberInput, requiredNumber } from "@/lib/validations/number-fields";

/** Payroll forms — validate RAW form input, same schema in the browser and the API. */

export const createRunSchema = z.object({
  month: z
    .string({ required_error: "Choose the month" })
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose the month"),
});

export const addLineSchema = z.object({
  employeeId: z.string({ required_error: "Choose an employee" }).min(1, "Choose an employee"),
});

export const lineSchema = z.object({
  paymentMethod: z.enum(["CASH", "BANK_TRANSFER"], { errorMap: () => ({ message: "Choose how they are paid" }) }),
});

const positiveMoney = (label) =>
  z.preprocess(parseNumberInput, requiredNumber(label).positive(`${label} must be greater than 0`));

export const overtimeSchema = z
  .object({
    date: dateString("overtime date"),
    type: z.enum(["FIXED", "HOURLY", "DOUBLE_HOURLY"], { errorMap: () => ({ message: "Choose the overtime type" }) }),
    fixedAmount: z.preprocess(blankToUndefined, z.any().optional()),
    hours: z.preprocess(blankToUndefined, z.any().optional()),
    note: z.preprocess(blankToUndefined, z.string().trim().max(200, "Note can be at most 200 characters").optional()),
  })
  .superRefine((v, ctx) => {
    if (v.type === "FIXED") {
      const r = positiveMoney("Amount").safeParse(v.fixedAmount);
      if (!r.success) ctx.addIssue({ code: "custom", path: ["fixedAmount"], message: r.error.issues[0].message });
    } else {
      const r = positiveMoney("Hours").safeParse(v.hours);
      if (!r.success) ctx.addIssue({ code: "custom", path: ["hours"], message: r.error.issues[0].message });
      else if (r.data > 24) ctx.addIssue({ code: "custom", path: ["hours"], message: "Hours can't be more than 24" });
    }
  })
  .transform((v) => ({
    date: v.date,
    type: v.type,
    fixedAmount: v.type === "FIXED" ? Number(v.fixedAmount) : undefined,
    hours: v.type === "FIXED" ? undefined : Number(v.hours),
    note: v.note,
  }));

export const adjustmentSchema = z.object({
  kind: z.enum(["BONUS", "DEDUCTION"], { errorMap: () => ({ message: "Choose bonus or deduction" }) }),
  amount: positiveMoney("Amount"),
  note: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : v),
    z.string({ required_error: "Enter a note" }).min(1, "Enter a note").max(200, "Note can be at most 200 characters"),
  ),
});

/** Salary details on the employee record. Blank basic salary = not on payroll. */
export const employeePaySchema = z.object({
  basicSalary: optionalMoney("Basic salary"),
  allowance: optionalMoney("Allowance"),
  paymentMethod: z.enum(["CASH", "BANK_TRANSFER"], { errorMap: () => ({ message: "Choose how they are paid" }) }),
});

const METHODS = ["CASH", "BANK_TRANSFER"];

/** One employee has been paid: when, and how. */
export const markPaidSchema = z.object({
  date: dateString("payment date"),
  paymentMethod: z.enum(METHODS, { errorMap: () => ({ message: "Choose how they were paid" }) }),
});

/** Several at once: everyone unpaid, or only those paid by `method`. */
export const markManyPaidSchema = z.object({
  date: dateString("payment date"),
  method: z.preprocess(blankToUndefined, z.enum(METHODS).optional()),
});
