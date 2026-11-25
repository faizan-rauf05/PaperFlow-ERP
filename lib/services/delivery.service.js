import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ACTIONS, writeAuditLog } from "@/lib/auditLog";
import { notifyRoles } from "@/lib/services/notification.service";
import { withDocumentNo } from "@/lib/services/document-number";
import { businessDateString, businessDateToInstant } from "@/lib/business-time";

const { Decimal } = Prisma;
const dec = (v) => new Decimal(v?.toString() ?? "0");

/** Interactive transactions here lock a row and read a little: allow for Neon latency. */
const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 };

export class DeliveryError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/** Delivery notes visible to a user: Sales only see their own orders'. */
function scopeWhere({ role, userId }) {
  return role === "SALES" ? { order: { salesRepId: userId } } : {};
}

const LINE_SELECT = {
  id: true,
  lineNo: true,
  heightCm: true,
  widthCm: true,
  baseCm: true,
  withHandle: true,
  colorCount: true,
  quantity: true,
  paperType: true,
  paperColor: true,
};

const AVAILABILITY_INCLUDE = {
  stages: {
    where: { stageType: { in: ["QUALITY_CHECK", "PACKING"] }, status: "COMPLETED" },
    select: { stageType: true, outputQty: true },
  },
  deliveryLines: {
    where: { deliveryNote: { status: { not: "CANCELLED" } } },
    select: { bags: true, cartons: true, deliveryNoteId: true },
  },
};

/**
 * What a line can still deliver: QC-passed bags (and packed cartons) minus
 * what its other non-cancelled notes already carry. Only once Packing is done.
 */
export function lineAvailability(line) {
  const qc = line.stages.find((s) => s.stageType === "QUALITY_CHECK");
  const packing = line.stages.find((s) => s.stageType === "PACKING");
  const passedBags = dec(qc?.outputQty);
  const packedCartons = packing ? Number(packing.outputQty || 0) : 0;
  const deliveredBags = line.deliveryLines.reduce((sum, d) => sum.add(dec(d.bags)), dec(0));
  const deliveredCartons = line.deliveryLines.reduce((sum, d) => sum + (d.cartons || 0), 0);
  const remainingBags = Decimal.max(passedBags.sub(deliveredBags), 0);
  return {
    isPacked: Boolean(packing),
    passedBags: passedBags.toNumber(),
    deliveredBags: deliveredBags.toNumber(),
    remainingBags: packing ? remainingBags.toNumber() : 0,
    packedCartons,
    remainingCartons: Math.max(packedCartons - deliveredCartons, 0),
  };
}

function toLineSummary(line) {
  const { stages, deliveryLines, ...rest } = line;
  return { ...rest, ...lineAvailability(line) };
}

/** Orders with at least one packed line that still has bags to deliver. */
export async function getDeliverableOrders() {
  const orders = await prisma.productionOrder.findMany({
    where: {
      isArchived: false,
      status: { not: "CANCELLED" },
      lines: { some: { stages: { some: { stageType: "PACKING", status: "COMPLETED" } } } },
    },
    orderBy: { orderNo: "desc" },
    select: {
      id: true,
      orderNo: true,
      deliveryDate: true,
      customer: { select: { id: true, name: true, address: true, phone: true } },
      lines: { orderBy: { lineNo: "asc" }, select: { ...LINE_SELECT, ...AVAILABILITY_INCLUDE } },
    },
  });
  return orders
    .map((order) => ({ ...order, lines: order.lines.map(toLineSummary) }))
    .filter((order) => order.lines.some((l) => l.remainingBags > 0));
}

export async function createDeliveryNote(input, userId) {
  const requested = input.lines.filter((l) => (l.bags ?? 0) > 0);

  const note = await withDocumentNo("deliveryNote", "deliveryNo", "DN", (deliveryNo) =>
    prisma.$transaction(async (tx) => {
      // Serialize notes for the same order so two at once can't over-deliver.
      const locked = await tx.$queryRaw`SELECT id FROM "ProductionOrder" WHERE id = ${input.orderId} FOR UPDATE`;
      if (locked.length === 0) throw new DeliveryError("Order not found", 404);

      const order = await tx.productionOrder.findUnique({
        where: { id: input.orderId },
        select: {
          status: true,
          isArchived: true,
          lines: { select: { id: true, lineNo: true, ...AVAILABILITY_INCLUDE } },
        },
      });
      if (order.status === "CANCELLED" || order.isArchived) {
        throw new DeliveryError("This order is cancelled or archived");
      }

      const byId = new Map(order.lines.map((l) => [l.id, l]));
      for (const req of requested) {
        const line = byId.get(req.orderLineId);
        if (!line) throw new DeliveryError("A line doesn't belong to this order");
        const avail = lineAvailability(line);
        if (!avail.isPacked) throw new DeliveryError(`Line ${line.lineNo} hasn't finished packing yet`);
        if (req.bags > avail.remainingBags) {
          throw new DeliveryError(
            `Line ${line.lineNo}: only ${avail.remainingBags.toLocaleString("en-US")} bags left to deliver`,
          );
        }
      }

      return tx.deliveryNote.create({
        data: {
          deliveryNo,
          orderId: input.orderId,
          driverName: input.driverName ?? null,
          vehicleNo: input.vehicleNo ?? null,
          notes: input.notes ?? null,
          createdById: userId,
          lines: {
            create: requested.map((l) => ({
              orderLineId: l.orderLineId,
              bags: dec(l.bags),
              cartons: l.cartons ?? null,
            })),
          },
        },
        select: { id: true, deliveryNo: true },
      });
    }, TX_OPTIONS),
  );

  await writeAuditLog({
    userId,
    action: ACTIONS.DELIVERY_NOTE_CREATED,
    model: "DeliveryNote",
    recordId: note.id,
    newValue: {
      orderId: input.orderId,
      deliveryNo: note.deliveryNo,
      lines: requested.map(({ orderLineId, bags, cartons }) => ({ orderLineId, bags, cartons: cartons ?? null })),
    },
  });
  return note;
}

export async function markDelivered(id, input, userId) {
  if (input.deliveredOn > businessDateString()) throw new DeliveryError("The delivery date can't be in the future");

  const { count } = await prisma.deliveryNote.updateMany({
    where: { id, status: "PENDING" },
    data: {
      status: "DELIVERED",
      deliveredAt: businessDateToInstant(input.deliveredOn),
      receivedByName: input.receivedByName,
      proofUrls: input.proofUrls,
      deliveredById: userId,
    },
  });
  if (count === 0) throw new DeliveryError("Only a note that is out for delivery can be marked delivered");

  const note = await prisma.deliveryNote.findUnique({
    where: { id },
    select: { id: true, deliveryNo: true, orderId: true, order: { select: { orderNo: true, customer: { select: { name: true } } } } },
  });
  await Promise.all([
    writeAuditLog({
      userId,
      action: ACTIONS.DELIVERY_NOTE_DELIVERED,
      model: "DeliveryNote",
      recordId: id,
      newValue: { orderId: note.orderId, deliveryNo: note.deliveryNo, receivedByName: input.receivedByName, deliveredOn: input.deliveredOn },
    }),
    ...["FINANCE", "ADMIN"].map((role) =>
      notifyRoles([role], {
        type: "DELIVERY_READY_TO_INVOICE",
        title: "Delivery ready to invoice",
        message: `${note.deliveryNo} for ${note.order.orderNo} (${note.order.customer?.name ?? "customer"}) was delivered.`,
        link: `/dashboard/${role.toLowerCase()}/invoices?tab=ready`,
        entityType: "DeliveryNote",
        entityId: id,
      }).catch((e) => console.error("notify DELIVERY_READY_TO_INVOICE failed", e)),
    ),
  ]);
  return note;
}

export async function cancelDeliveryNote(id, reason, userId) {
  const { count } = await prisma.deliveryNote.updateMany({
    where: { id, status: { not: "CANCELLED" }, invoiced: false },
    data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason },
  });
  if (count === 0) {
    throw new DeliveryError("This note is already cancelled or has an invoice — cancel the invoice first");
  }
  const note = await prisma.deliveryNote.findUnique({ where: { id }, select: { orderId: true, deliveryNo: true } });
  await writeAuditLog({
    userId,
    action: ACTIONS.DELIVERY_NOTE_CANCELLED,
    model: "DeliveryNote",
    recordId: id,
    newValue: { orderId: note.orderId, deliveryNo: note.deliveryNo, reason },
  });
}

/** Notes for lists. `filter.status` / `filter.toInvoice` / `filter.orderId` narrow it. */
export async function listDeliveryNotes(filter, scope) {
  const where = {
    ...scopeWhere(scope),
    ...(filter.status ? { status: filter.status } : {}),
    ...(filter.orderId ? { orderId: filter.orderId } : {}),
    ...(filter.toInvoice ? { status: "DELIVERED", invoiced: false } : {}),
    ...(filter.search
      ? {
          OR: [
            { deliveryNo: { contains: filter.search, mode: "insensitive" } },
            { order: { orderNo: { contains: filter.search, mode: "insensitive" } } },
            { order: { customer: { name: { contains: filter.search, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };
  const notes = await prisma.deliveryNote.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      deliveryNo: true,
      status: true,
      invoiced: true,
      createdAt: true,
      deliveredAt: true,
      receivedByName: true,
      order: { select: { id: true, orderNo: true, customer: { select: { name: true } } } },
      lines: { select: { bags: true, cartons: true } },
    },
  });
  return notes.map(({ lines, ...note }) => ({
    ...note,
    totalBags: lines.reduce((sum, l) => sum + Number(l.bags), 0),
    totalCartons: lines.reduce((sum, l) => sum + (l.cartons || 0), 0),
    lineCount: lines.length,
  }));
}

/**
 * One note with its lines. `includeBilling` adds its invoices (amounts) —
 * only for roles that may see prices.
 */
export async function getDeliveryNote(id, scope, { includeBilling = false } = {}) {
  const note = await prisma.deliveryNote.findFirst({
    where: { id, ...scopeWhere(scope) },
    include: {
      order: {
        select: {
          id: true,
          orderNo: true,
          deliveryDate: true,
          customer: { select: { name: true, address: true, phone: true } },
        },
      },
      lines: {
        orderBy: { orderLine: { lineNo: "asc" } },
        include: { orderLine: { select: LINE_SELECT } },
      },
      createdBy: { select: { name: true } },
      deliveredBy: { select: { name: true } },
      ...(includeBilling
        ? {
            invoices: {
              orderBy: { createdAt: "desc" },
              select: { id: true, invoiceNo: true, status: true, paymentStatus: true, total: true, amountPaid: true, dueDate: true },
            },
          }
        : {}),
    },
  });
  if (!note) throw new DeliveryError("Delivery note not found", 404);
  return note;
}
