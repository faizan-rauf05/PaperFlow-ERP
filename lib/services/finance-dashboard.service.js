import { prisma } from "@/lib/prisma";
import { getBusinessPeriods } from "@/lib/business-time";
import { INVOICEABLE_ORDER_STATUSES } from "@/lib/billing";
import { getMoneyTrend, getPaymentMethodSplit, getReceivablesAging, getTopDebtors } from "@/lib/services/dashboard-charts.service";
import { supplierBalances } from "@/lib/services/supplier-bill.service";

const num = (v) => (v == null ? 0 : Number(v));
const LIST_LIMIT = 6;

const UNPAID = { status: "ISSUED", paymentStatus: { not: "PAID" } };
/** Customer-approved orders with no active invoice. */
const TO_INVOICE = { status: { in: INVOICEABLE_ORDER_STATUSES }, invoices: { none: { status: "ISSUED" } } };

/**
 * Finance overview, one call with all queries in parallel: what's owed,
 * what's overdue, what came in this month, and which approved orders still need an invoice.
 * Plain JSON out.
 */
export async function getFinanceDashboard(range, now = new Date()) {
  const p = getBusinessPeriods(now);
  const inRange = { gte: range.from, lt: range.to };
  const overdueWhere = { ...UNPAID, dueDate: { lt: p.todayStart } };

  const [
    outstanding,
    overdue,
    collected,
    collectedPrev,
    invoiced,
    readyCount,
    overdueList,
    readyList,
    recentPayments,
    moneyTrend,
    aging,
    methods,
    debtors,
    payable,
  ] =
    await Promise.all([
      prisma.invoice.aggregate({ where: UNPAID, _sum: { total: true, amountPaid: true }, _count: { _all: true } }),
      prisma.invoice.aggregate({ where: overdueWhere, _sum: { total: true, amountPaid: true }, _count: { _all: true } }),
      prisma.payment.aggregate({
        where: { paidAt: inRange, invoice: { status: "ISSUED" } },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.payment.aggregate({
        where: { paidAt: { gte: range.prevFrom, lt: range.prevTo }, invoice: { status: "ISSUED" } },
        _sum: { amount: true },
      }),
      prisma.invoice.aggregate({
        where: { status: "ISSUED", issueDate: inRange },
        _sum: { total: true },
        _count: { _all: true },
      }),
      prisma.productionOrder.count({ where: TO_INVOICE }),
      prisma.invoice.findMany({
        where: overdueWhere,
        orderBy: { dueDate: "asc" },
        take: LIST_LIMIT,
        select: { id: true, invoiceNo: true, dueDate: true, total: true, amountPaid: true, customer: { select: { name: true } } },
      }),
      prisma.productionOrder.findMany({
        where: TO_INVOICE,
        orderBy: { createdAt: "asc" },
        take: LIST_LIMIT,
        select: { id: true, orderNo: true, approvedTotal: true, proposedTotal: true, total: true, customer: { select: { name: true } } },
      }),
      prisma.payment.findMany({
        where: { paidAt: inRange },
        orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
        take: LIST_LIMIT,
        select: {
          id: true,
          amount: true,
          method: true,
          paidAt: true,
          invoice: { select: { id: true, invoiceNo: true, customer: { select: { name: true } } } },
        },
      }),
      getMoneyTrend(now),
      getReceivablesAging(p.todayStart),
      getPaymentMethodSplit(range.from, range.to),
      getTopDebtors(),
      supplierBalances(),
    ]);

  const balance = (agg) => num(agg._sum.total) - num(agg._sum.amountPaid);
  const collectedNow = num(collected._sum.amount);
  const collectedBefore = num(collectedPrev._sum.amount);

  return {
    generatedAt: p.now.toISOString(),
    todayStart: p.todayStart.toISOString(),
    outstanding: { amount: balance(outstanding), invoices: outstanding._count._all },
    overdue: { amount: balance(overdue), invoices: overdue._count._all },
    collected: {
      amount: collectedNow,
      payments: collected._count._all,
      changePercent: collectedBefore ? ((collectedNow - collectedBefore) / collectedBefore) * 100 : null,
    },
    invoiced: { amount: num(invoiced._sum.total), invoices: invoiced._count._all },
    readyToInvoice: readyCount,
    charts: { moneyTrend, aging, methods, debtors },
    payable: payable.totals,
    overdueList: overdueList.map((i) => ({
      id: i.id,
      invoiceNo: i.invoiceNo,
      customer: i.customer?.name ?? null,
      dueDate: i.dueDate.toISOString(),
      balance: num(i.total) - num(i.amountPaid),
    })),
    readyList: readyList.map((o) => ({
      id: o.id,
      orderNo: o.orderNo,
      customer: o.customer?.name ?? null,
      amount: num(o.approvedTotal ?? o.proposedTotal ?? o.total),
    })),
    recentPayments: recentPayments.map((pay) => ({
      id: pay.id,
      amount: num(pay.amount),
      method: pay.method,
      paidAt: pay.paidAt.toISOString(),
      invoiceId: pay.invoice.id,
      invoiceNo: pay.invoice.invoiceNo,
      customer: pay.invoice.customer?.name ?? null,
    })),
  };
}
