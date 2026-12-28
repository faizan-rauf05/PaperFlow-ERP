import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { businessDateString, businessDateToInstant } from "@/lib/business-time";

/**
 * The aggregated series behind the dashboard charts. Each function is one
 * database round trip that groups in SQL (never row-by-row in JS), and the
 * callers run them in parallel with the rest of the dashboard's queries.
 *
 * Timestamps are stored as UTC `timestamp` columns, so day/month buckets are
 * taken in Kuwait time via `AT TIME ZONE`, and range bounds are passed as
 * ISO strings cast to `timestamp` so the column's index stays usable.
 */

const num = (v) => (v == null ? 0 : Number(v));
const TZ_BUCKET = (col, fmt) => Prisma.raw(`to_char((${col} AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kuwait', '${fmt}')`);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The `count` month keys ("2026-07") ending at the current business month, oldest first. */
function monthKeys(now, count) {
  const [year, month] = businessDateString(now).split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const offset = count - 1 - i;
    const index = year * 12 + (month - 1) - offset;
    const y = Math.floor(index / 12);
    const m = (index % 12) + 1;
    return { key: `${y}-${String(m).padStart(2, "0")}`, label: MONTHS[m - 1], year: y };
  });
}

/** Local midnight of the first day of the oldest month in `keys`. */
function sinceOfMonths(keys, now) {
  return businessDateToInstant(`${keys[0].key}-01`, now);
}

/** Invoiced (issued) and collected (payments received) per month, for the last `months` months. */
export async function getMoneyTrend(now = new Date(), months = 6) {
  const keys = monthKeys(now, months);
  const since = sinceOfMonths(keys, now).toISOString();
  const rows = await prisma.$queryRaw`
    SELECT 'invoiced' AS kind, ${TZ_BUCKET('"issueDate"', "YYYY-MM")} AS bucket, SUM("total") AS amount
      FROM "Invoice"
     WHERE "status"::text = 'ISSUED' AND "issueDate" >= ${since}::timestamp
     GROUP BY 2
    UNION ALL
    SELECT 'collected', ${TZ_BUCKET('p."paidAt"', "YYYY-MM")}, SUM(p."amount")
      FROM "Payment" p
      JOIN "Invoice" i ON i."id" = p."invoiceId"
     WHERE i."status"::text = 'ISSUED' AND p."paidAt" >= ${since}::timestamp
     GROUP BY 2`;
  const at = (kind, key) => num(rows.find((r) => r.kind === kind && r.bucket === key)?.amount);
  return keys.map(({ key, label }) => ({ label, invoiced: at("invoiced", key), collected: at("collected", key) }));
}

/** Unpaid invoice balances by how long past due they are. */
export async function getReceivablesAging(todayStart) {
  const day = 24 * 60 * 60 * 1000;
  const t0 = todayStart.toISOString();
  const t30 = new Date(todayStart.getTime() - 30 * day).toISOString();
  const t60 = new Date(todayStart.getTime() - 60 * day).toISOString();
  const rows = await prisma.$queryRaw`
    SELECT CASE WHEN "dueDate" >= ${t0}::timestamp THEN 'current'
                WHEN "dueDate" >= ${t30}::timestamp THEN 'd1_30'
                WHEN "dueDate" >= ${t60}::timestamp THEN 'd31_60'
                ELSE 'd60_plus' END AS bucket,
           SUM("total" - "amountPaid") AS amount
      FROM "Invoice"
     WHERE "status"::text = 'ISSUED' AND "paymentStatus"::text <> 'PAID'
     GROUP BY 1`;
  const at = (b) => num(rows.find((r) => r.bucket === b)?.amount);
  return [
    { label: "Not yet due", value: at("current") },
    { label: "1–30 days late", value: at("d1_30") },
    { label: "31–60 days late", value: at("d31_60") },
    { label: "Over 60 days", value: at("d60_plus") },
  ];
}

/** Payments received between `from` (inclusive) and `until` (exclusive) by method. */
export async function getPaymentMethodSplit(from, until) {
  const rows = await prisma.payment.groupBy({
    by: ["method"],
    where: { paidAt: { gte: from, lt: until }, invoice: { status: "ISSUED" } },
    _sum: { amount: true },
  });
  return rows.map((r) => ({ method: r.method, value: num(r._sum.amount) })).filter((r) => r.value > 0);
}

/** Customers owing the most on unpaid invoices. */
export async function getTopDebtors(limit = 6) {
  const rows = await prisma.$queryRaw`
    SELECT c."name" AS name, SUM(i."total" - i."amountPaid") AS amount
      FROM "Invoice" i
      JOIN "Customer" c ON c."id" = i."customerId"
     WHERE i."status"::text = 'ISSUED' AND i."paymentStatus"::text <> 'PAID'
     GROUP BY c."id", c."name"
     ORDER BY amount DESC
     LIMIT ${limit}`;
  return rows.map((r) => ({ name: r.name, value: num(r.amount) })).filter((r) => r.value > 0);
}

/** Bags that passed the final quality check, and the ones rejected, per day for the last `days` days. */
export async function getProductionTrend(todayStart, days = 14) {
  const since = new Date(todayStart.getTime() - (days - 1) * 24 * 60 * 60 * 1000).toISOString();
  const rows = await prisma.$queryRaw`
    SELECT ${TZ_BUCKET('"completedAt"', "YYYY-MM-DD")} AS bucket,
           SUM("outputQty") AS passed,
           SUM("wasteQty") AS rejected
      FROM "ProductionStage"
     WHERE "stageType"::text = 'QUALITY_CHECK' AND "status"::text = 'COMPLETED' AND "completedAt" >= ${since}::timestamp
     GROUP BY 1`;
  const byDay = new Map(rows.map((r) => [r.bucket, r]));
  return Array.from({ length: days }, (_, i) => {
    const date = businessDateString(new Date(todayStart.getTime() + (i - (days - 1)) * 24 * 60 * 60 * 1000 + 12 * 60 * 60 * 1000));
    const [, m, d] = date.split("-").map(Number);
    const row = byDay.get(date);
    return { label: `${d} ${MONTHS[m - 1]}`, passed: num(row?.passed), rejected: num(row?.rejected) };
  });
}

/** Value of orders the customer confirmed, per month for the last `months` months. */
export async function getSalesTrend(now, confirmedStatuses, months = 6) {
  const keys = monthKeys(now, months);
  const since = sinceOfMonths(keys, now).toISOString();
  const rows = await prisma.$queryRaw`
    SELECT ${TZ_BUCKET("q.last_at", "YYYY-MM")} AS bucket,
           SUM(COALESCE(o."approvedTotal", o."total")) AS amount,
           COUNT(*) AS orders
      FROM "ProductionOrder" o
      JOIN (SELECT "orderId", MAX("respondedAt") AS last_at
              FROM "CustomerQuoteApproval"
             WHERE "status"::text = 'APPROVED' AND "respondedAt" IS NOT NULL
             GROUP BY "orderId") q ON q."orderId" = o."id"
     WHERE o."status"::text IN (${Prisma.join(confirmedStatuses)}) AND q.last_at >= ${since}::timestamp
     GROUP BY 1`;
  const byMonth = new Map(rows.map((r) => [r.bucket, r]));
  return keys.map(({ key, label }) => ({ label, sales: num(byMonth.get(key)?.amount), orders: num(byMonth.get(key)?.orders) }));
}

/** Machines by status. */
export async function getMachineStatusCounts() {
  const rows = await prisma.machine.groupBy({ by: ["status"], _count: { _all: true } });
  return rows.map((r) => ({ status: r.status, value: r._count._all }));
}
