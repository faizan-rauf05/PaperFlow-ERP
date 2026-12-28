import { prisma } from "@/lib/prisma";
import { HANDLE_LABELS } from "@/lib/order-labels";
import { getStageLabel } from "@/lib/production-constants";
import { currentLineTotal, currentUnitPrice } from "@/lib/order-line-price";

/**
 * The order timeline: one row per thing that happened to an order — what
 * changed, who did it, when, and why (remarks). Written by the order workflow
 * as it goes; read by the Timeline panel on the order screens.
 */

export const ORDER_EVENT_TYPES = {
  CREATED: "CREATED",
  EDITED: "EDITED",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  QUOTE_SENT: "QUOTE_SENT",
  CUSTOMER_APPROVED: "CUSTOMER_APPROVED",
  CUSTOMER_REJECTED: "CUSTOMER_REJECTED",
  SENT_TO_PRODUCTION: "SENT_TO_PRODUCTION",
  CANCELLED: "CANCELLED",
  ARCHIVED: "ARCHIVED",
  UNARCHIVED: "UNARCHIVED",
  QUANTITY_VARIANCE: "QUANTITY_VARIANCE",
};

/**
 * Adds one entry to an order's timeline. Best-effort when called outside a
 * transaction (a failed log must never fail the action it describes); pass
 * `db` (a transaction client) to make it part of that transaction instead.
 */
export async function recordOrderEvent({ orderId, actorId, type, summary, remarks, changes }, db = null) {
  const data = {
    orderId,
    actorId: actorId || null,
    type,
    summary,
    remarks: remarks?.trim() || null,
    changes: changes?.length ? changes : undefined,
  };
  if (db) return db.orderEvent.create({ data });
  try {
    return await prisma.orderEvent.create({ data });
  } catch (error) {
    console.error("Failed to record order event:", error);
    return null;
  }
}

const qty = (v, unit) => (v == null ? null : `${Number(v).toLocaleString("en-US")}${unit ? ` ${unit.toLowerCase()}` : ""}`);

/** "2h 30m" / "45m" between two instants, or null. */
function elapsed(from, to) {
  const min = Math.round((new Date(to) - new Date(from)) / 60000);
  if (!(min > 0)) return null;
  const h = Math.floor(min / 60);
  return h > 0 ? `${h}h ${min % 60}m` : `${min}m`;
}

/**
 * Production stages as timeline entries — one per stage that has started,
 * placed at its latest moment (finished, else started). Read from the stages
 * themselves, so they always match the production screens.
 */
function stageTimelineEntries(stages) {
  return stages.map((stage) => {
    const label = `Line ${stage.orderLine.lineNo} · ${getStageLabel(stage.stageType)}`;
    const done = Boolean(stage.completedAt);
    const output = done ? qty(stage.outputQty, stage.outputUnit) : null;
    const waste = done && Number(stage.wasteQty) > 0 ? qty(stage.wasteQty, stage.outputUnit) : null;
    const took = done && stage.startedAt ? elapsed(stage.startedAt, stage.completedAt) : null;
    return {
      id: `stage-${stage.id}`,
      kind: "stage",
      type: done ? "STAGE_COMPLETED" : "STAGE_STARTED",
      summary: done ? `${label} completed` : `${label} started`,
      remarks: stage.remarks || null,
      details: [took && `Took ${took}`, output && `Output ${output}`, waste && `Waste ${waste}`].filter(Boolean),
      actor: stage.worker ?? null,
      createdAt: stage.completedAt ?? stage.startedAt,
    };
  });
}

/** The order's history — its events plus production stage activity — newest first. */
export async function getOrderTimeline(orderId) {
  const [events, stages] = await Promise.all([
    prisma.orderEvent.findMany({
      where: { orderId },
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { id: true, name: true, role: true } } },
    }),
    prisma.productionStage.findMany({
      where: { orderId, OR: [{ startedAt: { not: null } }, { completedAt: { not: null } }] },
      select: {
        id: true,
        stageType: true,
        startedAt: true,
        completedAt: true,
        outputQty: true,
        outputUnit: true,
        wasteQty: true,
        remarks: true,
        orderLine: { select: { lineNo: true } },
        worker: { select: { id: true, name: true, role: true } },
      },
    }),
  ]);
  return [...events.map((e) => ({ ...e, kind: "order" })), ...stageTimelineEntries(stages)].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  );
}

const num = (v) => (v == null || v === "" ? null : Number(v));
const text = (v) => (v == null || v === "" ? "—" : String(v));
const kwd = (v) => (v == null ? "—" : `${Number(v).toFixed(3)} KWD`);
/** Equal as numbers when both are numeric (Decimals, "40", 40), else as plain values. */
function sameValue(a, b) {
  const x = num(a);
  const y = num(b);
  if (x != null && y != null && !Number.isNaN(x) && !Number.isNaN(y)) return x === y;
  return (a ?? null) === (b ?? null);
}
const day = (v) => (v ? new Date(v).toISOString().slice(0, 10) : "—");

const PAPER_LABELS = { VIRGIN: "Virgin", RECYCLED: "Recycled", WHITE: "White", BROWN: "Brown" };
const paperLabel = (v) => PAPER_LABELS[v] || text(v);

/** Line fields compared on an edit: [key, label, format]. */
const LINE_FIELDS = [
  ["heightCm", "height (cm)", (v) => text(num(v))],
  ["widthCm", "width (cm)", (v) => text(num(v))],
  ["baseCm", "base (cm)", (v) => text(num(v))],
  ["quantity", "quantity", (v) => text(num(v))],
  ["paperType", "paper type", paperLabel],
  ["paperColor", "paper color", paperLabel],
  ["paperGsm", "paper GSM", (v) => text(num(v))],
  ["colorCount", "print colors", (v) => text(num(v))],
  ["handleType", "handle", (v) => HANDLE_LABELS[v] || text(v)],
  ["unitPrice", "unit price", (v) => kwd(v)],
  ["lineTotal", "line total", (v) => kwd(v)],
  ["clicheCharge", "cliché price", (v) => kwd(v)],
  ["clicheDiscount", "cliché discount", (v) => kwd(v)],
];

/**
 * What an edit changed, as [{ label, from, to }] — the order's own fields,
 * then each line (matched by line number) field by field. `before` is the
 * saved order with its lines; `after` is the new header values plus
 * formatOrderLineData rows.
 */
export function describeOrderChanges(before, after) {
  const changes = [];
  const push = (label, from, to) => {
    if (String(from) !== String(to)) changes.push({ label, from: String(from), to: String(to) });
  };

  push("Customer", before.customerLabel ?? before.customerId, after.customerLabel ?? after.customerId);
  push("Priority", text(before.priority), text(after.priority));
  push("Delivery date", day(before.deliveryDate), day(after.deliveryDate));
  push("Notes", text(before.notes), text(after.notes));
  push("Discount", kwd(before.discount ?? 0), kwd(after.discount ?? 0));
  push("Total", kwd(before.approvedTotal ?? before.proposedTotal ?? before.total), kwd(after.total));

  // Compare against each line's current price (an approver's price when set),
  // which is what the edit form started from.
  const oldByNo = new Map(
    (before.lines || []).map((l) => [l.lineNo, { ...l, unitPrice: currentUnitPrice(l), lineTotal: currentLineTotal(l) }]),
  );
  const newByNo = new Map((after.lines || []).map((l) => [l.lineNo, l]));
  for (const [lineNo, line] of newByNo) {
    const old = oldByNo.get(lineNo);
    if (!old) {
      changes.push({ label: `Line ${lineNo}`, from: "—", to: "added" });
      continue;
    }
    for (const [key, label, fmt] of LINE_FIELDS) {
      const a = old[key];
      const b = line[key];
      const same = sameValue(a, b);
      if (!same) changes.push({ label: `Line ${lineNo} ${label}`, from: fmt(a), to: fmt(b) });
    }
  }
  for (const lineNo of oldByNo.keys()) {
    if (!newByNo.has(lineNo)) changes.push({ label: `Line ${lineNo}`, from: "present", to: "removed" });
  }
  return changes;
}
