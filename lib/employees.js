/**
 * Employee records — client-safe constants and helpers (no server imports).
 * HR and Admin manage employees; only Admin manages portal access.
 */

export const EMPLOYEE_ROLES = ["HR", "ADMIN"];

export const DEPARTMENTS = [
  "Production",
  "Warehouse",
  "Sales",
  "Finance",
  "HR",
  "Quality Control",
  "Maintenance",
  "Management",
  "Other",
];

export const EMPLOYMENT_TYPES = [
  { value: "FULL_TIME", label: "Full-time" },
  { value: "PART_TIME", label: "Part-time" },
  { value: "CONTRACT", label: "Contract" },
];

export const GENDERS = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
];

export const EMPLOYEE_STATUS_META = {
  ACTIVE: { label: "Active", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  ON_LEAVE: { label: "On leave", className: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  RESIGNED: { label: "Resigned", className: "bg-slate-500/15 text-slate-700 dark:text-slate-300" },
  TERMINATED: { label: "Terminated", className: "bg-destructive/15 text-destructive" },
};

/** Statuses meaning the person no longer works here. */
export const ENDED_STATUSES = ["RESIGNED", "TERMINATED"];

export const isEnded = (status) => ENDED_STATUSES.includes(status);

export const employmentTypeLabel = (value) => EMPLOYMENT_TYPES.find((t) => t.value === value)?.label ?? value;

/** Documents that expire, with the employee field holding each date. */
export const EXPIRING_DOCUMENTS = [
  { field: "civilIdExpiry", label: "Civil ID" },
  { field: "passportExpiry", label: "Passport" },
  { field: "residencyExpiry", label: "Residency permit" },
];

/** Documents expiring within this many days are flagged "expiring soon". */
export const EXPIRY_WARNING_DAYS = 60;

/** "YYYY-MM-DD" from an ISO timestamp or date string (dates are stored as plain days). */
export const toDateInput = (value) => (value ? String(value).slice(0, 10) : "");

/** Whole days from `todayStr` to `dateStr` (both "YYYY-MM-DD"); negative = past. */
export function daysUntil(dateStr, todayStr) {
  const parse = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((parse(dateStr) - parse(todayStr)) / 86_400_000);
}

/** "expired" | "soon" | "ok" | null (no date) for a document expiry date. */
export function expiryState(value, todayStr) {
  const date = toDateInput(value);
  if (!date) return null;
  const days = daysUntil(date, todayStr);
  if (days < 0) return "expired";
  if (days <= EXPIRY_WARNING_DAYS) return "soon";
  return "ok";
}

/** Portal access shown next to an employee: none, switched on, or switched off. */
export function portalAccessState(user) {
  if (!user) return "NONE";
  return user.isActive ? "ACTIVE" : "INACTIVE";
}

export const PORTAL_STATE_META = {
  NONE: { label: "No portal access", className: "bg-muted text-muted-foreground" },
  ACTIVE: { label: "Portal active", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  INACTIVE: { label: "Portal switched off", className: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
};
