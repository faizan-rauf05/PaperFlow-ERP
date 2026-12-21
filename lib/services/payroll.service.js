import { prisma } from "@/lib/prisma";
import { ACTIONS, writeAuditLog } from "@/lib/auditLog";
import { businessDateString } from "@/lib/business-time";
import {
  DAYS_PER_MONTH,
  STANDARD_HOURS_PER_DAY,
  fromFils,
  monthBounds,
  netPay as computeNet,
  overtimeAmount,
  paySplit,
  toFils,
} from "@/lib/payroll";

export class PayrollError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// Neon round trips can be slow: give transactions the same headroom as invoicing and delivery.
const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 };
const inTransaction = (work) => prisma.$transaction(work, TX_OPTIONS);

const toDate = (value) => new Date(`${value}T00:00:00.000Z`);
const num = (decimal) => Number(decimal ?? 0);

const lineInclude = {
  overtime: { orderBy: [{ date: "asc" }, { id: "asc" }] },
  adjustments: { orderBy: { id: "asc" } },
};

// ── Runs ─────────────────────────────────────────────────────────────────────

/** All payroll runs, newest month first, with headcount and total net pay. */
export async function listRuns() {
  const [runs, totals, paid] = await Promise.all([
    prisma.payrollRun.findMany({ orderBy: { month: "desc" } }),
    prisma.payrollLine.groupBy({ by: ["runId"], _count: { _all: true }, _sum: { netPay: true } }),
    prisma.payrollLine.groupBy({ by: ["runId"], where: { paidAt: { not: null } }, _count: { _all: true } }),
  ]);
  const byRun = new Map(totals.map((t) => [t.runId, t]));
  const paidByRun = new Map(paid.map((t) => [t.runId, t._count._all]));
  return runs.map((run) => ({
    ...run,
    employees: byRun.get(run.id)?._count._all ?? 0,
    paidCount: paidByRun.get(run.id) ?? 0,
    totalNet: num(byRun.get(run.id)?._sum.netPay),
  }));
}

/** A run with every line (and each line's overtime and adjustments) plus totals. */
export async function getRun(id) {
  const run = await prisma.payrollRun.findUnique({
    where: { id },
    include: { lines: { orderBy: { employeeNo: "asc" }, include: lineInclude } },
  });
  if (!run) throw new PayrollError("Payroll run not found", 404);

  const sum = (key, lines = run.lines) => fromFils(lines.reduce((acc, l) => acc + toFils(l[key]), 0));
  const paidLines = run.lines.filter((l) => l.paidAt);
  const splits = run.lines.map((l) => paySplit(l));
  return {
    ...run,
    lines: run.lines.map((l, i) => ({ ...l, ...splits[i] })),
    totals: {
      bank: fromFils(splits.reduce((acc, s) => acc + toFils(s.bank), 0)),
      cash: fromFils(splits.reduce((acc, s) => acc + toFils(s.cash), 0)),
      employees: run.lines.length,
      basic: sum("basicSalary"),
      allowance: sum("allowance"),
      overtime: sum("overtimeTotal"),
      bonus: sum("bonusTotal"),
      deductions: sum("deductionTotal"),
      net: sum("netPay"),
      paidCount: paidLines.length,
      paidNet: sum("netPay", paidLines),
    },
  };
}

/** A run for one month, with a line for each working employee who has a salary set. */
export async function createRun({ month }, actorId) {
  if (await prisma.payrollRun.findUnique({ where: { month }, select: { id: true } })) {
    throw new PayrollError("A payroll for that month already exists", 409);
  }

  const { last } = monthBounds(month);
  const employees = await prisma.employee.findMany({
    where: { status: { in: ["ACTIVE", "ON_LEAVE"] }, joinDate: { lte: toDate(last) } },
    orderBy: { employeeNo: "asc" },
  });
  const paid = employees.filter((e) => e.basicSalary !== null);
  const withoutSalary = employees.filter((e) => e.basicSalary === null).map((e) => `${e.employeeNo} ${e.fullName}`);

  let run;
  try {
    run = await inTransaction(async (tx) => {
      const created = await tx.payrollRun.create({
        data: {
          month,
          daysPerMonth: DAYS_PER_MONTH,
          standardHours: STANDARD_HOURS_PER_DAY,
          createdById: actorId,
        },
      });
      if (paid.length) {
        await tx.payrollLine.createMany({ data: paid.map((e) => lineFromEmployee(created.id, e)) });
      }
      return created;
    });
  } catch (error) {
    if (error?.code === "P2002") throw new PayrollError("A payroll for that month already exists", 409);
    throw error;
  }

  await writeAuditLog({
    userId: actorId,
    action: ACTIONS.PAYROLL_CREATED,
    model: "PayrollRun",
    recordId: run.id,
    newValue: { month, employees: paid.length },
  });
  return { run: await getRun(run.id), withoutSalary };
}

function lineFromEmployee(runId, employee) {
  return {
    runId,
    employeeId: employee.id,
    employeeNo: employee.employeeNo,
    employeeName: employee.fullName,
    jobTitle: employee.jobTitle,
    basicSalary: employee.basicSalary,
    allowance: employee.allowance,
    paymentMethod: employee.paymentMethod,
    netPay: computeNet({ basicSalary: employee.basicSalary, allowance: employee.allowance }),
  };
}

export async function deleteRun(id, actorId) {
  const run = await prisma.payrollRun.findUnique({ where: { id } });
  if (!run) throw new PayrollError("Payroll run not found", 404);
  const { count } = await prisma.payrollRun.deleteMany({ where: { id, status: "DRAFT" } });
  if (!count) throw new PayrollError("Only a draft payroll can be deleted. Reopen it first.", 409);
  await writeAuditLog({ userId: actorId, action: ACTIONS.PAYROLL_DELETED, model: "PayrollRun", recordId: id, oldValue: { month: run.month } });
}

/** Moves a run between statuses; the status check is part of the update, so two clicks can't both win. */
async function changeStatus(id, from, to, data, action, actorId, failMessage) {
  const run = await prisma.payrollRun.findUnique({ where: { id }, select: { month: true, _count: { select: { lines: true } } } });
  if (!run) throw new PayrollError("Payroll run not found", 404);
  if (to === "APPROVED" && run._count.lines === 0) throw new PayrollError("There are no employees on this payroll", 400);

  const { count } = await prisma.payrollRun.updateMany({ where: { id, status: from }, data: { status: to, ...data } });
  if (!count) throw new PayrollError(failMessage, 409);
  await writeAuditLog({ userId: actorId, action, model: "PayrollRun", recordId: id, newValue: { month: run.month } });
  return getRun(id);
}

export const approveRun = (id, actorId) =>
  changeStatus(id, "DRAFT", "APPROVED", { approvedById: actorId, approvedAt: new Date() }, ACTIONS.PAYROLL_APPROVED, actorId, "This payroll is not a draft");

/** Reopens an approved payroll for corrections, only while nobody on it has been marked paid. */
export async function reopenRun(id, actorId) {
  const run = await inTransaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "PayrollRun" WHERE id = ${id} FOR UPDATE`;
    const found = await tx.payrollRun.findUnique({ where: { id } });
    if (!found) throw new PayrollError("Payroll run not found", 404);
    if (found.status !== "APPROVED") throw new PayrollError("Only an approved payroll can be reopened", 409);
    if (await tx.payrollLine.count({ where: { runId: id, paidAt: { not: null } } })) {
      throw new PayrollError("Some employees are already marked paid. Undo those payments first.", 409);
    }
    await tx.payrollRun.update({ where: { id }, data: { status: "DRAFT", approvedById: null, approvedAt: null } });
    return found;
  });
  await writeAuditLog({ userId: actorId, action: ACTIONS.PAYROLL_REOPENED, model: "PayrollRun", recordId: id, newValue: { month: run.month } });
  return getRun(id);
}

// ── Payments ─────────────────────────────────────────────────────────────────

/** A pay date can be today or earlier, never in the future (Kuwait date). */
function assertPayDate(date) {
  if (date > businessDateString()) throw new PayrollError("The payment date cannot be in the future", 400);
}

/**
 * Runs `work(tx, run)` on an APPROVED or PAID run with the run row locked, then
 * brings the run status in line with its lines: every line paid = PAID.
 */
async function withPayments(runId, work) {
  return inTransaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "PayrollRun" WHERE id = ${runId} FOR UPDATE`;
    const run = await tx.payrollRun.findUnique({ where: { id: runId } });
    if (!run) throw new PayrollError("Payroll run not found", 404);
    if (run.status === "DRAFT") throw new PayrollError("Approve this payroll before recording payments", 409);
    const result = await work(tx, run);

    const [total, unpaid] = await Promise.all([
      tx.payrollLine.count({ where: { runId } }),
      tx.payrollLine.count({ where: { runId, paidAt: null } }),
    ]);
    const done = total > 0 && unpaid === 0;
    if (done && run.status !== "PAID") {
      await tx.payrollRun.update({ where: { id: runId }, data: { status: "PAID", paidAt: new Date() } });
    } else if (!done && run.status === "PAID") {
      await tx.payrollRun.update({ where: { id: runId }, data: { status: "APPROVED", paidAt: null, paidById: null } });
    }
    return { run, result };
  });
}

/** One employee has been paid, on `date`, by `paymentMethod`. */
export async function markLinePaid(lineId, { date, paymentMethod }, actorId) {
  assertPayDate(date);
  const found = await prisma.payrollLine.findUnique({ where: { id: lineId }, select: { runId: true } });
  if (!found) throw new PayrollError("Payroll line not found", 404);

  const { run, result: line } = await withPayments(found.runId, async (tx) => {
    const { count } = await tx.payrollLine.updateMany({
      where: { id: lineId, paidAt: null },
      data: { paidAt: toDate(date), paidById: actorId, paymentMethod },
    });
    if (!count) throw new PayrollError("This employee is already marked paid", 409);
    return tx.payrollLine.findUnique({ where: { id: lineId } });
  });
  await writeAuditLog({
    userId: actorId,
    action: ACTIONS.PAYROLL_PAID,
    model: "PayrollRun",
    recordId: run.id,
    newValue: { month: run.month, employeeNo: line.employeeNo, amount: num(line.netPay), method: paymentMethod, date },
  });
  return getRun(run.id);
}

/**
 * Marks every unpaid employee paid on `date` (by their planned method), or
 * only those paid by `method`, e.g. all bank transfers once the transfer is done.
 */
export async function markManyPaid(runId, { date, method }, actorId) {
  assertPayDate(date);
  const { run, result } = await withPayments(runId, async (tx) => {
    const where = { runId, paidAt: null, ...(method ? { paymentMethod: method } : {}) };
    const lines = await tx.payrollLine.findMany({ where, select: { id: true, netPay: true } });
    if (!lines.length) throw new PayrollError("Nobody is left to mark as paid", 409);
    await tx.payrollLine.updateMany({ where: { id: { in: lines.map((l) => l.id) } }, data: { paidAt: toDate(date), paidById: actorId } });
    return { employees: lines.length, amount: fromFils(lines.reduce((a, l) => a + toFils(l.netPay), 0)) };
  });
  await writeAuditLog({
    userId: actorId,
    action: ACTIONS.PAYROLL_PAID,
    model: "PayrollRun",
    recordId: run.id,
    newValue: { month: run.month, employees: result.employees, amount: result.amount, method: method ?? "ALL", date },
  });
  return getRun(runId);
}

/** Undoes a payment recorded by mistake. After the whole payroll is paid only Admin can do this. */
export async function markLineUnpaid(lineId, actorId, role) {
  const found = await prisma.payrollLine.findUnique({ where: { id: lineId }, select: { runId: true } });
  if (!found) throw new PayrollError("Payroll line not found", 404);

  const { run, result: line } = await withPayments(found.runId, async (tx, current) => {
    if (current.status === "PAID" && role !== "ADMIN") {
      throw new PayrollError("This payroll is fully paid. Ask Admin to undo a payment.", 403);
    }
    const { count } = await tx.payrollLine.updateMany({ where: { id: lineId, paidAt: { not: null } }, data: { paidAt: null, paidById: null } });
    if (!count) throw new PayrollError("This employee is not marked paid", 409);
    return tx.payrollLine.findUnique({ where: { id: lineId } });
  });
  await writeAuditLog({
    userId: actorId,
    action: ACTIONS.PAYROLL_UNPAID,
    model: "PayrollRun",
    recordId: run.id,
    newValue: { month: run.month, employeeNo: line.employeeNo },
  });
  return getRun(run.id);
}

// ── Lines ────────────────────────────────────────────────────────────────────

/**
 * Runs `work(tx, line, run)` on a line of a DRAFT run, then recomputes the
 * line's totals (unless the line itself is removed). The run row is locked, so edits can't race an approval.
 */
async function editLine(lineId, work, { recompute: recalc = true } = {}) {
  const found = await prisma.payrollLine.findUnique({ where: { id: lineId }, select: { runId: true } });
  if (!found) throw new PayrollError("Payroll line not found", 404);

  return inTransaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "PayrollRun" WHERE id = ${found.runId} FOR UPDATE`;
    const run = await tx.payrollRun.findUnique({ where: { id: found.runId } });
    if (run.status !== "DRAFT") throw new PayrollError("This payroll is approved. Reopen it to make changes.", 409);
    const line = await tx.payrollLine.findUnique({ where: { id: lineId } });
    if (!line) throw new PayrollError("Payroll line not found", 404);

    await work(tx, line, run);
    return recalc ? recompute(tx, lineId) : null;
  });
}

async function recompute(tx, lineId) {
  const [line, overtime, adjustments] = await Promise.all([
    tx.payrollLine.findUnique({ where: { id: lineId } }),
    tx.payrollOvertime.findMany({ where: { lineId }, select: { amount: true } }),
    tx.payrollAdjustment.findMany({ where: { lineId }, select: { kind: true, amount: true } }),
  ]);
  const fils = (rows) => rows.reduce((acc, r) => acc + toFils(r.amount), 0);
  const overtimeTotal = fromFils(fils(overtime));
  const bonusTotal = fromFils(fils(adjustments.filter((a) => a.kind === "BONUS")));
  const deductionTotal = fromFils(fils(adjustments.filter((a) => a.kind === "DEDUCTION")));
  const net = computeNet({ basicSalary: line.basicSalary, allowance: line.allowance, overtimeTotal, bonusTotal, deductionTotal });
  if (net < 0) {
    throw new PayrollError(`That would make ${line.employeeName}'s net pay negative — deductions can't be more than what they earn`, 400);
  }
  return tx.payrollLine.update({
    where: { id: lineId },
    data: { overtimeTotal, bonusTotal, deductionTotal, netPay: net },
    include: lineInclude,
  });
}

/** Adds an employee (with a salary set) to a draft run, e.g. someone who joined or left mid-month. */
export async function addLine(runId, employeeId) {
  const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (!employee) throw new PayrollError("Employee not found", 404);
  if (employee.basicSalary === null) throw new PayrollError(`${employee.fullName} has no basic salary set yet`, 400);

  return inTransaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "PayrollRun" WHERE id = ${runId} FOR UPDATE`;
    const run = await tx.payrollRun.findUnique({ where: { id: runId } });
    if (!run) throw new PayrollError("Payroll run not found", 404);
    if (run.status !== "DRAFT") throw new PayrollError("This payroll is approved. Reopen it to make changes.", 409);
    if (await tx.payrollLine.findUnique({ where: { runId_employeeId: { runId, employeeId } }, select: { id: true } })) {
      throw new PayrollError(`${employee.fullName} is already on this payroll`, 409);
    }
    return tx.payrollLine.create({ data: lineFromEmployee(runId, employee), include: lineInclude });
  });
}

export function removeLine(lineId) {
  return editLine(lineId, (tx) => tx.payrollLine.delete({ where: { id: lineId } }), { recompute: false });
}

export function updateLine(lineId, { paymentMethod }) {
  return editLine(lineId, (tx) => tx.payrollLine.update({ where: { id: lineId }, data: { paymentMethod } }));
}

/** Re-reads salary, allowance and payment method from the employee record (after a pay change). */
export function resyncLine(lineId) {
  return editLine(lineId, async (tx, line, run) => {
    const employee = await tx.employee.findUnique({ where: { id: line.employeeId } });
    if (employee.basicSalary === null) throw new PayrollError(`${employee.fullName} has no basic salary set`, 400);
    await tx.payrollLine.update({
      where: { id: lineId },
      data: { basicSalary: employee.basicSalary, allowance: employee.allowance, paymentMethod: employee.paymentMethod },
    });
    // Hourly overtime follows the salary.
    const entries = await tx.payrollOvertime.findMany({ where: { lineId, type: { in: ["HOURLY", "DOUBLE_HOURLY"] } } });
    for (const entry of entries) {
      const amount = overtimeAmount({
        type: entry.type,
        hours: num(entry.hours),
        basicSalary: employee.basicSalary,
        daysPerMonth: run.daysPerMonth,
        standardHours: run.standardHours,
      });
      await tx.payrollOvertime.update({ where: { id: entry.id }, data: { amount } });
    }
  });
}

// ── Overtime and adjustments ─────────────────────────────────────────────────

/** One overtime entry — type chosen each time; the amount is worked out here. */
export function addOvertime(lineId, input) {
  return editLine(lineId, async (tx, line, run) => {
    if (!input.date.startsWith(run.month)) {
      throw new PayrollError("The overtime date must be in the payroll month", 400);
    }
    const amount = overtimeAmount({
      type: input.type,
      hours: input.hours,
      fixedAmount: input.fixedAmount,
      basicSalary: line.basicSalary,
      daysPerMonth: run.daysPerMonth,
      standardHours: run.standardHours,
    });
    if (amount <= 0) throw new PayrollError("That overtime comes to 0.000 KWD — check the hours and the employee's salary", 400);
    await tx.payrollOvertime.create({
      data: { lineId, date: toDate(input.date), type: input.type, hours: input.hours ?? null, amount, note: input.note ?? null },
    });
  });
}

export function deleteOvertime(lineId, entryId) {
  return editLine(lineId, async (tx) => {
    const { count } = await tx.payrollOvertime.deleteMany({ where: { id: entryId, lineId } });
    if (!count) throw new PayrollError("Overtime entry not found", 404);
  });
}

export function addAdjustment(lineId, { kind, amount, note }) {
  return editLine(lineId, (tx) => tx.payrollAdjustment.create({ data: { lineId, kind, amount, note } }));
}

export function deleteAdjustment(lineId, adjustmentId) {
  return editLine(lineId, async (tx) => {
    const { count } = await tx.payrollAdjustment.deleteMany({ where: { id: adjustmentId, lineId } });
    if (!count) throw new PayrollError("Adjustment not found", 404);
  });
}

/** One line (for its payslip), with the run it belongs to. */
export async function getLine(lineId) {
  const line = await prisma.payrollLine.findUnique({ where: { id: lineId }, include: { ...lineInclude, run: true } });
  if (!line) throw new PayrollError("Payroll line not found", 404);
  return line;
}

/** Employees that can be added to a run: have a salary and aren't on it yet. */
export async function listAddableEmployees(runId) {
  return prisma.employee.findMany({
    where: { basicSalary: { not: null }, payrollLines: { none: { runId } } },
    select: { id: true, employeeNo: true, fullName: true, status: true },
    orderBy: { employeeNo: "asc" },
  });
}
