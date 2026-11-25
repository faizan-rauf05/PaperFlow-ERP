import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ACTIONS, writeAuditLog } from "@/lib/auditLog";
import { notifyUser } from "@/lib/services/notification.service";
import { withDocumentNo } from "@/lib/services/document-number";
import { bagSizeLabel, clicheSizeLabel } from "@/lib/order-labels";
import { businessDateString, businessDateToInstant, getBusinessPeriods } from "@/lib/business-time";
import { PAYMENT_METHOD_LABELS, formatKwd } from "@/lib/billing";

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
  const extras = [line.withHandle ? "with handle" : "no handle", line.colorCount > 0 ? `${line.colorCount}-color print` : "plain"];
  return `Line ${line.lineNo}: paper bags ${bagSizeLabel(line)} (${extras.join(", ")})`;
}

/**
 * The invoice a delivered note would get, computed from current data:
 * delivered bags × unit price; a purchased cliché on the first invoice that
 * includes its line; and the order's revised-price difference shared out in
 * proportion to this invoice's bag value. Used for the preview and at issue.
 */
export async function buildInvoiceDraft(deliveryNoteId, db = prisma) {
  const note = await db.deliveryNote.findUnique({
    where: { id: deliveryNoteId },
    select: {
      id: true,
      deliveryNo: true,
      status: true,
      invoiced: true,
      deliveredAt: true,
      receivedByName: true,
      order: {
        select: {
          id: true,
          orderNo: true,
          customerId: true,
          salesRepId: true,
          approvedTotal: true,
          proposedTotal: true,
          total: true,
          customer: { select: { name: true, address: true, phone: true, email: true } },
          lines: { select: { id: true, lineTotal: true, clicheCharge: true } },
        },
      },
      lines: {
        orderBy: { orderLine: { lineNo: "asc" } },
        select: {
          bags: true,
          orderLine: {
            select: {
              id: true,
              lineNo: true,
              heightCm: true,
              widthCm: true,
              baseCm: true,
              withHandle: true,
              colorCount: true,
              unitPrice: true,
              clicheCharge: true,
              cliche: { select: { heightCm: true, widthCm: true } },
            },
          },
        },
      },
    },
  });
  if (!note) throw new BillingError("Delivery note not found", 404);
  if (note.status !== "DELIVERED") throw new BillingError("Only a delivered note can be invoiced");
  if (note.invoiced) throw new BillingError("This delivery note is already invoiced");

  const lineIds = note.lines.map((l) => l.orderLine.id);
  const billedCliches = await db.invoiceLine.findMany({
    where: { kind: "CLICHE", orderLineId: { in: lineIds }, invoice: { status: "ISSUED" } },
    select: { orderLineId: true },
  });
  const clicheAlreadyBilled = new Set(billedCliches.map((l) => l.orderLineId));

  const lines = [];
  let bagsAmount = dec(0);
  for (const { bags, orderLine } of note.lines) {
    if (orderLine.unitPrice == null) {
      throw new BillingError(`Line ${orderLine.lineNo} has no unit price — set it on the order before invoicing`);
    }
    const amount = fils(dec(bags).mul(dec(orderLine.unitPrice)));
    bagsAmount = bagsAmount.add(amount);
    lines.push({
      kind: "BAGS",
      orderLineId: orderLine.id,
      description: bagDescription(orderLine),
      quantity: dec(bags),
      unitPrice: dec(orderLine.unitPrice),
      amount,
    });
  }
  for (const { orderLine } of note.lines) {
    if (dec(orderLine.clicheCharge).gt(0) && !clicheAlreadyBilled.has(orderLine.id)) {
      const charge = fils(dec(orderLine.clicheCharge));
      lines.push({
        kind: "CLICHE",
        orderLineId: orderLine.id,
        description: `Cliché for line ${orderLine.lineNo}${orderLine.cliche ? ` (${clicheSizeLabel(orderLine.cliche)})` : ""}`,
        quantity: dec(1),
        unitPrice: charge,
        amount: charge,
      });
    }
  }

  // Revised price: approved total vs the sum of the order's own lines.
  const order = note.order;
  const orderLinesTotal = order.lines.reduce((sum, l) => sum.add(dec(l.lineTotal)), dec(0));
  const orderCliches = order.lines.reduce((sum, l) => sum.add(dec(l.clicheCharge)), dec(0));
  const finalTotal = dec(order.approvedTotal ?? order.proposedTotal ?? order.total ?? orderLinesTotal.add(orderCliches));
  const orderAdjustment = finalTotal.sub(orderLinesTotal).sub(orderCliches);
  if (orderLinesTotal.gt(0) && orderAdjustment.abs().gte(0.0005)) {
    const share = fils(orderAdjustment.mul(bagsAmount).div(orderLinesTotal));
    if (!share.isZero()) {
      lines.push({
        kind: "ADJUSTMENT",
        orderLineId: null,
        description: "Price adjustment (approved price)",
        quantity: dec(1),
        unitPrice: share,
        amount: share,
      });
    }
  }

  const subtotal = lines.filter((l) => l.kind !== "ADJUSTMENT").reduce((sum, l) => sum.add(l.amount), dec(0));
  const total = lines.reduce((sum, l) => sum.add(l.amount), dec(0));
  if (total.lte(0)) throw new BillingError("The invoice total must be greater than 0");

  return {
    deliveryNote: { id: note.id, deliveryNo: note.deliveryNo, deliveredAt: note.deliveredAt, receivedByName: note.receivedByName },
    order: { id: order.id, orderNo: order.orderNo, customerId: order.customerId, salesRepId: order.salesRepId },
    customer: order.customer,
    lines: lines.map((l, i) => ({ ...l, lineNo: i + 1 })),
    subtotal,
    total,
    dueDate: note.deliveredAt,
  };
}

export async function issueInvoice({ deliveryNoteId, notes }, userId) {
  const target = await prisma.deliveryNote.findUnique({ where: { id: deliveryNoteId }, select: { orderId: true } });
  if (!target) throw new BillingError("Delivery note not found", 404);

  let draft;
  const invoice = await withDocumentNo("invoice", "invoiceNo", "INV", (invoiceNo) =>
    prisma.$transaction(async (tx) => {
      // One invoice at a time per order, so a cliché is billed exactly once.
      await tx.$queryRaw`SELECT id FROM "ProductionOrder" WHERE id = ${target.orderId} FOR UPDATE`;
      draft = await buildInvoiceDraft(deliveryNoteId, tx);

      // Claim the note: fails if it was invoiced (or cancelled) meanwhile.
      const { count } = await tx.deliveryNote.updateMany({
        where: { id: deliveryNoteId, status: "DELIVERED", invoiced: false },
        data: { invoiced: true },
      });
      if (count === 0) throw new BillingError("This delivery note was just invoiced or changed — refresh and try again", 409);

      return tx.invoice.create({
        data: {
          invoiceNo,
          deliveryNoteId,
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
      newValue: { orderId: draft.order.id, invoiceNo: invoice.invoiceNo, deliveryNo: draft.deliveryNote.deliveryNo, total: Number(invoice.total) },
    }),
    notifyUser(draft.order.salesRepId, {
      type: "INVOICE_ISSUED",
      title: "Invoice issued",
      message: `${invoice.invoiceNo} for ${draft.order.orderNo}: ${formatKwd(invoice.total)}, due on delivery.`,
      link: "/dashboard/sales",
      entityType: "Invoice",
      entityId: invoice.id,
    }),
  ]);
  return invoice;
}

export async function cancelInvoice(id, reason, userId) {
  const invoice = await prisma.$transaction(async (tx) => {
    const { count } = await tx.invoice.updateMany({
      where: { id, status: "ISSUED", payments: { none: {} } },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason },
    });
    if (count === 0) {
      throw new BillingError("Only an invoice with no payments can be cancelled — delete its payments first");
    }
    const cancelled = await tx.invoice.findUnique({ where: { id }, select: { deliveryNoteId: true, orderId: true, invoiceNo: true } });
    // Release the note so it can be invoiced again.
    await tx.deliveryNote.update({ where: { id: cancelled.deliveryNoteId }, data: { invoiced: false } });
    return cancelled;
  }, TX_OPTIONS);

  await writeAuditLog({
    userId,
    action: ACTIONS.INVOICE_CANCELLED,
    model: "Invoice",
    recordId: id,
    newValue: { orderId: invoice.orderId, invoiceNo: invoice.invoiceNo, reason },
  });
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
    if (invoice.status !== "ISSUED") throw new BillingError("This invoice is cancelled");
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
      link: "/dashboard/sales",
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
 * "paid", "cancelled"; plus `orderId` / `search`. Returns rows + totals.
 */
export async function listInvoices(filter, scope) {
  const { todayStart } = getBusinessPeriods();
  const stateWhere = {
    open: { status: "ISSUED", paymentStatus: { not: "PAID" } },
    overdue: { status: "ISSUED", paymentStatus: { not: "PAID" }, dueDate: { lt: todayStart } },
    paid: { status: "ISSUED", paymentStatus: "PAID" },
    cancelled: { status: "CANCELLED" },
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

  return prisma.invoice.findMany({
    where,
    orderBy: { issueDate: "desc" },
    take: 200,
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
      deliveryNote: { select: { id: true, deliveryNo: true } },
    },
  });
}

export async function getInvoice(id, scope) {
  const invoice = await prisma.invoice.findFirst({
    where: { id, ...scopeWhere(scope) },
    include: {
      lines: { orderBy: { lineNo: "asc" } },
      payments: { orderBy: { paidAt: "asc" }, include: { recordedBy: { select: { name: true } } } },
      customer: { select: { name: true, address: true, phone: true, email: true } },
      order: { select: { id: true, orderNo: true, salesRepUser: { select: { name: true } } } },
      deliveryNote: { select: { id: true, deliveryNo: true, deliveredAt: true, receivedByName: true } },
      createdBy: { select: { name: true } },
    },
  });
  if (!invoice) throw new BillingError("Invoice not found", 404);
  return invoice;
}

/**
 * Delivery and billing status of one order, for the order screens: its
 * notes, and (when `includeBilling`) its invoices with balances.
 */
export async function getOrderBillingSummary(orderId, scope, { includeBilling }) {
  const [notes, invoices] = await Promise.all([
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
  ]);
  return {
    deliveryNotes: notes.map(({ lines, ...n }) => ({ ...n, totalBags: lines.reduce((s, l) => s + Number(l.bags), 0) })),
    invoices,
  };
}
