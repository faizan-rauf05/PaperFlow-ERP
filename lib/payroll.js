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
  DRAFT: { label: "Draft", className: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  APPROVED: { label: "Approved", className: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  PAID: { label: "Paid", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
};

/** Badge for a run: an approved run that is partly paid reads "Partly paid". */
export function runStatusMeta(status, paidCount = 0) {
  if (status === "APPROVED" && paidCount > 0) {
    return { label: "Partly paid", className: "bg-violet-500/15 text-violet-700 dark:text-violet-300" };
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
