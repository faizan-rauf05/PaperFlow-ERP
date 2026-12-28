import { toneClass } from "@/lib/status-tones";
/**
 * Payroll — client-safe constants and pay arithmetic (no server imports).
 * All money is KWD with 3 decimals (fils); sums are done in whole fils so
 * totals never drift.
 */

export const PAYROLL_ROLES = ["HR", "ADMIN"];
/** Only Admin approves a payroll run (or reopens an approved one). */
export const PAYROLL_APPROVE_ROLES = ["ADMIN"];

/** Pay basis — change these here. A run copies them when it is created. */
export const DAYS_PER_MONTH = 30;
export const STANDARD_HOURS_PER_DAY = 9;

/** The overtime form starts on "Fixed" with this amount (KWD); it can be changed per entry. */
export const DEFAULT_FIXED_OVERTIME = 10;

export const PAY_METHODS = [
  { value: "CASH", label: "Cash" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
];
export const payMethodLabel = (value) => PAY_METHODS.find((m) => m.value === value)?.label ?? value;

export const OVERTIME_TYPES = [
  { value: "FIXED", label: "Fixed amount", short: "Fixed" },
  { value: "HOURLY", label: "Hourly rate", short: "Hourly" },
  { value: "DOUBLE_HOURLY", label: "Double hourly rate (2×)", short: "Double (2×)" },
];
export const overtimeTypeLabel = (value) => OVERTIME_TYPES.find((t) => t.value === value)?.short ?? value;

export const PAYROLL_STATUS_META = {
  DRAFT: { label: "Draft", className: toneClass("neutral") },
  APPROVED: { label: "Approved", className: toneClass("ready") },
  PAID: { label: "Paid", className: toneClass("success") },
};

/** Badge for a run: an approved run that is partly paid reads "Partly paid". */
export function runStatusMeta(status, paidCount = 0) {
  if (status === "APPROVED" && paidCount > 0) {
    return { label: "Partly paid", className: toneClass("progress") };
  }
  return PAYROLL_STATUS_META[status];
}

export const toFils = (amount) => Math.round(Number(amount || 0) * 1000);
export const fromFils = (fils) => fils / 1000;

/** Hourly rate in KWD: monthly salary ÷ days in month ÷ standard hours per day. */
export function hourlyRate(basicSalary, daysPerMonth, standardHours) {
  return Number(basicSalary || 0) / daysPerMonth / Number(standardHours);
}

/**
 * Amount (KWD, to the fils) for one overtime entry.
 * FIXED = the amount typed; HOURLY = hours × rate; DOUBLE_HOURLY = hours × 2 × rate.
 */
export function overtimeAmount({ type, hours, fixedAmount, basicSalary, daysPerMonth, standardHours }) {
  if (type === "FIXED") return fromFils(toFils(fixedAmount));
  const rate = hourlyRate(basicSalary, daysPerMonth, standardHours);
  const factor = type === "DOUBLE_HOURLY" ? 2 : 1;
  return fromFils(Math.round(Number(hours || 0) * factor * rate * 1000));
}

/** Net pay = basic + allowance + overtime + bonus − deductions (KWD). */
export function netPay({ basicSalary, allowance, overtimeTotal, bonusTotal, deductionTotal }) {
  return fromFils(
    toFils(basicSalary) + toFils(allowance) + toFils(overtimeTotal) + toFils(bonusTotal) - toFils(deductionTotal),
  );
}

/**
 * How a line's net pay is handed over (KWD). Overtime and bonuses are always
 * paid in cash; basic + allowance − deductions follows the line's "Paid by".
 * A deduction larger than the salary comes off the cash part, so the two
 * amounts always add up to the net pay.
 */
export function paySplit({ basicSalary, allowance, overtimeTotal, bonusTotal, deductionTotal, paymentMethod }) {
  let salary = toFils(basicSalary) + toFils(allowance) - toFils(deductionTotal);
  let cash = toFils(overtimeTotal) + toFils(bonusTotal);
  if (salary < 0) {
    cash += salary;
    salary = 0;
  }
  const bank = paymentMethod === "BANK_TRANSFER" ? salary : 0;
  return { bank: fromFils(bank), cash: fromFils(cash + salary - bank) };
}

/** "2026-11" → "November 2026". */
export function monthLabel(month) {
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(Date.UTC(y, m - 1, 1)));
}

/** First and last day ("YYYY-MM-DD") of a "YYYY-MM" month. */
export function monthBounds(month) {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { first: `${month}-01`, last: `${month}-${String(last).padStart(2, "0")}` };
}
