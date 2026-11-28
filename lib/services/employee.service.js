import crypto from "crypto";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { ACTIONS, writeAuditLog } from "@/lib/auditLog";
import { notifyRoles } from "@/lib/services/notification.service";
import { sendPasswordSetupEmail } from "@/lib/email";
import { createPasswordResetToken, getSetupPasswordLink } from "@/lib/tokens";
import { businessDateString, getBusinessPeriods } from "@/lib/business-time";
import { EXPIRING_DOCUMENTS, EXPIRY_WARNING_DAYS, daysUntil, isEnded } from "@/lib/employees";

export class EmployeeError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const portalUserSelect = { id: true, email: true, role: true, isActive: true };

const toDate = (value) => (value ? new Date(`${value}T00:00:00.000Z`) : null);
const dayString = (date) => (date ? date.toISOString().slice(0, 10) : null);

/** Form input (raw strings, blank = undefined) → the columns on Employee. */
function toColumns(input) {
  return {
    fullName: input.fullName,
    gender: input.gender ?? null,
    dateOfBirth: toDate(input.dateOfBirth),
    nationality: input.nationality ?? null,
    civilId: input.civilId ?? null,
    civilIdExpiry: toDate(input.civilIdExpiry),
    passportNo: input.passportNo ?? null,
    passportExpiry: toDate(input.passportExpiry),
    residencyExpiry: toDate(input.residencyExpiry),
    phone: input.phone ?? null,
    personalEmail: input.personalEmail ?? null,
    address: input.address ?? null,
    emergencyContactName: input.emergencyContactName ?? null,
    emergencyContactPhone: input.emergencyContactPhone ?? null,
    emergencyContactRelation: input.emergencyContactRelation ?? null,
    jobTitle: input.jobTitle,
    department: input.department,
    employmentType: input.employmentType,
    status: input.status,
    joinDate: toDate(input.joinDate),
    // Only someone who has left has a last day and a reason.
    endDate: isEnded(input.status) ? toDate(input.endDate) : null,
    endReason: isEnded(input.status) ? (input.endReason ?? null) : null,
    notes: input.notes ?? null,
  };
}

/**
 * Fields whose values may be written into the audit log. Personal details
 * (Civil ID, passport, phone, address, …) are logged by name only, so the log
 * doesn't become a second copy of private data.
 */
const AUDIT_VALUE_FIELDS = ["status", "department", "jobTitle", "employmentType", "joinDate", "endDate"];

const sameValue = (a, b) => {
  const norm = (v) => (v instanceof Date ? dayString(v) : (v ?? null));
  return norm(a) === norm(b);
};

function describeChanges(before, after) {
  const changedFields = Object.keys(after).filter((key) => !sameValue(before[key], after[key]));
  const pick = (source) =>
    Object.fromEntries(
      AUDIT_VALUE_FIELDS.filter((f) => changedFields.includes(f)).map((f) => [
        f,
        source[f] instanceof Date ? dayString(source[f]) : source[f],
      ]),
    );
  return { changedFields, oldValue: pick(before), newValue: pick(after) };
}

function uniqueTarget(error) {
  const target = error.meta?.target ?? error.meta?.driverAdapterError?.cause?.constraint?.fields;
  return Array.isArray(target) ? target.join(" ") : String(target || "");
}

async function nextEmployeeNo() {
  const latest = await prisma.employee.findFirst({
    where: { employeeNo: { startsWith: "EMP-" } },
    orderBy: { employeeNo: "desc" },
    select: { employeeNo: true },
  });
  const seq = latest ? parseInt(latest.employeeNo.slice(4), 10) || 0 : 0;
  return `EMP-${String(seq + 1).padStart(4, "0")}`;
}

async function assertCivilIdFree(civilId, exceptId) {
  if (!civilId) return;
  const existing = await prisma.employee.findUnique({ where: { civilId }, select: { id: true, fullName: true } });
  if (existing && existing.id !== exceptId) {
    throw new EmployeeError(`Civil ID already belongs to ${existing.fullName}`, 409);
  }
}

/** employees for the list screen; `view` = ACTIVE | ON_LEAVE | FORMER | ALL. */
export async function listEmployees({ view = "ACTIVE", department, search } = {}) {
  const where = {};
  if (view === "ACTIVE" || view === "ON_LEAVE") where.status = view;
  else if (view === "FORMER") where.status = { in: ["RESIGNED", "TERMINATED"] };
  if (department) where.department = department;
  if (search) {
    where.OR = [
      { fullName: { contains: search, mode: "insensitive" } },
      { employeeNo: { contains: search, mode: "insensitive" } },
      { jobTitle: { contains: search, mode: "insensitive" } },
      { phone: { contains: search } },
      { civilId: { contains: search } },
    ];
  }
  return prisma.employee.findMany({
    where,
    select: {
      id: true,
      employeeNo: true,
      fullName: true,
      jobTitle: true,
      department: true,
      phone: true,
      joinDate: true,
      status: true,
      employmentType: true,
      user: { select: portalUserSelect },
    },
    orderBy: [{ fullName: "asc" }],
  });
}

export async function getEmployee(id) {
  const employee = await prisma.employee.findUnique({
    where: { id },
    include: { user: { select: portalUserSelect } },
  });
  if (!employee) throw new EmployeeError("Employee not found", 404);
  return employee;
}

export async function createEmployee(input, actorId) {
  await assertCivilIdFree(input.civilId);
  const data = toColumns(input);

  let employee;
  for (let attempt = 1; ; attempt++) {
    try {
      employee = await prisma.employee.create({ data: { ...data, employeeNo: await nextEmployeeNo() } });
      break;
    } catch (error) {
      if (error?.code !== "P2002") throw error;
      const target = uniqueTarget(error);
      if (target.includes("civilId")) throw new EmployeeError("That Civil ID is already used by another employee", 409);
      // Two people were numbered at the same moment: take the next number.
      if (attempt >= 3) throw error;
    }
  }

  await writeAuditLog({
    userId: actorId,
    action: ACTIONS.EMPLOYEE_CREATED,
    model: "Employee",
    recordId: employee.id,
    newValue: { employeeNo: employee.employeeNo, fullName: employee.fullName, department: employee.department },
  });
  return employee;
}

export async function updateEmployee(id, input, actorId) {
  const existing = await getEmployee(id);
  await assertCivilIdFree(input.civilId, id);
  const data = toColumns(input);

  let updated;
  try {
    updated = await prisma.employee.update({
      where: { id },
      data,
      include: { user: { select: portalUserSelect } },
    });
  } catch (error) {
    if (error?.code === "P2002" && uniqueTarget(error).includes("civilId")) {
      throw new EmployeeError("That Civil ID is already used by another employee", 409);
    }
    throw error;
  }

  const { changedFields, oldValue, newValue } = describeChanges(existing, data);
  if (changedFields.length) {
    await writeAuditLog({
      userId: actorId,
      action: ACTIONS.EMPLOYEE_UPDATED,
      model: "Employee",
      recordId: id,
      oldValue: { employeeNo: existing.employeeNo, ...oldValue },
      newValue: { employeeNo: existing.employeeNo, ...newValue, changedFields },
    });
  }

  // HR can't switch portal access off — flag it to Admin, who can.
  if (!isEnded(existing.status) && isEnded(updated.status) && updated.user?.isActive) {
    await notifyRoles(["ADMIN"], {
      type: "GENERIC",
      title: "Employee left — portal access still on",
      message: `${updated.fullName} (${updated.employeeNo}) is now ${updated.status.toLowerCase()} but can still sign in. Switch their access off if needed.`,
      link: `/dashboard/admin/employees/${updated.id}`,
      entityType: "Employee",
      entityId: updated.id,
    });
  }

  return updated;
}

/**
 * Salary details (KWD per month). Blank basic salary takes the employee off
 * payroll. Past payroll months keep the pay they were made with; a draft
 * payroll picks up a change when its line is re-synced.
 */
export async function updateEmployeePay(id, input, actorId) {
  const existing = await getEmployee(id);
  const data = {
    basicSalary: input.basicSalary ?? null,
    allowance: input.allowance ?? 0,
    paymentMethod: input.paymentMethod,
  };
  const updated = await prisma.employee.update({ where: { id }, data });

  const before = { basicSalary: existing.basicSalary === null ? null : Number(existing.basicSalary), allowance: Number(existing.allowance), paymentMethod: existing.paymentMethod };
  const after = { basicSalary: data.basicSalary, allowance: Number(data.allowance), paymentMethod: data.paymentMethod };
  const changed = Object.keys(after).filter((k) => before[k] !== after[k]);
  if (changed.length) {
    await writeAuditLog({
      userId: actorId,
      action: ACTIONS.EMPLOYEE_PAY_UPDATED,
      model: "Employee",
      recordId: id,
      oldValue: { employeeNo: existing.employeeNo, ...Object.fromEntries(changed.map((k) => [k, before[k]])) },
      newValue: { employeeNo: existing.employeeNo, ...Object.fromEntries(changed.map((k) => [k, after[k]])), changedFields: changed },
    });
  }
  return updated;
}

// ── Portal access (Admin only) ───────────────────────────────────────────────

const generateTempPassword = () => crypto.randomBytes(10).toString("base64url").slice(0, 20);

/** Users with no employee record yet — candidates to link. */
export async function listLinkableUsers() {
  return prisma.user.findMany({
    where: { employee: null },
    select: { id: true, name: true, email: true, role: true, isActive: true },
    orderBy: { name: "asc" },
  });
}

/**
 * Gives an employee a portal account: creates a new user (and emails them a
 * set-password link), or links an existing user.
 */
export async function grantPortalAccess(employeeId, input, actorId) {
  const employee = await getEmployee(employeeId);
  if (employee.userId) throw new EmployeeError("This employee already has a portal account", 409);
  if (isEnded(employee.status)) {
    throw new EmployeeError("This employee has left — portal access can't be given", 400);
  }

  if (input.mode === "link") {
    const user = await prisma.user.findUnique({ where: { id: input.userId }, include: { employee: true } });
    if (!user) throw new EmployeeError("User not found", 404);
    if (user.employee) throw new EmployeeError(`That user already belongs to ${user.employee.fullName}`, 409);

    await prisma.employee.update({ where: { id: employeeId }, data: { userId: user.id } });
    await writeAuditLog({
      userId: actorId,
      action: ACTIONS.EMPLOYEE_PORTAL_LINKED,
      model: "Employee",
      recordId: employeeId,
      newValue: { employeeNo: employee.employeeNo, userEmail: user.email, role: user.role },
    });
    return { linked: true };
  }

  const email = input.email.trim().toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) {
    throw new EmployeeError("That email already has an account — link the existing user instead", 409);
  }

  const passwordHash = await bcrypt.hash(generateTempPassword(), 12);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: { name: employee.fullName, email, role: input.role, passwordHash },
    });
    await tx.employee.update({ where: { id: employeeId }, data: { userId: created.id } });
    return created;
  });

  const tokenRecord = await createPasswordResetToken(user.id);
  const inviteLink = getSetupPasswordLink(tokenRecord.token);
  const mail = await sendPasswordSetupEmail({ to: user.email, link: inviteLink, userName: user.name, type: "invite" });

  await writeAuditLog({
    userId: actorId,
    action: ACTIONS.USER_CREATED,
    model: "User",
    recordId: user.id,
    newValue: { name: user.name, email, role: input.role },
  });
  await writeAuditLog({
    userId: actorId,
    action: ACTIONS.EMPLOYEE_PORTAL_GRANTED,
    model: "Employee",
    recordId: employeeId,
    newValue: { employeeNo: employee.employeeNo, userEmail: email, role: input.role },
  });

  return { linked: false, inviteLink, emailSent: Boolean(mail?.sent) };
}

/** Detaches the portal account from the employee. The account itself is untouched. */
export async function unlinkPortal(employeeId, actorId) {
  const employee = await getEmployee(employeeId);
  if (!employee.userId) throw new EmployeeError("This employee has no portal account", 400);

  await prisma.employee.update({ where: { id: employeeId }, data: { userId: null } });
  await writeAuditLog({
    userId: actorId,
    action: ACTIONS.EMPLOYEE_PORTAL_UNLINKED,
    model: "Employee",
    recordId: employeeId,
    oldValue: { employeeNo: employee.employeeNo, userEmail: employee.user?.email },
  });
}

// ── HR dashboard ─────────────────────────────────────────────────────────────

/** Headcount, joiners and document expiries — loaded once per page view. */
export async function getHrDashboard(now = new Date()) {
  const todayStr = businessDateString(now);
  const { monthStart } = getBusinessPeriods(now);
  const horizon = toDate(businessDateString(new Date(now.getTime() + EXPIRY_WARNING_DAYS * 86_400_000)));
  const working = { in: ["ACTIVE", "ON_LEAVE"] };

  const [byStatus, byDepartment, joinedThisMonth, withDocs, withoutPortal] = await Promise.all([
    prisma.employee.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.employee.groupBy({ by: ["department"], where: { status: working }, _count: { _all: true } }),
    prisma.employee.count({ where: { joinDate: { gte: toDate(businessDateString(monthStart)) } } }),
    prisma.employee.findMany({
      where: {
        status: working,
        OR: EXPIRING_DOCUMENTS.map((d) => ({ [d.field]: { lte: horizon } })),
      },
      select: { id: true, employeeNo: true, fullName: true, civilIdExpiry: true, passportExpiry: true, residencyExpiry: true },
    }),
    prisma.employee.count({ where: { status: working, userId: null } }),
  ]);

  const counts = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));

  const expiries = [];
  for (const e of withDocs) {
    for (const doc of EXPIRING_DOCUMENTS) {
      const date = dayString(e[doc.field]);
      if (!date || daysUntil(date, todayStr) > EXPIRY_WARNING_DAYS) continue;
      expiries.push({
        employeeId: e.id,
        employeeNo: e.employeeNo,
        fullName: e.fullName,
        document: doc.label,
        date,
        daysLeft: daysUntil(date, todayStr),
      });
    }
  }
  expiries.sort((a, b) => a.daysLeft - b.daysLeft);

  return {
    active: counts.ACTIVE ?? 0,
    onLeave: counts.ON_LEAVE ?? 0,
    former: (counts.RESIGNED ?? 0) + (counts.TERMINATED ?? 0),
    joinedThisMonth,
    withoutPortal,
    departments: byDepartment
      .map((d) => ({ department: d.department, count: d._count._all }))
      .sort((a, b) => b.count - a.count),
    expiries,
    todayStr,
  };
}
