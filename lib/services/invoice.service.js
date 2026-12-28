import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ACTIONS, writeAuditLog } from "@/lib/auditLog";
import { notifyUser } from "@/lib/services/notification.service";
import { withDocumentNo } from "@/lib/services/document-number";
import { getOrderQuantities } from "@/lib/services/order-quantity.service";
import { bagSizeLabel, clicheSizeLabel, handleLabel } from "@/lib/order-labels";
import { businessDateString, businessDateToInstant, getBusinessPeriods } from "@/lib/business-time";
import { INVOICEABLE_ORDER_STATUSES, PAYMENT_METHOD_LABELS, formatKwd } from "@/lib/billing";

const { Decimal } = Prisma;
const dec = (v) => new Decimal(v?.toString() ?? "0");
const fils = (d) => d.toDecimalPlaces(3, Decimal.ROUND_HALF_UP);

const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 };

export class BillingError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function scopeWhere({ role, userId }) {
  return role === "SALES" ? { order: { salesRepId: userId } } : {};
}

function bagDescription(line) {
  const extras = [handleLabel(line).toLowerCase(), line.colorCount > 0 ? `${line.colorCount}-color print` : "plain"];
  return `Line ${line.lineNo}: paper bags ${bagSizeLabel(line)} (${extras.join(", ")})`;
}

/**
 * The invoice an approved order would get, computed from current data: every
 * line at its order quantity and unit price, a purchased cliché once per line,
 * and the approved-price difference as a "Price adjustment" row — so the total
 * is always the approved total. Used for the preview and at issue.
 */
export async function buildInvoiceDraft(orderId, db = prisma) {
  const order = await db.productionOrder.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNo: true,
      status: true,
      customerId: true,
      salesRepId: true,
      approvedTotal: true,
      proposedTotal: true,
      total: true,
      customer: { select: { name: true, address: true, phone: true, email: true } },
      invoices: { where: { status: "ISSUED" }, select: { invoiceNo: true } },
      lines: {
        orderBy: { lineNo: "asc" },
        select: {
          id: true,
          lineNo: true,
          heightCm: true,
          widthCm: true,
          baseCm: true,
          handleType: true,
          colorCount: true,
          quantity: true,
          plannedQty: true,
          unitPrice: true,
          lineTotal: true,
          approvedLineTotal: true,
          clicheCharge: true,
          cliche: { select: { heightCm: true, widthCm: true } },
        },
      },
    },
  });
  if (!order) throw new BillingError("Order not found", 404);
  if (!INVOICEABLE_ORDER_STATUSES.includes(order.status)) {
    throw new BillingError("An order can be invoiced once the customer has approved the quote");
  }
  const active = order.invoices[0];
  if (active) {
    throw new BillingError(`${order.orderNo} already has an active invoice (${active.invoiceNo}) — void it first to issue a new one`, 409);
  }
  if (order.lines.length === 0) throw new BillingError("This order has no lines");

  const lines = [];
  for (const line of order.lines) {
    if (line.unitPrice == null && line.approvedLineTotal == null) {
      throw new BillingError(`Line ${line.lineNo} has no unit price — set it on the order before invoicing`);
    }
    const quantity = dec(line.quantity ?? line.plannedQty);
    // The approver's price for the line, when they set one, is the price billed.
    const approved = line.approvedLineTotal != null;
    const amount = fils(
      approved ? dec(line.approvedLineTotal) : line.lineTotal != null ? dec(line.lineTotal) : quantity.mul(dec(line.unitPrice)),
    );
    lines.push({
      kind: "BAGS",
      orderLineId: line.id,
      description: bagDescription(line),
      quantity,
      unitPrice: approved && quantity.gt(0) ? amount.div(quantity).toDecimalPlaces(4) : dec(line.unitPrice),
      amount,
    });
  }
  for (const line of order.lines) {
    if (dec(line.clicheCharge).gt(0)) {
      const charge = fils(dec(line.clicheCharge));
      lines.push({
        kind: "CLICHE",
        orderLineId: line.id,
        description: `Cliché for line ${line.lineNo}${line.cliche ? ` (${clicheSizeLabel(line.cliche)})` : ""}`,
        quantity: dec(1),
        unitPrice: charge,
        amount: charge,
      });
    }
  }

  const subtotal = lines.reduce((sum, l) => sum.add(l.amount), dec(0));

  // Revised price: the approved total vs the order's own lines.
  const finalTotal = order.approvedTotal ?? order.proposedTotal ?? order.total;
  if (finalTotal != null) {
    const adjustment = fils(dec(finalTotal).sub(subtotal));
    if (!adjustment.isZero()) {
      lines.push({
        kind: "ADJUSTMENT",
        orderLineId: null,
        description: "Price adjustment (approved price)",
        quantity: dec(1),
        unitPrice: adjustment,
        amount: adjustment,
      });
    }
  }

  const total = lines.reduce((sum, l) => sum.add(l.amount), dec(0));
  if (total.lte(0)) throw new BillingError("The invoice total must be greater than 0");

  return {
    order: { id: order.id, orderNo: order.orderNo, status: order.status, customerId: order.customerId, salesRepId: order.salesRepId },
    customer: order.customer,
    lines: lines.map((l, i) => ({ ...l, lineNo: i + 1 })),
    subtotal,
    total,
    // Due as soon as it's issued.
    dueDate: new Date(),
  };
}

export async function issueInvoice({ orderId, notes }, userId) {
  let draft;
  const invoice = await withDocumentNo("invoice", "invoiceNo", "INV", (invoiceNo) =>
    prisma.$transaction(async (tx) => {
      // One invoice at a time per order: two people issuing together can't both
      // pass the "no active invoice" check.
      await tx.$queryRaw`SELECT id FROM "ProductionOrder" WHERE id = ${orderId} FOR UPDATE`;
      draft = await buildInvoiceDraft(orderId, tx);

      return tx.invoice.create({
        data: {
          invoiceNo,
          orderId: draft.order.id,
          customerId: draft.order.customerId,
          dueDate: draft.dueDate,
          subtotal: draft.subtotal,
          total: draft.total,
          notes: notes ?? null,
          createdById: userId,
          lines: {
            create: draft.lines.map(({ lineNo, kind, orderLineId, description, quantity, unitPrice, amount }) => ({
              lineNo,
              kind,
              orderLineId,
              description,
              quantity,
              unitPrice,
              amount,
            })),
          },
        },
        select: { id: true, invoiceNo: true, total: true },
      });
    }, TX_OPTIONS),
  );

  await Promise.all([
    writeAuditLog({
      userId,
      action: ACTIONS.INVOICE_ISSUED,
      model: "Invoice",
      recordId: invoice.id,
      newValue: { orderId: draft.order.id, invoiceNo: invoice.invoiceNo, total: Number(invoice.total) },
    }),
    notifyUser(draft.order.salesRepId, {
      type: "INVOICE_ISSUED",
      title: "Invoice issued",
      message: `${invoice.invoiceNo} for ${draft.order.orderNo}: ${formatKwd(invoice.total)}.`,
      link: `/dashboard/sales/orders?open=${draft.order.id}`,
      entityType: "Invoice",
      entityId: invoice.id,
    }),
  ]);
  return invoice;
}

/**
 * Voids an invoice (the order isn't going ahead, or the goods weren't
 * delivered). Only while it has no payments; the order can then be invoiced again.
 */
export async function voidInvoice(id, reason, userId) {
  const { count } = await prisma.invoice.updateMany({
    where: { id, status: "ISSUED", payments: { none: {} } },
    data: { status: "VOID", voidedAt: new Date(), voidReason: reason },
  });
  if (count === 0) {
    throw new BillingError("Only an issued invoice with no payments can be voided — delete its payments first (after refunding the customer)");
  }
  const invoice = await prisma.invoice.findUnique({ where: { id }, select: { orderId: true, invoiceNo: true } });

  await writeAuditLog({
    userId,
    action: ACTIONS.INVOICE_VOIDED,
    model: "Invoice",
    recordId: id,
    newValue: { orderId: invoice.orderId, invoiceNo: invoice.invoiceNo, reason },
  });
}

/**
 * The quote price stands when an invoice is issued (the ordered quantity at the
 * agreed price). Terms allow the final quantity to differ by up to 15%, so
 * afterwards Finance can adjust the invoice to what was actually delivered:
 * one "quantity adjusted" row per line, at that line's unit price. Redoing it
 * replaces the earlier rows, so it never stacks up.
 */
const isQuantityAdjustment = (l) => l.kind === "ADJUSTMENT" && l.orderLineId != null;

async function computeQuantityAdjustment(db, invoiceId) {
  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    select: {
      id: true,
      invoiceNo: true,
      orderId: true,
      status: true,
      total: true,
      amountPaid: true,
      lines: { orderBy: { lineNo: "asc" }, select: { id: true, lineNo: true, kind: true, orderLineId: true, quantity: true, unitPrice: true, amount: true } },
    },
  });
  if (!invoice) throw new BillingError("Invoice not found", 404);

  const [deliveredRows, pendingNotes] = await Promise.all([
    db.deliveryNoteLine.groupBy({
      by: ["orderLineId"],
      where: { deliveryNote: { orderId: invoice.orderId, status: "DELIVERED" } },
      _sum: { bags: true },
    }),
    db.deliveryNote.count({ where: { orderId: invoice.orderId, status: "PENDING" } }),
  ]);
  const delivered = new Map(deliveredRows.map((r) => [r.orderLineId, dec(r._sum.bags)]));
  const orderLines = await db.orderLine.findMany({ where: { orderId: invoice.orderId }, select: { id: true, lineNo: true } });
  const lineNoById = new Map(orderLines.map((l) => [l.id, l.lineNo]));

  const rows = invoice.lines
    .filter((l) => l.kind === "BAGS" && l.orderLineId)
    .map((l) => {
      const ordered = dec(l.quantity);
      const got = delivered.get(l.orderLineId) ?? dec(0);
      const difference = got.sub(ordered);
      return {
        orderLineId: l.orderLineId,
        lineNo: lineNoById.get(l.orderLineId),
        ordered: ordered.toNumber(),
        delivered: got.toNumber(),
        difference: difference.toNumber(),
        unitPrice: dec(l.unitPrice),
        amount: fils(difference.mul(dec(l.unitPrice))),
      };
    });

  const baseTotal = invoice.lines.filter((l) => !isQuantityAdjustment(l)).reduce((sum, l) => sum.add(dec(l.amount)), dec(0));
  const adjustment = rows.reduce((sum, r) => sum.add(r.amount), dec(0));
  return { invoice, rows, pendingNotes, baseTotal, adjustment, newTotal: baseTotal.add(adjustment) };
}

/** What adjusting to the delivered quantities would do, without changing anything. */
export async function previewQuantityAdjustment(invoiceId) {
  const r = await computeQuantityAdjustment(prisma, invoiceId);
  return {
    invoiceNo: r.invoice.invoiceNo,
    status: r.invoice.status,
    currentTotal: r.invoice.total,
    newTotal: r.newTotal,
    adjustment: r.adjustment,
    amountPaid: r.invoice.amountPaid,
    pendingNotes: r.pendingNotes,
    rows: r.rows.map(({ unitPrice, ...row }) => ({ ...row, unitPrice, amount: row.amount })),
  };
}

export async function applyQuantityAdjustment(invoiceId, userId) {
  const result = await prisma.$transaction(async (tx) => {
    const locked = await lockInvoice(tx, invoiceId);
    if (locked.status !== "ISSUED") throw new BillingError("This invoice is void");
    const r = await computeQuantityAdjustment(tx, invoiceId);
    if (r.newTotal.lte(0)) throw new BillingError("Nothing has been delivered yet — there is nothing to adjust to");
    if (r.newTotal.lt(dec(r.invoice.amountPaid))) {
      throw new BillingError(`${formatKwd(r.invoice.amountPaid)} has already been paid — more than the adjusted total of ${formatKwd(r.newTotal)}. Refund the customer and delete that payment first`);
    }

    await tx.invoiceLine.deleteMany({ where: { invoiceId, kind: "ADJUSTMENT", orderLineId: { not: null } } });
    const lastNo = r.invoice.lines.filter((l) => !isQuantityAdjustment(l)).reduce((max, l) => Math.max(max, l.lineNo), 0);
    const changed = r.rows.filter((row) => !row.amount.isZero());
    if (changed.length) {
      await tx.invoiceLine.createMany({
        data: changed.map((row, i) => ({
          invoiceId,
          lineNo: lastNo + 1 + i,
          kind: "ADJUSTMENT",
          orderLineId: row.orderLineId,
          description: `Line ${row.lineNo}: adjusted to the delivered quantity (${row.delivered.toLocaleString("en-US")} of ${row.ordered.toLocaleString("en-US")} bags)`,
          quantity: dec(row.difference),
          unitPrice: row.unitPrice,
          amount: row.amount,
        })),
      });
    }
    await tx.invoice.update({
      where: { id: invoiceId },
      data: { total: r.newTotal, paymentStatus: paymentStatusFor(dec(r.invoice.amountPaid), r.newTotal) },
    });
    return { invoiceNo: r.invoice.invoiceNo, oldTotal: r.invoice.total, newTotal: r.newTotal, changedLines: changed.length };
  }, TX_OPTIONS);

  await writeAuditLog({
    userId,
    action: ACTIONS.INVOICE_ADJUSTED,
    model: "Invoice",
    recordId: invoiceId,
    oldValue: { total: Number(result.oldTotal) },
    newValue: { invoiceNo: result.invoiceNo, total: Number(result.newTotal), changedLines: result.changedLines },
  });
  return result;
}

function paymentStatusFor(paid, total) {
  if (paid.lte(0)) return "UNPAID";
  return paid.gte(total) ? "PAID" : "PARTLY_PAID";
}

/** Locks the invoice row so concurrent payments can't both pass the balance check. */
async function lockInvoice(tx, id) {
  const rows = await tx.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${id} FOR UPDATE`;
  if (rows.length === 0) throw new BillingError("Invoice not found", 404);
  return tx.invoice.findUnique({
    where: { id },
    select: { id: true, invoiceNo: true, orderId: true, status: true, total: true, amountPaid: true, order: { select: { orderNo: true, salesRepId: true } } },
  });
}

export async function recordPayment(invoiceId, input, userId) {
  if (input.paidOn > businessDateString()) throw new BillingError("The payment date can't be in the future");
  const amount = fils(dec(input.amount));

  const { invoice, payment, paymentStatus } = await prisma.$transaction(async (tx) => {
    const invoice = await lockInvoice(tx, invoiceId);
    if (invoice.status !== "ISSUED") throw new BillingError("This invoice is void");
    const balance = dec(invoice.total).sub(dec(invoice.amountPaid));
    if (balance.lte(0)) throw new BillingError("This invoice is already paid in full");
    if (amount.gt(balance)) throw new BillingError(`The balance is ${formatKwd(balance)} — the payment can't be more`);

    const payment = await tx.payment.create({
      data: {
        invoiceId,
        amount,
        method: input.method,
        paidAt: businessDateToInstant(input.paidOn),
        reference: input.reference ?? null,
        notes: input.notes ?? null,
        proofUrls: input.proofUrls,
        recordedById: userId,
      },
      select: { id: true },
    });
    const paid = dec(invoice.amountPaid).add(amount);
    const paymentStatus = paymentStatusFor(paid, dec(invoice.total));
    await tx.invoice.update({ where: { id: invoiceId }, data: { amountPaid: paid, paymentStatus } });
    return { invoice, payment, paymentStatus };
  }, TX_OPTIONS);

  await Promise.all([
    writeAuditLog({
      userId,
      action: ACTIONS.PAYMENT_RECORDED,
      model: "Invoice",
      recordId: invoiceId,
      newValue: { orderId: invoice.orderId, invoiceNo: invoice.invoiceNo, paymentId: payment.id, amount: Number(amount), method: input.method },
    }),
    notifyUser(invoice.order.salesRepId, {
      type: "PAYMENT_RECORDED",
      title: paymentStatus === "PAID" ? "Invoice paid" : "Payment received",
      message: `${formatKwd(amount)} (${PAYMENT_METHOD_LABELS[input.method]}) on ${invoice.invoiceNo} for ${invoice.order.orderNo}.`,
      link: `/dashboard/sales/orders?open=${invoice.orderId}`,
      entityType: "Invoice",
      entityId: invoiceId,
    }),
  ]);
  return payment;
}

export async function deletePayment(invoiceId, paymentId, userId) {
  const { invoice, removed } = await prisma.$transaction(async (tx) => {
    const invoice = await lockInvoice(tx, invoiceId);
    const removed = await tx.payment.findFirst({ where: { id: paymentId, invoiceId }, select: { amount: true, method: true } });
    if (!removed) throw new BillingError("Payment not found", 404);
    await tx.payment.delete({ where: { id: paymentId } });
    const paid = Decimal.max(dec(invoice.amountPaid).sub(dec(removed.amount)), 0);
    await tx.invoice.update({
      where: { id: invoiceId },
      data: { amountPaid: paid, paymentStatus: paymentStatusFor(paid, dec(invoice.total)) },
    });
    return { invoice, removed };
  }, TX_OPTIONS);

  await writeAuditLog({
    userId,
    action: ACTIONS.PAYMENT_DELETED,
    model: "Invoice",
    recordId: invoiceId,
    oldValue: { paymentId, amount: Number(removed.amount), method: removed.method },
    newValue: { orderId: invoice.orderId, invoiceNo: invoice.invoiceNo },
  });
}

/**
 * Invoices for lists. `filter.state`: "open" (not fully paid), "overdue",
 * "paid", "void"; plus `orderId` / `search`.
 */
export async function listInvoices(filter, scope, paging) {
  const { todayStart } = getBusinessPeriods();
  const stateWhere = {
    open: { status: "ISSUED", paymentStatus: { not: "PAID" } },
    overdue: { status: "ISSUED", paymentStatus: { not: "PAID" }, dueDate: { lt: todayStart } },
    paid: { status: "ISSUED", paymentStatus: "PAID" },
    void: { status: "VOID" },
  }[filter.state] ?? {};

  const where = {
    ...scopeWhere(scope),
    ...stateWhere,
    ...(filter.orderId ? { orderId: filter.orderId } : {}),
    ...(filter.search
      ? {
          OR: [
            { invoiceNo: { contains: filter.search, mode: "insensitive" } },
            { order: { orderNo: { contains: filter.search, mode: "insensitive" } } },
            { customer: { name: { contains: filter.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [invoices, total, issued] = await Promise.all([
    prisma.invoice.findMany({
      where,
      orderBy: [{ issueDate: "desc" }, { id: "desc" }],
      skip: paging.skip,
      take: paging.take,
      select: {
        id: true,
        invoiceNo: true,
        status: true,
        paymentStatus: true,
        issueDate: true,
        dueDate: true,
        total: true,
        amountPaid: true,
        customer: { select: { name: true } },
        order: { select: { id: true, orderNo: true } },
      },
    }),
    prisma.invoice.count({ where }),
    // Outstanding across everything that matches, not just this page.
    prisma.invoice.aggregate({ where: { ...where, status: "ISSUED" }, _sum: { total: true, amountPaid: true } }),
  ]);
  const outstanding = Number(issued._sum.total ?? 0) - Number(issued._sum.amountPaid ?? 0);
  return { invoices, total, outstanding };
}

export async function getInvoice(id, scope) {
  const invoice = await prisma.invoice.findFirst({
    where: { id, ...scopeWhere(scope) },
    include: {
      lines: { orderBy: { lineNo: "asc" } },
      payments: { orderBy: { paidAt: "asc" }, include: { recordedBy: { select: { name: true } } } },
      customer: { select: { name: true, address: true, phone: true, email: true } },
      order: { select: { id: true, orderNo: true, salesRepUser: { select: { name: true } } } },
      createdBy: { select: { name: true } },
    },
  });
  if (!invoice) throw new BillingError("Invoice not found", 404);
  return invoice;
}

/**
 * Approved orders that have no active invoice yet — what Finance can invoice
 * now. Oldest first, so nothing waits unnoticed.
 */
export async function listInvoiceableOrders({ search } = {}) {
  const orders = await prisma.productionOrder.findMany({
    where: {
      status: { in: INVOICEABLE_ORDER_STATUSES },
      invoices: { none: { status: "ISSUED" } },
      ...(search
        ? {
            OR: [
              { orderNo: { contains: search, mode: "insensitive" } },
              { customer: { name: { contains: search, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "asc" },
    take: 200,
    select: {
      id: true,
      orderNo: true,
      status: true,
      createdAt: true,
      approvedTotal: true,
      proposedTotal: true,
      total: true,
      customer: { select: { name: true } },
    },
  });
  return orders.map(({ approvedTotal, proposedTotal, total, ...o }) => ({
    ...o,
    amount: approvedTotal ?? proposedTotal ?? total,
  }));
}

/**
 * Delivery and billing status of one order, for the order screens: its
 * notes, and (when `includeBilling`) its invoices with balances, and whether
 * an invoice can be created now.
 */
export async function getOrderBillingSummary(orderId, scope, { includeBilling }) {
  const [order, notes, invoices, quantities] = await Promise.all([
    prisma.productionOrder.findFirst({
      where: { id: orderId, ...(scope.role === "SALES" ? { salesRepId: scope.userId } : {}) },
      select: { status: true },
    }),
    prisma.deliveryNote.findMany({
      where: { orderId, ...scopeWhere(scope) },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        deliveryNo: true,
        status: true,
        deliveredAt: true,
        lines: { select: { bags: true } },
      },
    }),
    includeBilling
      ? prisma.invoice.findMany({
          where: { orderId, ...scopeWhere(scope) },
          orderBy: { issueDate: "asc" },
          select: { id: true, invoiceNo: true, status: true, paymentStatus: true, dueDate: true, total: true, amountPaid: true },
        })
      : [],
    getOrderQuantities(orderId),
  ]);
  const canInvoice =
    includeBilling && Boolean(order) && INVOICEABLE_ORDER_STATUSES.includes(order.status) && !invoices.some((i) => i.status === "ISSUED");
  return {
    deliveryNotes: notes.map(({ lines, ...n }) => ({ ...n, totalBags: lines.reduce((s, l) => s + Number(l.bags), 0) })),
    invoices,
    canInvoice,
    quantities,
  };
}
