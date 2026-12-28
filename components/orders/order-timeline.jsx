"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Ban,
  CheckCircle2,
  ChevronDown,
  Circle,
  Factory,
  FilePlus2,
  History,
  Loader2,
  Pencil,
  PlayCircle,
  Send,
  ThumbsDown,
  ThumbsUp,
  XCircle,
} from "lucide-react";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { toneClass } from "@/lib/status-tones";
import { BUSINESS_TIME_ZONE, formatBusinessShortDate, formatBusinessTime } from "@/lib/business-time";
import { FilterChips } from "@/components/shared/list-controls";

const ROLE_LABELS = { ADMIN: "Admin", MANAGER: "Manager", SALES: "Sales", FINANCE: "Finance", WAREHOUSE: "Warehouse", WORKER: "Worker" };

/** Icon and tone (lib/status-tones.js) per event type, so the kind of event reads at a glance. */
const EVENT_LOOK = {
  CREATED: { icon: FilePlus2, tone: "neutral" },
  EDITED: { icon: Pencil, tone: "neutral" },
  APPROVED: { icon: CheckCircle2, tone: "ready" },
  REJECTED: { icon: XCircle, tone: "danger" },
  QUOTE_SENT: { icon: Send, tone: "waiting" },
  CUSTOMER_APPROVED: { icon: ThumbsUp, tone: "success" },
  CUSTOMER_REJECTED: { icon: ThumbsDown, tone: "danger" },
  SENT_TO_PRODUCTION: { icon: Factory, tone: "progress" },
  CANCELLED: { icon: Ban, tone: "neutral" },
  ARCHIVED: { icon: Archive, tone: "neutral" },
  UNARCHIVED: { icon: ArchiveRestore, tone: "neutral" },
  QUANTITY_VARIANCE: { icon: AlertTriangle, tone: "attention" },
  STAGE_STARTED: { icon: PlayCircle, tone: "progress" },
  STAGE_COMPLETED: { icon: CheckCircle2, tone: "success" },
};
const DEFAULT_LOOK = { icon: Circle, tone: "neutral" };

/** Changes shown before "Show all" on an entry. */
const VISIBLE_CHANGES = 3;

const dayKeyFormat = new Intl.DateTimeFormat("en-CA", { timeZone: BUSINESS_TIME_ZONE });
const dayKey = (date) => dayKeyFormat.format(new Date(date));

function dayLabel(key, now) {
  if (key === dayKey(now)) return "Today";
  if (key === dayKey(new Date(now.getTime() - 86400000))) return "Yesterday";
  return formatBusinessShortDate(new Date(`${key}T12:00:00`), now);
}

/** Consecutive events on the same business day, newest first. */
function groupByDay(events) {
  const groups = [];
  for (const ev of events) {
    const key = dayKey(ev.createdAt);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.events.push(ev);
    else groups.push({ key, events: [ev] });
  }
  return groups;
}

function ChangeList({ changes }) {
  const [open, setOpen] = useState(false);
  const shown = open ? changes : changes.slice(0, VISIBLE_CHANGES);
  const hidden = changes.length - shown.length;
  return (
    <div className="mt-1.5 rounded-md border bg-muted/30 px-2.5 py-1.5">
      <dl className="grid grid-cols-[minmax(0,auto)_1fr] gap-x-3 gap-y-0.5 text-[11px]">
        {shown.map((c, i) => (
          <div key={i} className="contents">
            <dt className="text-muted-foreground">{c.label}</dt>
            <dd className="min-w-0">
              {c.from != null && (
                <>
                  <span className="text-muted-foreground line-through decoration-muted-foreground/50">{c.from}</span>
                  <span className="mx-1 text-muted-foreground">→</span>
                </>
              )}
              <span className="font-medium text-foreground">{c.to}</span>
            </dd>
          </div>
        ))}
      </dl>
      {changes.length > VISIBLE_CHANGES && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
        >
          {open ? "Show less" : `Show ${hidden} more`}
          <ChevronDown className={cn("h-3 w-3 transition-transform", open && "rotate-180")} />
        </button>
      )}
    </div>
  );
}

function TimelineEntry({ ev, last }) {
  const look = EVENT_LOOK[ev.type] ?? DEFAULT_LOOK;
  const Icon = look.icon;
  const changes = Array.isArray(ev.changes) ? ev.changes : [];
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      {!last && <span aria-hidden className="absolute left-3.5 top-8 bottom-0 w-px -translate-x-1/2 bg-border" />}
      <span className={cn("relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border", toneClass(look.tone))}>
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-medium leading-snug">{ev.summary}</p>
          <time className="shrink-0 pt-px text-[11px] tabular-nums text-muted-foreground">
            {formatBusinessTime(new Date(ev.createdAt))}
          </time>
        </div>
        <p className="text-xs text-muted-foreground">
          {ev.actor ? `${ev.actor.name} · ${ROLE_LABELS[ev.actor.role] || ev.actor.role}` : "System"}
          {Array.isArray(ev.details) && ev.details.length > 0 && ` · ${ev.details.join(" · ")}`}
        </p>
        {ev.remarks && (
          <p className="mt-1.5 border-l-2 border-primary/40 pl-2 text-xs text-foreground">{ev.remarks}</p>
        )}
        {changes.length > 0 && <ChangeList changes={changes} />}
      </div>
    </li>
  );
}

/**
 * An order's history, grouped by day: what happened, who did it, when, why
 * (their remarks) and, for edits, which values changed — plus production
 * stages as they start and finish. Filter between order and production
 * activity. Loaded when shown, and again whenever `refreshKey` changes.
 * `listClassName` sizes the list (it scrolls within a dialog by default).
 */
export function OrderTimeline({ orderId, refreshKey, title = "Order Timeline", listClassName = "max-h-96" }) {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all"); // "all" | "order" | "stage"

  useEffect(() => {
    let cancelled = false;
    setError("");
    api
      .get(`/orders/${orderId}/timeline`)
      .then(({ data }) => !cancelled && setEvents(data.events || []))
      .catch((e) => !cancelled && setError(getApiErrorMessage(e, "Couldn't load the timeline")));
    return () => {
      cancelled = true;
    };
  }, [orderId, refreshKey]);

  const counts = useMemo(() => {
    const stage = (events || []).filter((e) => e.kind === "stage").length;
    return { all: (events || []).length, stage, order: (events || []).length - stage };
  }, [events]);
  const visible = (events || []).filter((e) => filter === "all" || e.kind === filter);
  const groups = groupByDay(visible);
  const now = new Date();

  return (
    <div className="space-y-2">
      {title && (
        <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
          <History className="h-3.5 w-3.5 text-primary" /> {title}
        </h4>
      )}
      {error ? (
        <p className="text-xs text-destructive border p-3 rounded">{error}</p>
      ) : events == null ? (
        <p className="text-xs text-muted-foreground flex items-center gap-2 border p-3 rounded">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading…
        </p>
      ) : events.length === 0 ? (
        <p className="text-xs text-muted-foreground italic border p-3 rounded">No history recorded for this order yet.</p>
      ) : (
        <>
          {counts.stage > 0 && counts.order > 0 && (
            <FilterChips
              value={filter}
              onChange={setFilter}
              label="Show activity"
              options={[
                { value: "all", label: "All", count: counts.all },
                { value: "order", label: "Order", count: counts.order },
                { value: "stage", label: "Production", count: counts.stage },
              ]}
            />
          )}
          <div className={cn("overflow-y-auto rounded-md border", listClassName)}>
            {groups.map((g) => (
              <section key={g.key}>
                <h5 className="sticky top-0 z-20 border-b bg-muted/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground backdrop-blur">
                  {dayLabel(g.key, now)}
                </h5>
                <ol className="px-3 py-3">
                  {g.events.map((ev, i) => (
                    <TimelineEntry key={ev.id} ev={ev} last={i === g.events.length - 1} />
                  ))}
                </ol>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
