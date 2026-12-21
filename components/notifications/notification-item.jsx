import {
  AlertTriangle,
  Banknote,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Factory,
  PackageCheck,
  Receipt,
  Truck,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Icon and tint per notification type, so a glance says what kind of news it is. */
const TYPE_META = {
  ORDER_PENDING_APPROVAL: { icon: ClipboardCheck, tone: "text-amber-600 bg-amber-500/15" },
  ORDER_APPROVED: { icon: CheckCircle2, tone: "text-emerald-600 bg-emerald-500/15" },
  ORDER_REJECTED: { icon: XCircle, tone: "text-destructive bg-destructive/10" },
  CUSTOMER_APPROVAL_RECORDED: { icon: CheckCircle2, tone: "text-teal-600 bg-teal-500/15" },
  ORDER_READY_FOR_WORK: { icon: Factory, tone: "text-blue-600 bg-blue-500/15" },
  ORDER_AWAITING_MATERIALS: { icon: PackageCheck, tone: "text-orange-600 bg-orange-500/15" },
  STOCK_TRANSFER_REQUIRED: { icon: Truck, tone: "text-indigo-600 bg-indigo-500/15" },
  STAGE_READY: { icon: Factory, tone: "text-purple-600 bg-purple-500/15" },
  MACHINE_DOWNTIME: { icon: AlertTriangle, tone: "text-destructive bg-destructive/10" },
  LOW_STOCK: { icon: AlertTriangle, tone: "text-amber-600 bg-amber-500/15" },
  ORDER_READY_TO_INVOICE: { icon: Receipt, tone: "text-primary bg-primary/10" },
  INVOICE_ISSUED: { icon: Receipt, tone: "text-primary bg-primary/10" },
  PAYMENT_RECORDED: { icon: Banknote, tone: "text-emerald-600 bg-emerald-500/15" },
  GENERIC: { icon: Bell, tone: "text-muted-foreground bg-muted" },
};

export function timeAgo(dateStr) {
  const sec = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} h ago`;
  const day = Math.floor(hr / 24);
  return `${day} day${day === 1 ? "" : "s"} ago`;
}

/** One notification: type icon, title, the full message (wraps), and how long ago. */
export function NotificationItem({ notification: n, className }) {
  const meta = TYPE_META[n.type] ?? TYPE_META.GENERIC;
  const Icon = meta.icon;
  return (
    <div className={cn("flex w-full items-start gap-3", className)}>
      <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full", meta.tone)}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className={cn("text-sm leading-snug", n.read ? "font-medium" : "font-semibold")}>{n.title}</p>
          {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
        </div>
        <p className="mt-0.5 whitespace-normal break-words text-sm text-muted-foreground">{n.message}</p>
        <p className="mt-1 text-xs text-muted-foreground/80">{timeAgo(n.createdAt)}</p>
      </div>
    </div>
  );
}
