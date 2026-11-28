import { z } from "zod";
import { DEPARTMENTS, ENDED_STATUSES } from "@/lib/employees";
import { blankToUndefined, dateString, optionalText } from "@/lib/validations/number-fields";

/**
 * Employee form. Validates RAW form input (blank strings), so the same schema
 * gives field errors in the browser and guards the API.
 */

const optionalDate = (label) => z.preprocess(blankToUndefined, dateString(label).optional());

const requiredText = (label, max) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : v),
    z
      .string({ required_error: `Enter the ${label}` })
      .min(1, `Enter the ${label}`)
      .max(max, `${label.charAt(0).toUpperCase()}${label.slice(1)} can be at most ${max} characters`),
  );

const optionalEnum = (values, message) => z.preprocess(blankToUndefined, z.enum(values, { errorMap: () => ({ message }) }).optional());

export const employeeSchema = z
  .object({
    fullName: requiredText("full name", 100),
    gender: optionalEnum(["MALE", "FEMALE"], "Choose male or female"),
    dateOfBirth: optionalDate("date of birth"),
    nationality: optionalText(60, "Nationality"),

    civilId: z.preprocess(
      blankToUndefined,
      z
        .string()
        .trim()
        .regex(/^\d{12}$/, "Civil ID is 12 digits")
        .optional(),
    ),
    civilIdExpiry: optionalDate("Civil ID expiry date"),
    passportNo: optionalText(30, "Passport number"),
    passportExpiry: optionalDate("passport expiry date"),
    residencyExpiry: optionalDate("residency expiry date"),

    phone: optionalText(30, "Phone"),
    personalEmail: z.preprocess(blankToUndefined, z.string().trim().email("Enter a valid email").max(120).optional()),
    address: optionalText(300, "Address"),
    emergencyContactName: optionalText(100, "Contact name"),
    emergencyContactPhone: optionalText(30, "Contact phone"),
    emergencyContactRelation: optionalText(50, "Relation"),

    jobTitle: requiredText("job title", 100),
    department: z.enum(DEPARTMENTS, { errorMap: () => ({ message: "Choose a department" }) }),
    employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT"], {
      errorMap: () => ({ message: "Choose an employment type" }),
    }),
    status: z.enum(["ACTIVE", "ON_LEAVE", "RESIGNED", "TERMINATED"], {
      errorMap: () => ({ message: "Choose a status" }),
    }),
    joinDate: dateString("joining date"),
    endDate: optionalDate("last working day"),
    endReason: optionalText(300, "Reason"),
    notes: optionalText(1000, "Notes"),
  })
  .superRefine((v, ctx) => {
    if (ENDED_STATUSES.includes(v.status) && !v.endDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "Enter the last working day" });
    }
    if (ENDED_STATUSES.includes(v.status) && v.endDate && v.joinDate && v.endDate < v.joinDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "Last working day is before the joining date" });
    }
  });

/** Admin gives an employee portal access: a brand-new login, or an existing user. */
export const portalAccessSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("create"),
    email: z.preprocess(
      (v) => (typeof v === "string" ? v.trim() : v),
      z.string({ required_error: "Enter an email" }).min(1, "Enter an email").email("Enter a valid email"),
    ),
    role: z.enum(["ADMIN", "MANAGER", "WORKER", "SALES", "FINANCE", "WAREHOUSE", "HR"], {
      errorMap: () => ({ message: "Choose a role" }),
    }),
  }),
  z.object({
    mode: z.literal("link"),
    userId: z.string({ required_error: "Choose a user" }).min(1, "Choose a user"),
  }),
]);
