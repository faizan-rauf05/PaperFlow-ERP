import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const num = (v) => (v == null ? 0 : Number(v));

/** Dashboard groups: each order status falls into exactly one stage. */
export const SALES_STAGES = [
  { label: "Draft", statuses: ["DRAFT"] },
  { label: "Awaiting approval", statuses: ["PENDING_APPROVAL"] },
  { label: "Quote sent to customer", statuses: ["APPROVED", "PENDING_CUSTOMER_APPROVAL"] },
  { label: "Customer approved", statuses: ["CUSTOMER_APPROVED", "AWAITING_MATERIALS", "READY_FOR_WORK", "PICKED"] },
  { label: "In production", statuses: ["IN_PROGRESS", "RUNNING"] },
  { label: "Completed", statuses: ["COMPLETED"] },
];

/**
 * A salesperson's dashboard for one time window. Only orders created in the
 * window are looked at, and everything is counted in the database: three
 * small queries, whatever the order history grows to.
 */
export async function getSalesDashboard(user, range) {
  const mine = { OR: [{ salesRepId: user.id }, { salesRep: user.name }] };
  const base = { ...mine, isArchived: false };

  const [byStatus, previousCount, recent] = await Promise.all([
    prisma.$queryRaw`
      SELECT "status"::text AS status,
             COUNT(*) AS orders,
             COALESCE(SUM(COALESCE("approvedTotal", "proposedTotal", "total")), 0) AS value
        FROM "ProductionOrder"
       WHERE "isArchived" = false
         AND ("salesRepId" = ${user.id} OR "salesRep" = ${user.name})
         AND "createdAt" >= ${range.from.toISOString()}::timestamp
         AND "createdAt" < ${range.to.toISOString()}::timestamp
       GROUP BY 1`,
    prisma.productionOrder.count({ where: { ...base, createdAt: { gte: range.prevFrom, lt: range.prevTo } } }),
    prisma.productionOrder.findMany({
      where: { ...base, createdAt: { gte: range.from, lt: range.to } },
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: {
        id: true,
        orderNo: true,
        status: true,
        updatedAt: true,
        customer: { select: { name: true } },
        // The latest of each tells a customer's rejection from an approver's
        approvals: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true } },
        quoteApprovals: { orderBy: { generatedAt: "desc" }, take: 1, select: { status: true } },
      },
    }),
  ]);

  const count = (...statuses) => byStatus.filter((r) => statuses.includes(r.status)).reduce((s, r) => s + num(r.orders), 0);
  const live = byStatus.filter((r) => r.status !== "CANCELLED");
  const total = live.reduce((s, r) => s + num(r.orders), 0);
  const inFlight = live.filter((r) => !["COMPLETED", "REJECTED", "DRAFT"].includes(r.status));

  return {
    total,
    previousCount,
    awaitingApproval: count("PENDING_APPROVAL"),
    quotesWithCustomers: count("APPROVED", "PENDING_CUSTOMER_APPROVAL"),
    rejected: count("REJECTED"),
    openValue: inFlight.reduce((s, r) => s + num(r.value), 0),
    pipeline: SALES_STAGES.map((s) => ({ label: s.label, value: count(...s.statuses) })),
    recent: recent.map((o) => ({
      id: o.id,
      orderNo: o.orderNo,
      customer: o.customer?.name ?? null,
      status: o.status,
      approvals: o.approvals,
      quoteApprovals: o.quoteApprovals,
      updatedAt: o.updatedAt.toISOString(),
    })),
  };
}
