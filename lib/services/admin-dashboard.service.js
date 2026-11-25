import { prisma } from "@/lib/prisma";
import { ACTIONS } from "@/lib/audit-actions";
import { formatAuditMessage } from "@/lib/audit-display";
import { getBusinessPeriods } from "@/lib/business-time";
import { getFactoryGlueLevels } from "@/lib/services/factory-glue.service";

/** Orders on the factory floor: sent to production, not yet complete. */
export const IN_PRODUCTION_STATUSES = ["AWAITING_MATERIALS", "READY_FOR_WORK", "PICKED", "IN_PROGRESS", "RUNNING"];

/** The customer has confirmed: counts as a sale. */
const CONFIRMED_STATUSES = ["CUSTOMER_APPROVED", ...IN_PRODUCTION_STATUSES, "COMPLETED"];

/** Orders still expected to be delivered, for deadline alerts. */
const OPEN_STATUSES = ["PENDING_APPROVAL", "APPROVED", "PENDING_CUSTOMER_APPROVAL", "CUSTOMER_APPROVED", ...IN_PRODUCTION_STATUSES];

/** Delivery dates this many days ahead (from today's start) count as due soon. */
const DUE_SOON_DAYS = 3;
const ACTIVITY_LIMIT = 8;
const DEADLINE_LIMIT = 100;

/** Routine entries that would drown out real work in the activity feed. */
const QUIET_ACTIONS = [ACTIONS.USER_LOGIN, ACTIONS.PASSWORD_RESET_REQUESTED, ACTIONS.PASSWORD_RESET_COMPLETED];

const num = (value) => (value == null ? 0 : Number(value));

/** Percent change from `previous` to `current`, or null when there's no base. */
function percentChange(current, previous) {
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
}

/**
 * Everything the admin dashboard shows, in one call. Independent queries run
 * in parallel (the database is ~300 ms away, so round trips, not rows, set
 * the load time); only the activity labels and glue levels need a second
 * wave. All values are plain JSON — safe to pass to client components.
 */
export async function getAdminDashboard(now = new Date()) {
  const p = getBusinessPeriods(now);
  const dueSoonEnd = p.addDays(p.todayStart, DUE_SOON_DAYS);

  const [stagesToday, qcYesterday, ordersByStatus, confirmedOrders, deadlineOrders, machines, activity, glueLevels] =
    await Promise.all([
      // Print waste (meters) and bag QC, for stages completed today.
      prisma.productionStage.groupBy({
        by: ["stageType"],
        where: {
          status: "COMPLETED",
          stageType: { in: ["PRINTING", "PRINT_QC", "QUALITY_CHECK"] },
          completedAt: { gte: p.todayStart, lte: p.now },
        },
        _sum: { inputQty: true, outputQty: true, wasteQty: true },
      }),
      // QC-passed bags yesterday up to this time of day, for a fair comparison.
      prisma.productionStage.aggregate({
        where: {
          status: "COMPLETED",
          stageType: "QUALITY_CHECK",
          completedAt: { gte: p.yesterdayStart, lt: p.yesterdaySameTime },
        },
        _sum: { outputQty: true },
      }),
      prisma.productionOrder.groupBy({
        by: ["status"],
        where: { isArchived: false },
        _count: { _all: true },
      }),
      // Orders confirmed by the customer since the start of last month, with
      // their latest confirmation (an order re-quoted after an edit has more
      // than one).
      prisma.productionOrder.findMany({
        where: {
          status: { in: CONFIRMED_STATUSES },
          quoteApprovals: { some: { status: "APPROVED", respondedAt: { gte: p.prevMonthStart } } },
        },
        select: {
          approvedTotal: true,
          total: true,
          quoteApprovals: {
            where: { status: "APPROVED", respondedAt: { not: null } },
            orderBy: { respondedAt: "desc" },
            take: 1,
            select: { respondedAt: true },
          },
        },
      }),
      prisma.productionOrder.findMany({
        where: {
          isArchived: false,
          status: { in: OPEN_STATUSES },
          deliveryDate: { lt: dueSoonEnd },
        },
        orderBy: { deliveryDate: "asc" },
        take: DEADLINE_LIMIT,
        select: {
          id: true,
          orderNo: true,
          status: true,
          deliveryDate: true,
          customer: { select: { name: true } },
        },
      }),
      prisma.machine.findMany({
        where: { status: { in: ["DOWN", "MAINTENANCE"] } },
        orderBy: [{ status: "asc" }, { name: "asc" }],
        select: { id: true, name: true, machineCode: true, status: true },
      }),
      getRecentActivity(),
      getFactoryGlueLevels(),
    ]);

  // ── Production ──────────────────────────────────────────────────────────
  const stageSum = (type) => stagesToday.find((s) => s.stageType === type)?._sum ?? {};
  const qc = stageSum("QUALITY_CHECK");
  const bagsToday = num(qc.outputQty);
  const bagsYesterday = num(qcYesterday._sum.outputQty);
  const qcChecked = num(qc.inputQty);

  const printing = stageSum("PRINTING");
  const printQc = stageSum("PRINT_QC");
  const printWasteMeters = num(printing.wasteQty) + num(printQc.wasteQty);
  const printMetersProcessed = num(printing.inputQty) + num(printQc.inputQty);

  // ── Orders ──────────────────────────────────────────────────────────────
  const statusCount = (statuses) =>
    ordersByStatus.filter((r) => statuses.includes(r.status)).reduce((sum, r) => sum + r._count._all, 0);

  // ── Sales (month to date vs the same span of last month) ────────────────
  let salesThisMonth = 0;
  let salesPrevPeriod = 0;
  let confirmedThisMonth = 0;
  for (const order of confirmedOrders) {
    const confirmedAt = order.quoteApprovals[0]?.respondedAt;
    if (!confirmedAt) continue;
    const value = num(order.approvedTotal ?? order.total);
    if (confirmedAt >= p.monthStart) {
      salesThisMonth += value;
      confirmedThisMonth += 1;
    } else if (confirmedAt >= p.prevMonthStart && confirmedAt < p.prevMonthToDateEnd) {
      salesPrevPeriod += value;
    }
  }

  // ── Deadlines ───────────────────────────────────────────────────────────
  const overdue = deadlineOrders.filter((o) => o.deliveryDate < p.todayStart);
  const dueSoon = deadlineOrders.filter((o) => o.deliveryDate >= p.todayStart);
  const toDeadline = (o) => ({
    id: o.id,
    orderNo: o.orderNo,
    customer: o.customer?.name ?? null,
    deliveryDate: o.deliveryDate.toISOString(),
    inProduction: IN_PRODUCTION_STATUSES.includes(o.status),
  });

  const lowGlue = glueLevels.filter((l) => l.isLow).map(({ materialIds, ...level }) => level);

  return {
    generatedAt: p.now.toISOString(),
    production: {
      bagsToday,
      bagsYesterday,
      bagsChangePercent: percentChange(bagsToday, bagsYesterday),
      qcRejectedBags: num(qc.wasteQty),
      qcRejectPercent: qcChecked > 0 ? (num(qc.wasteQty) / qcChecked) * 100 : null,
      printWasteMeters,
      printWastePercent: printMetersProcessed > 0 ? (printWasteMeters / printMetersProcessed) * 100 : null,
    },
    orders: {
      inProduction: statusCount(IN_PRODUCTION_STATUSES),
      awaitingMaterials: statusCount(["AWAITING_MATERIALS"]),
      pendingApproval: statusCount(["PENDING_APPROVAL"]),
      readyToSend: statusCount(["CUSTOMER_APPROVED"]),
      awaitingCustomer: statusCount(["APPROVED", "PENDING_CUSTOMER_APPROVAL"]),
    },
    sales: {
      currency: "KWD",
      thisMonth: salesThisMonth,
      confirmedOrders: confirmedThisMonth,
      prevPeriod: salesPrevPeriod,
      changePercent: percentChange(salesThisMonth, salesPrevPeriod),
    },
    stock: { lowGlue },
    deadlines: {
      dueSoonDays: DUE_SOON_DAYS,
      overdueCount: overdue.length,
      dueSoonCount: dueSoon.length,
      overdue: overdue.slice(0, 5).map(toDeadline),
      dueSoon: dueSoon.slice(0, 5).map(toDeadline),
    },
    machines: machines.map((m) => ({ id: m.id, name: m.name, code: m.machineCode, status: m.status })),
    activity,
  };
}

/**
 * Latest meaningful actions, worded for people: order numbers and stage
 * names are resolved in two batched lookups rather than per entry.
 */
async function getRecentActivity() {
  const logs = await prisma.auditLog.findMany({
    where: { action: { notIn: QUIET_ACTIONS } },
    orderBy: { createdAt: "desc" },
    take: ACTIVITY_LIMIT,
    select: {
      id: true,
      action: true,
      model: true,
      recordId: true,
      newValue: true,
      oldValue: true,
      createdAt: true,
      user: { select: { name: true, email: true } },
    },
  });

  const stageIds = logs.filter((l) => l.model === "ProductionStage").map((l) => l.recordId);
  const orderIds = new Set();
  for (const log of logs) {
    if (log.model === "ProductionOrder") orderIds.add(log.recordId);
    else if (typeof log.newValue?.orderId === "string") orderIds.add(log.newValue.orderId);
  }

  const [stages, orders] = await Promise.all([
    stageIds.length
      ? prisma.productionStage.findMany({
          where: { id: { in: stageIds } },
          select: { id: true, stageType: true, orderId: true },
        })
      : [],
    orderIds.size
      ? prisma.productionOrder.findMany({
          where: { id: { in: [...orderIds] } },
          select: { id: true, orderNo: true },
        })
      : [],
  ]);
  const stageById = new Map(stages.map((s) => [s.id, s]));
  const orderNoById = new Map(orders.map((o) => [o.id, o.orderNo]));

  return logs.map((log) => {
    const userName = log.user?.name || log.user?.email || null;
    const stage = log.model === "ProductionStage" ? stageById.get(log.recordId) : null;
    const orderId = log.model === "ProductionOrder" ? log.recordId : (log.newValue?.orderId ?? stage?.orderId);
    return {
      id: log.id,
      actor: userName || "System",
      message: formatAuditMessage({
        ...log,
        userName,
        orderNo: orderNoById.get(orderId) ?? log.newValue?.orderNo ?? null,
        stageType: stage?.stageType ?? log.newValue?.stageType ?? null,
      }),
      at: log.createdAt.toISOString(),
    };
  });
}
