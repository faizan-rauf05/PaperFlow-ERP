import { prisma } from "@/lib/prisma";
import { notifyRoles } from "@/lib/services/notification.service";
import { ORDER_EVENT_TYPES, recordOrderEvent } from "@/lib/services/order-events.service";
import { formatPercent, quantityVariance } from "@/lib/order-quantity";

const fmt = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });

/**
 * Called when a line's final quality check is recorded: if the bags that
 * passed are more than 15% away from the ordered quantity, tell the managers
 * and admins and note it on the order's timeline. Never blocks anything.
 */
export async function warnIfQuantityOutOfTolerance({ orderId, orderNo, lineNo, ordered, passed, actorId }) {
  const { percent, level } = quantityVariance(ordered, passed);
  if (!level || level === "WITHIN") return;

  const direction = level === "SHORT" ? "short of" : "over";
  const summary = `Line ${lineNo}: ${fmt(passed)} bags passed quality check against ${fmt(ordered)} ordered (${formatPercent(percent)}) — ${direction} the 15% tolerance`;
  await Promise.all([
    recordOrderEvent({ orderId, actorId, type: ORDER_EVENT_TYPES.QUANTITY_VARIANCE, summary }),
    notifyRoles(["ADMIN"], {
      type: "GENERIC",
      title: "Order quantity outside ±15%",
      message: `${orderNo} — ${summary}.`,
      link: `/dashboard/admin/production/${orderId}`,
      entityType: "ProductionOrder",
      entityId: orderId,
    }),
    notifyRoles(["MANAGER"], {
      type: "GENERIC",
      title: "Order quantity outside ±15%",
      message: `${orderNo} — ${summary}.`,
      link: `/dashboard/manager/production/${orderId}`,
      entityType: "ProductionOrder",
      entityId: orderId,
    }),
  ]);
}

/** Per line: ordered, passed quality check, delivered, and how the passed quantity sits against ±15%. */
export async function getOrderQuantities(orderId) {
  const lines = await prisma.orderLine.findMany({
    where: { orderId },
    orderBy: { lineNo: "asc" },
    select: {
      id: true,
      lineNo: true,
      quantity: true,
      plannedQty: true,
      stages: { where: { stageType: "QUALITY_CHECK", status: "COMPLETED" }, select: { outputQty: true } },
      deliveryLines: { where: { deliveryNote: { status: "DELIVERED" } }, select: { bags: true } },
    },
  });
  return lines.map((l) => {
    const ordered = Number(l.quantity ?? l.plannedQty ?? 0);
    const passed = l.stages[0] ? Number(l.stages[0].outputQty ?? 0) : null;
    const delivered = l.deliveryLines.reduce((sum, d) => sum + Number(d.bags), 0);
    return { lineId: l.id, lineNo: l.lineNo, ordered, passed, delivered, ...quantityVariance(ordered, passed) };
  });
}
