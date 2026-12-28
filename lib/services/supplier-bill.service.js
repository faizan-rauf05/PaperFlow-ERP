import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ACTIONS, writeAuditLog } from "@/lib/auditLog";
import { businessDateString, businessDateToInstant, getBusinessPeriods } from "@/lib/business-time";
import { formatMoney } from "@/lib/supplier-billing";

/**
 * Supplier bills (what we owe) and their payments (what we paid). A bill is in
 * the supplier's currency and so are its payments; a bill covers one or more
 * stock receipts (deliveries), which Finance links to it.
 */

const { Decimal } = Prisma;
const dec = (v) => new Decimal(v?.toString() ?? "0");
const fils = (d) => d.toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 };
const toDate = (ymd) => (ymd ? new Date(`${ymd}T00:00:00.000Z`) : null);

export class SupplierBillError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function paymentStatusFor(paid, total) {
  if (paid.lte(0)) return "UNPAID";
  return paid.gte(total) ? "PAID" : "PARTLY_PAID";
}

const RECEIPT_SELECT = {
  id: true,
  receivedAt: true,
  quantity: true,
  location: true,
  batchNo: true,
  supplierInvoiceNo: true,
  supplierInvoiceDate: true,
  costCurrency: true,
  totalCostKwd: true,
  billId: true,
  material: { select: { id: true, name: true, code: true, unit: true, materialType: true, supplierId: true } },
};

// ── Bills ────────────────────────────────────────────────────────────────────

/** Deliveries from a supplier not on any bill yet (plus those already on `billId`, when editing). */
export async function listBillableReceipts(supplierId, billId) {
  if (!supplierId) return [];
  return prisma.stockReceipt.findMany({
    where: {
      material: { supplierId },
      OR: [{ billId: null }, ...(billId ? [{ billId }] : [])],
    },
    select: RECEIPT_SELECT,
    orderBy: [{ receivedAt: "desc" }, { createdAt: "desc" }],
    take: 500,
  });
}

/** The receipts to attach: must exist, belong to the supplier and not be on another bill. */
async function loadReceiptsToLink(tx, receiptIds, supplierId, billId = null) {
  const ids = [...new Set(receiptIds)];
  if (ids.length === 0) return [];
  const receipts = await tx.stockReceipt.findMany({
    where: { id: { in: ids } },
    select: { id: true, billId: true, material: { select: { supplierId: true } } },
  });
  if (receipts.length !== ids.length) throw new SupplierBillError("One of the selected deliveries no longer exists");
  for (const r of receipts) {
    if (r.material.supplierId !== supplierId) throw new SupplierBillError("A selected delivery is from a different supplier");
    if (r.billId && r.billId !== billId) throw new SupplierBillError("A selected delivery is already on another bill");
  }
  return ids;
}

function uniqueBillNo(error) {
  if (error?.code === "P2002") return new SupplierBillError("This supplier already has a bill with that number", 409);
  return null;
}

export async function createBill(input, userId) {
  const supplier = await prisma.supplier.findUnique({ where: { id: input.supplierId }, select: { id: true, name: true } });
  if (!supplier) throw new SupplierBillError("Supplier not found", 404);

  let bill;
  try {
    bill = await prisma.$transaction(async (tx) => {
      const ids = await loadReceiptsToLink(tx, input.receiptIds, supplier.id);
      const created = await tx.supplierBill.create({
        data: {
          billNo: input.billNo,
          supplierId: supplier.id,
          billDate: toDate(input.billDate),
          dueDate: toDate(input.dueDate),
          currency: input.currency,
          total: fils(dec(input.total)),
          attachmentUrls: input.attachmentUrls,
          notes: input.notes ?? null,
          createdById: userId,
        },
        select: { id: true },
      });
      if (ids.length) await tx.stockReceipt.updateMany({ where: { id: { in: ids } }, data: { billId: created.id } });
      return created;
    }, TX_OPTIONS);
  } catch (error) {
    throw uniqueBillNo(error) || error;
  }

  await writeAuditLog({
    userId,
    action: ACTIONS.SUPPLIER_BILL_CREATED,
    model: "SupplierBill",
    recordId: bill.id,
    newValue: { billNo: input.billNo, supplier: supplier.name, total: Number(input.total), currency: input.currency, deliveries: input.receiptIds.length },
  });
  return getBill(bill.id);
}

/** Corrects a bill's details, total and linked deliveries. The total can't go below what's been paid. */
export async function updateBill(id, input, userId) {
  const existing = await prisma.supplierBill.findUnique({
    where: { id },
    select: { id: true, billNo: true, supplierId: true, currency: true, total: true, amountPaid: true, payments: { select: { id: true } } },
  });
  if (!existing) throw new SupplierBillError("Bill not found", 404);
  if (input.supplierId !== existing.supplierId) throw new SupplierBillError("A bill can't be moved to another supplier — delete it and enter it again");
  if (input.currency !== existing.currency && existing.payments.length > 0) {
    throw new SupplierBillError("The currency can't change once payments have been recorded");
  }
  if (fils(dec(input.total)).lt(dec(existing.amountPaid))) {
    throw new SupplierBillError(`${formatMoney(existing.amountPaid, existing.currency)} has already been paid — the total can't be less`);
  }

  try {
    await prisma.$transaction(async (tx) => {
      const ids = await loadReceiptsToLink(tx, input.receiptIds, existing.supplierId, id);
      const total = fils(dec(input.total));
      await tx.supplierBill.update({
        where: { id },
        data: {
          billNo: input.billNo,
          billDate: toDate(input.billDate),
          dueDate: toDate(input.dueDate),
          currency: input.currency,
          total,
          attachmentUrls: input.attachmentUrls,
          notes: input.notes ?? null,
          paymentStatus: paymentStatusFor(dec(existing.amountPaid), total),
        },
      });
      await tx.stockReceipt.updateMany({ where: { billId: id, id: { notIn: ids } }, data: { billId: null } });
      if (ids.length) await tx.stockReceipt.updateMany({ where: { id: { in: ids } }, data: { billId: id } });
    }, TX_OPTIONS);
  } catch (error) {
    throw uniqueBillNo(error) || error;
  }

  await writeAuditLog({
    userId,
    action: ACTIONS.SUPPLIER_BILL_UPDATED,
    model: "SupplierBill",
    recordId: id,
    oldValue: { billNo: existing.billNo, total: Number(existing.total) },
    newValue: { billNo: input.billNo, total: Number(input.total), currency: input.currency, deliveries: input.receiptIds.length },
  });
  return getBill(id);
}

/** A bill entered by mistake — only while nothing has been paid on it. Its deliveries become unbilled again. */
export async function deleteBill(id, userId) {
  const existing = await prisma.supplierBill.findUnique({
    where: { id },
    select: { billNo: true, total: true, currency: true, supplier: { select: { name: true } }, _count: { select: { payments: true } } },
  });
  if (!existing) throw new SupplierBillError("Bill not found", 404);
  if (existing._count.payments > 0) throw new SupplierBillError("This bill has payments — delete them first (only if they were recorded by mistake)", 409);

  await prisma.supplierBill.delete({ where: { id } }); // deliveries are released (billId → null)
  await writeAuditLog({
    userId,
    action: ACTIONS.SUPPLIER_BILL_DELETED,
    model: "SupplierBill",
    recordId: id,
    oldValue: { billNo: existing.billNo, supplier: existing.supplier.name, total: Number(existing.total), currency: existing.currency },
  });
}

/** One bill with its supplier, linked deliveries and payments. */
export async function getBill(id) {
  const bill = await prisma.supplierBill.findUnique({
    where: { id },
    include: {
      supplier: { select: { id: true, name: true, contactPerson: true, contactNumber: true } },
      createdBy: { select: { id: true, name: true } },
      receipts: { select: RECEIPT_SELECT, orderBy: { receivedAt: "asc" } },
      payments: { orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }], include: { recordedBy: { select: { id: true, name: true } } } },
    },
  });
  if (!bill) throw new SupplierBillError("Bill not found", 404);
  return bill;
}

/**
 * Bills for lists. `filter.state`: "open" (not fully paid), "overdue", "paid";
 * plus `supplierId` / `search`.
 */
export async function listBills(filter = {}, paging) {
  const { todayStart } = getBusinessPeriods();
  const stateWhere =
    {
      open: { paymentStatus: { not: "PAID" } },
      overdue: { paymentStatus: { not: "PAID" }, dueDate: { lt: todayStart } },
      paid: { paymentStatus: "PAID" },
    }[filter.state] ?? {};

  const where = {
    ...stateWhere,
    ...(filter.supplierId ? { supplierId: filter.supplierId } : {}),
    ...(filter.search
      ? {
          OR: [
            { billNo: { contains: filter.search, mode: "insensitive" } },
            { supplier: { name: { contains: filter.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [bills, total] = await Promise.all([
    prisma.supplierBill.findMany({
    where,
    orderBy: [{ billDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    skip: paging.skip,
    take: paging.take,
    select: {
      id: true,
      billNo: true,
      billDate: true,
      dueDate: true,
      currency: true,
      total: true,
      amountPaid: true,
      paymentStatus: true,
      supplier: { select: { id: true, name: true } },
      _count: { select: { receipts: true } },
    },
    }),
    prisma.supplierBill.count({ where }),
  ]);
  return { bills, total };
}

/**
 * What we owe each supplier, per currency, plus the part that's overdue and
 * the deliveries received but not billed yet. Only suppliers with something
 * owed or unbilled are listed.
 */
export async function supplierBalances() {
  const { todayStart } = getBusinessPeriods();
  const [openBills, unbilled] = await Promise.all([
    prisma.supplierBill.findMany({
      where: { paymentStatus: { not: "PAID" } },
      select: { supplierId: true, currency: true, total: true, amountPaid: true, dueDate: true, supplier: { select: { name: true } } },
    }),
    prisma.stockReceipt.findMany({
      where: { billId: null },
      select: { totalCostKwd: true, material: { select: { supplierId: true, supplier: { select: { name: true } } } } },
    }),
  ]);

  const rows = new Map();
  const row = (supplierId, name) => {
    if (!rows.has(supplierId)) rows.set(supplierId, { supplierId, name, owed: {}, overdue: {}, openBills: 0, unbilledCount: 0, unbilledValueKwd: 0 });
    return rows.get(supplierId);
  };

  for (const b of openBills) {
    const r = row(b.supplierId, b.supplier.name);
    const balance = dec(b.total).sub(dec(b.amountPaid));
    r.owed[b.currency] = Number(dec(r.owed[b.currency] ?? 0).add(balance));
    if (b.dueDate && new Date(b.dueDate) < todayStart) r.overdue[b.currency] = Number(dec(r.overdue[b.currency] ?? 0).add(balance));
    r.openBills += 1;
  }
  for (const u of unbilled) {
    const r = row(u.material.supplierId, u.material.supplier.name);
    r.unbilledCount += 1;
    r.unbilledValueKwd = Number(dec(r.unbilledValueKwd).add(dec(u.totalCostKwd)));
  }

  const suppliers = [...rows.values()].sort((a, b) => a.name.localeCompare(b.name));
  const totals = { owed: {}, overdue: {}, unbilledCount: 0, unbilledValueKwd: 0 };
  for (const s of suppliers) {
    for (const [c, v] of Object.entries(s.owed)) totals.owed[c] = Number(dec(totals.owed[c] ?? 0).add(v));
    for (const [c, v] of Object.entries(s.overdue)) totals.overdue[c] = Number(dec(totals.overdue[c] ?? 0).add(v));
    totals.unbilledCount += s.unbilledCount;
    totals.unbilledValueKwd = Number(dec(totals.unbilledValueKwd).add(s.unbilledValueKwd));
  }
  return { suppliers, totals };
}

// ── Payments ─────────────────────────────────────────────────────────────────

/** Locks the bill row so concurrent payments can't both pass the balance check. */
async function lockBill(tx, id) {
  const rows = await tx.$queryRaw`SELECT id FROM "SupplierBill" WHERE id = ${id} FOR UPDATE`;
  if (rows.length === 0) throw new SupplierBillError("Bill not found", 404);
  return tx.supplierBill.findUnique({
    where: { id },
    select: { id: true, billNo: true, currency: true, total: true, amountPaid: true, supplier: { select: { name: true } } },
  });
}

export async function recordPayment(billId, input, userId) {
  if (input.paidOn > businessDateString()) throw new SupplierBillError("The payment date can't be in the future");
  const amount = fils(dec(input.amount));

  const { bill, payment } = await prisma.$transaction(async (tx) => {
    const bill = await lockBill(tx, billId);
    const balance = dec(bill.total).sub(dec(bill.amountPaid));
    if (balance.lte(0)) throw new SupplierBillError("This bill is already paid in full");
    if (amount.gt(balance)) throw new SupplierBillError(`The balance is ${formatMoney(balance, bill.currency)} — the payment can't be more`);

    const payment = await tx.supplierPayment.create({
      data: {
        billId,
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
    const paid = dec(bill.amountPaid).add(amount);
    await tx.supplierBill.update({ where: { id: billId }, data: { amountPaid: paid, paymentStatus: paymentStatusFor(paid, dec(bill.total)) } });
    return { bill, payment };
  }, TX_OPTIONS);

  await writeAuditLog({
    userId,
    action: ACTIONS.SUPPLIER_PAYMENT_RECORDED,
    model: "SupplierBill",
    recordId: billId,
    newValue: { billNo: bill.billNo, supplier: bill.supplier.name, paymentId: payment.id, amount: Number(amount), currency: bill.currency, method: input.method },
  });
  return payment;
}

export async function deletePayment(billId, paymentId, userId) {
  const { bill, removed } = await prisma.$transaction(async (tx) => {
    const bill = await lockBill(tx, billId);
    const removed = await tx.supplierPayment.findFirst({ where: { id: paymentId, billId }, select: { amount: true, method: true } });
    if (!removed) throw new SupplierBillError("Payment not found", 404);
    await tx.supplierPayment.delete({ where: { id: paymentId } });
    const paid = Decimal.max(dec(bill.amountPaid).sub(dec(removed.amount)), 0);
    await tx.supplierBill.update({ where: { id: billId }, data: { amountPaid: paid, paymentStatus: paymentStatusFor(paid, dec(bill.total)) } });
    return { bill, removed };
  }, TX_OPTIONS);

  await writeAuditLog({
    userId,
    action: ACTIONS.SUPPLIER_PAYMENT_DELETED,
    model: "SupplierBill",
    recordId: billId,
    oldValue: { paymentId, amount: Number(removed.amount), currency: bill.currency, method: removed.method },
    newValue: { billNo: bill.billNo },
  });
}
