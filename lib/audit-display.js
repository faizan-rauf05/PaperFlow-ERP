import { ACTIONS } from "@/lib/audit-actions";
import { getStageLabel } from "@/lib/production-constants";

export const AUDIT_ACTION_OPTIONS = [
  { value: "all", label: "All actions" },
  { value: ACTIONS.USER_LOGIN, label: "Sign in" },
  { value: ACTIONS.USER_CREATED, label: "User created" },
  { value: ACTIONS.USER_UPDATED, label: "User updated" },
  { value: ACTIONS.USER_ACTIVATED, label: "User activated" },
  { value: ACTIONS.USER_DEACTIVATED, label: "User deactivated" },
  { value: ACTIONS.USER_DELETED, label: "User deleted" },
  { value: ACTIONS.ROLE_CHANGED, label: "Role changed" },
  { value: ACTIONS.PASSWORD_RESET_REQUESTED, label: "Password reset requested" },
  { value: ACTIONS.PASSWORD_RESET_COMPLETED, label: "Password reset completed" },
  { value: ACTIONS.ROLL_CREATED, label: "Roll created" },
  { value: ACTIONS.INVENTORY_TRANSACTION, label: "Inventory transaction" },
  { value: ACTIONS.MATERIAL_CREATED, label: "Material created" },
  { value: ACTIONS.PRODUCTION_ORDER_CREATED, label: "Production order created" },
  { value: ACTIONS.STAGE_STARTED, label: "Stage started" },
  { value: ACTIONS.STAGE_SUBMITTED, label: "Stage submitted" },
  { value: ACTIONS.STAGE_UNLOCKED, label: "Stage unlocked" },
  { value: ACTIONS.MACHINE_DOWNTIME, label: "Machine downtime" },
  { value: ACTIONS.EMPLOYEE_CREATED, label: "Employee added" },
  { value: ACTIONS.EMPLOYEE_UPDATED, label: "Employee updated" },
  { value: ACTIONS.EMPLOYEE_PORTAL_GRANTED, label: "Portal access given" },
  { value: ACTIONS.EMPLOYEE_PORTAL_LINKED, label: "Portal linked" },
  { value: ACTIONS.EMPLOYEE_PORTAL_UNLINKED, label: "Portal unlinked" },
  { value: ACTIONS.EMPLOYEE_PAY_UPDATED, label: "Employee pay updated" },
  { value: ACTIONS.PAYROLL_CREATED, label: "Payroll created" },
  { value: ACTIONS.PAYROLL_APPROVED, label: "Payroll approved" },
  { value: ACTIONS.PAYROLL_REOPENED, label: "Payroll reopened" },
  { value: ACTIONS.PAYROLL_PAID, label: "Payroll payment" },
  { value: ACTIONS.PAYROLL_UNPAID, label: "Payroll payment undone" },
  { value: ACTIONS.PAYROLL_DELETED, label: "Payroll deleted" },
];

export const ACTION_META = {
  [ACTIONS.USER_LOGIN]: {
    label: "Sign in",
    className: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  },
  [ACTIONS.USER_CREATED]: {
    label: "User created",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  [ACTIONS.USER_UPDATED]: {
    label: "User updated",
    className: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  },
  [ACTIONS.USER_ACTIVATED]: {
    label: "Activated",
    className: "bg-primary/15 text-primary",
  },
  [ACTIONS.USER_DEACTIVATED]: {
    label: "Deactivated",
    className: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  [ACTIONS.USER_DELETED]: {
    label: "User deleted",
    className: "bg-destructive/15 text-destructive",
  },
  [ACTIONS.ROLE_CHANGED]: {
    label: "Role changed",
    className: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  },
  [ACTIONS.PASSWORD_RESET_REQUESTED]: {
    label: "Reset link sent",
    className: "bg-orange-500/15 text-orange-800 dark:text-orange-300",
  },
  [ACTIONS.PASSWORD_RESET_COMPLETED]: {
    label: "Password set",
    className: "bg-teal-500/15 text-teal-700 dark:text-teal-300",
  },
  [ACTIONS.ROLL_CREATED]: {
    label: "Roll created",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  [ACTIONS.INVENTORY_TRANSACTION]: {
    label: "Inventory tx",
    className: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  },
  [ACTIONS.PRODUCTION_ORDER_CREATED]: {
    label: "Order created",
    className: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  },
  [ACTIONS.STAGE_STARTED]: {
    label: "Stage started",
    className: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  },
  [ACTIONS.STAGE_SUBMITTED]: {
    label: "Stage submitted",
    className: "bg-primary/15 text-primary",
  },
  [ACTIONS.STAGE_UNLOCKED]: {
    label: "Stage unlocked",
    className: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  [ACTIONS.MACHINE_DOWNTIME]: {
    label: "Downtime logged",
    className: "bg-orange-500/15 text-orange-800 dark:text-orange-300",
  },
  [ACTIONS.EMPLOYEE_CREATED]: {
    label: "Employee added",
    className: "bg-pink-500/15 text-pink-700 dark:text-pink-300",
  },
  [ACTIONS.EMPLOYEE_UPDATED]: {
    label: "Employee updated",
    className: "bg-pink-500/15 text-pink-700 dark:text-pink-300",
  },
  [ACTIONS.EMPLOYEE_PORTAL_GRANTED]: {
    label: "Portal access given",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  [ACTIONS.EMPLOYEE_PORTAL_LINKED]: {
    label: "Portal linked",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  [ACTIONS.EMPLOYEE_PORTAL_UNLINKED]: {
    label: "Portal unlinked",
    className: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  [ACTIONS.EMPLOYEE_PAY_UPDATED]: {
    label: "Employee pay updated",
    className: "bg-pink-500/15 text-pink-700 dark:text-pink-300",
  },
  [ACTIONS.PAYROLL_CREATED]: {
    label: "Payroll created",
    className: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  },
  [ACTIONS.PAYROLL_APPROVED]: {
    label: "Payroll approved",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  [ACTIONS.PAYROLL_REOPENED]: {
    label: "Payroll reopened",
    className: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  [ACTIONS.PAYROLL_UNPAID]: {
    label: "Payroll payment undone",
    className: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  [ACTIONS.PAYROLL_PAID]: {
    label: "Payroll payment",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  [ACTIONS.PAYROLL_DELETED]: {
    label: "Payroll deleted",
    className: "bg-destructive/15 text-destructive",
  },
};

function formatFieldValue(value) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function formatChanges(oldValue, newValue) {
  if (!oldValue && !newValue) return [];

  const keys = new Set([
    ...Object.keys(oldValue || {}),
    ...Object.keys(newValue || {}),
  ]);

  const lines = [];
  for (const key of keys) {
    const before = oldValue?.[key];
    const after = newValue?.[key];
    if (JSON.stringify(before) === JSON.stringify(after)) continue;
    const label = key
      .replace(/([A-Z])/g, " $1")
      .replace(/^./, (c) => c.toUpperCase());
    lines.push({
      label,
      before: formatFieldValue(before),
      after: formatFieldValue(after),
    });
  }
  return lines;
}

/**
 * Human-readable summary for the activity feed. Optional `log.orderNo` and
 * `log.stageType`, when the caller has resolved them, name the order and
 * stage; without them the wording stays generic.
 */
export function formatAuditMessage(log) {
  const actor = log.userName || "System";
  const order = log.orderNo ? `order ${log.orderNo}` : "an order";
  const stage = log.stageType ? getStageLabel(log.stageType) : null;
  const stageOn = stage ? `${stage}${log.orderNo ? ` on ${log.orderNo}` : ""}` : "a production stage";

  switch (log.action) {
    case ACTIONS.USER_LOGIN:
      return `${actor} signed in to the system`;
    case ACTIONS.USER_CREATED: {
      const name = log.newValue?.name;
      const email = log.newValue?.email;
      const role = log.newValue?.role;
      const parts = [];
      if (name) parts.push(name);
      if (email) parts.push(`<${email}>`);
      const who = parts.length ? parts.join(" ") : "a new user";
      return `${actor} created ${who}${role ? ` as ${role}` : ""}`;
    }
    case ACTIONS.USER_UPDATED:
      return `${actor} updated user record`;
    case ACTIONS.USER_ACTIVATED:
      return `${actor} reactivated a user account`;
    case ACTIONS.USER_DEACTIVATED:
      return `${actor} deactivated a user account`;
    case ACTIONS.USER_DELETED: {
      const name = log.oldValue?.name || log.oldValue?.email;
      return `${actor} permanently deleted${name ? ` ${name}` : " a user account"}`;
    }
    case ACTIONS.ROLE_CHANGED: {
      const from = log.oldValue?.role;
      const to = log.newValue?.role;
      if (from && to) return `${actor} changed role from ${from} to ${to}`;
      return `${actor} changed a user's role`;
    }
    case ACTIONS.PASSWORD_RESET_REQUESTED:
      return `${actor} generated a password setup link`;
    case ACTIONS.PASSWORD_RESET_COMPLETED:
      return `Password was set successfully`;
    case ACTIONS.ROLL_CREATED:
      return `${actor} registered roll ${log.newValue?.rollNo || ""}`.trim();
    case ACTIONS.INVENTORY_TRANSACTION:
      return `${actor} posted ${log.newValue?.transactionType || "inventory"} transaction`;
    case ACTIONS.PRODUCTION_ORDER_CREATED:
      return `${actor} created ${order}`;
    case ACTIONS.STAGE_STARTED:
    case ACTIONS.STAGE_CLAIMED:
      return `${actor} started ${stageOn}`;
    case ACTIONS.STAGE_SUBMITTED:
      return `${actor} completed ${stageOn}`;
    case ACTIONS.STAGE_UNLOCKED:
      return `${actor} unlocked ${stageOn}`;
    case ACTIONS.MACHINE_DOWNTIME:
      return `${actor} logged machine downtime`;
    case ACTIONS.QUOTE_GENERATED:
      return `${actor} approved ${order}`;
    case "ORDER_REJECTED":
      return `${actor} rejected ${order}`;
    case ACTIONS.QUOTE_SENT:
      return `${actor} sent the quote for ${order}`;
    case ACTIONS.CUSTOMER_APPROVAL_RECORDED:
      return log.newValue?.approved === false
        ? `${actor} recorded that the customer declined ${order}`
        : `${actor} recorded customer confirmation for ${order}`;
    case ACTIONS.ORDER_SENT_TO_PRODUCTION:
      return `${actor} sent ${order} to production`;
    case ACTIONS.ORDER_MATERIAL_PICKED:
      return `${actor} picked materials for ${order}`;
    case ACTIONS.ORDER_CANCELLED:
      return `${actor} cancelled ${order}`;
    case ACTIONS.ORDER_ARCHIVED:
      return `${actor} archived ${order}`;
    case ACTIONS.ORDER_UNARCHIVED:
      return `${actor} restored ${order} from the archive`;
    case ACTIONS.CLICHE_CREATED:
      return `${actor} added a cliché`;
    case ACTIONS.MATERIAL_CREATED:
      return `${actor} added material ${log.newValue?.name || ""}`.trim();
    case ACTIONS.MATERIAL_UPDATED:
      return `${actor} updated a material`;
    case ACTIONS.MATERIAL_DELETED:
      return `${actor} deleted a material`;
    case ACTIONS.STOCK_RECEIVED:
      return `${actor} received stock`;
    case ACTIONS.STOCK_RECEIPT_UPDATED:
      return `${actor} corrected a stock delivery`;
    case ACTIONS.STOCK_RECEIPT_DELETED:
      return `${actor} deleted a stock delivery`;
    case ACTIONS.STOCK_ADJUSTED:
      return `${actor} adjusted stock`;
    case ACTIONS.STOCK_TRANSFERRED:
      return `${actor} moved stock between locations`;
    case ACTIONS.DELIVERY_NOTE_CREATED:
      return `${actor} created delivery note ${log.newValue?.deliveryNo || ""} for ${order}`.replace("  ", " ");
    case ACTIONS.DELIVERY_NOTE_DELIVERED:
      return `${actor} marked ${log.newValue?.deliveryNo || "a delivery note"} delivered`;
    case ACTIONS.DELIVERY_NOTE_CANCELLED:
      return `${actor} cancelled delivery note ${log.newValue?.deliveryNo || ""}`.trim();
    case ACTIONS.INVOICE_ISSUED:
      return `${actor} issued invoice ${log.newValue?.invoiceNo || ""} for ${order}`.replace("  ", " ");
    case ACTIONS.INVOICE_VOIDED:
      return `${actor} voided invoice ${log.newValue?.invoiceNo || ""}`.trim();
    case ACTIONS.INVOICE_ADJUSTED:
      return `${actor} adjusted invoice ${log.newValue?.invoiceNo || ""} to the delivered quantities`.replace("  ", " ");
    case ACTIONS.PAYMENT_RECORDED:
      return `${actor} recorded a payment on ${log.newValue?.invoiceNo || "an invoice"}`;
    case ACTIONS.PAYMENT_DELETED:
      return `${actor} deleted a payment on ${log.newValue?.invoiceNo || "an invoice"}`;
    case ACTIONS.SUPPLIER_BILL_CREATED:
      return `${actor} entered supplier bill ${log.newValue?.billNo || ""} from ${log.newValue?.supplier || "a supplier"}`.replace(/\s+/g, " ");
    case ACTIONS.SUPPLIER_BILL_UPDATED:
      return `${actor} updated supplier bill ${log.newValue?.billNo || ""}`.trim();
    case ACTIONS.SUPPLIER_BILL_DELETED:
      return `${actor} deleted supplier bill ${log.oldValue?.billNo || ""}`.trim();
    case ACTIONS.SUPPLIER_PAYMENT_RECORDED:
      return `${actor} paid supplier bill ${log.newValue?.billNo || ""}`.trim();
    case ACTIONS.SUPPLIER_PAYMENT_DELETED:
      return `${actor} deleted a payment on supplier bill ${log.newValue?.billNo || ""}`.trim();
    case ACTIONS.EMPLOYEE_CREATED:
      return `${actor} added employee ${log.newValue?.employeeNo || ""} ${log.newValue?.fullName || ""}`.replace(/\s+/g, " ").trim();
    case ACTIONS.EMPLOYEE_UPDATED:
      return `${actor} updated employee ${log.newValue?.employeeNo || log.oldValue?.employeeNo || "record"}`;
    case ACTIONS.EMPLOYEE_PORTAL_GRANTED:
      return `${actor} gave portal access to employee ${log.newValue?.employeeNo || ""}`.trim();
    case ACTIONS.EMPLOYEE_PORTAL_LINKED:
      return `${actor} linked a portal account to employee ${log.newValue?.employeeNo || ""}`.trim();
    case ACTIONS.EMPLOYEE_PORTAL_UNLINKED:
      return `${actor} removed the portal account link from employee ${log.oldValue?.employeeNo || ""}`.trim();
    case ACTIONS.EMPLOYEE_PAY_UPDATED:
      return `${actor} changed the pay details of employee ${log.newValue?.employeeNo || ""}`.trim();
    case ACTIONS.PAYROLL_CREATED:
      return `${actor} created the ${log.newValue?.month || ""} payroll`.replace(/\s+/g, " ");
    case ACTIONS.PAYROLL_APPROVED:
      return `${actor} approved the ${log.newValue?.month || ""} payroll`.replace(/\s+/g, " ");
    case ACTIONS.PAYROLL_REOPENED:
      return `${actor} reopened the ${log.newValue?.month || ""} payroll`.replace(/\s+/g, " ");
    case ACTIONS.PAYROLL_PAID:
      return log.newValue?.employeeNo
        ? `${actor} marked ${log.newValue.employeeNo} paid in the ${log.newValue.month} payroll`
        : `${actor} marked ${log.newValue?.employees ?? ""} employees paid in the ${log.newValue?.month || ""} payroll`.replace(/\s+/g, " ");
    case ACTIONS.PAYROLL_UNPAID:
      return `${actor} undid the payment of ${log.newValue?.employeeNo || "an employee"} in the ${log.newValue?.month || ""} payroll`.replace(/\s+/g, " ");
    case ACTIONS.PAYROLL_DELETED:
      return `${actor} deleted the ${log.oldValue?.month || ""} payroll`.replace(/\s+/g, " ");
    default:
      return `${actor} performed ${log.action.replace(/_/g, " ").toLowerCase()} on ${log.model}`;
  }
}

export function getActionMeta(action) {
  return (
    ACTION_META[action] || {
      label: action.replace(/_/g, " "),
      className: "bg-muted text-muted-foreground",
    }
  );
}

export function getAuditChanges(log) {
  return formatChanges(log.oldValue, log.newValue);
}

export function getModelLabel(model) {
  const labels = {
    User: "User account",
    Material: "Material",
    PaperRoll: "Paper roll",
    InventoryTransaction: "Inventory",
    Machine: "Machine",
    ProductionOrder: "Production order",
    ProductionStage: "Production stage",
    Employee: "Employee",
  };
  return labels[model] || model;
}
