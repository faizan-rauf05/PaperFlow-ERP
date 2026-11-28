"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/ui/form-field";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { DELIVERY_STATUS_META, PAYMENT_STATUS_META, invoiceDisplayStatus } from "@/lib/billing";
import { formatBusinessShortDate, getBusinessPeriods } from "@/lib/business-time";
import { cn } from "@/lib/utils";

/**
 * GETs `url` (relative to /api) once, and again on `reload()` or when `url`
 * changes. No polling. A newer request always wins over a slower older one.
 */
export function useApiData(url) {
  const [state, setState] = useState({ data: null, error: "", loading: Boolean(url) });
  const requestId = useRef(0);

  const load = useCallback(async () => {
    if (!url) return;
    const id = ++requestId.current;
    setState((s) => ({ ...s, loading: true, error: "" }));
    try {
      const { data } = await api.get(url);
      if (id === requestId.current) setState({ data, error: "", loading: false });
    } catch (e) {
      if (id === requestId.current) setState((s) => ({ ...s, error: getApiErrorMessage(e), loading: false }));
    }
  }, [url]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}

export function DeliveryStatusBadge({ status }) {
  const meta = DELIVERY_STATUS_META[status];
  return (
    <Badge variant="outline" className={meta?.className}>
      {meta?.label ?? status}
    </Badge>
  );
}

/** Cancelled / Overdue / Unpaid / Partly paid / Paid. */
export function InvoiceStatusBadge({ invoice }) {
  const key = invoiceDisplayStatus(invoice, getBusinessPeriods().todayStart);
  const meta = PAYMENT_STATUS_META[key];
  return (
    <Badge variant="outline" className={meta.className}>
      {meta.label}
    </Badge>
  );
}

export const shortDate = (value) => (value ? formatBusinessShortDate(new Date(value)) : "—");

export function PageHeading({ title, description, actions }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-page-title">{title}</h1>
        {description && <p className="text-sm text-muted-foreground mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ReloadButton({ onClick, loading }) {
  return (
    <Button variant="outline" size="sm" onClick={onClick} disabled={loading}>
      <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
      Refresh
    </Button>
  );
}

export function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
      {message}
    </div>
  );
}

export function LoadingBlock({ text = "Loading…" }) {
  return (
    <div className="flex items-center justify-center py-16 text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin mr-2" /> {text}
    </div>
  );
}

export function EmptyCard({ text }) {
  return (
    <Card>
      <CardContent className="py-14 text-center text-sm text-muted-foreground">{text}</CardContent>
    </Card>
  );
}

/** Read-only photo thumbnails, each opening the full image. */
export function PhotoThumbs({ urls, alt }) {
  if (!Array.isArray(urls) || urls.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {urls.map((url, i) => (
        <a key={url} href={url} target="_blank" rel="noreferrer" className="h-16 w-16 overflow-hidden rounded-md border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={`${alt} ${i + 1}`} className="h-full w-full object-cover" />
        </a>
      ))}
    </div>
  );
}

/** Label / value pair for detail headers. */
export function Detail({ label, children }) {
  return (
    <div className="min-w-0">
      <p className="text-caption">{label}</p>
      <div className="text-sm text-foreground mt-0.5 wrap-break-word">{children || "—"}</div>
    </div>
  );
}

/**
 * Confirm-with-reason dialog for cancellations. POSTs `{ reason }` to `url`,
 * then calls `onDone`.
 */
export function CancelWithReasonDialog({ open, onOpenChange, title, description, url, onDone, confirmLabel = "Cancel it", placeholder = "Why is this being cancelled?" }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setReason("");
      setError("");
    }
  }, [open]);

  async function submit() {
    if (reason.trim().length < 3) {
      setError("Enter a reason");
      return;
    }
    setSaving(true);
    try {
      await api.post(url, { reason });
      onOpenChange(false);
      onDone?.();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <FormField label="Reason" required error={error}>
          <Textarea
            value={reason}
            maxLength={300}
            onChange={(e) => {
              setReason(e.target.value);
              setError("");
            }}
            placeholder={placeholder}
          />
        </FormField>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Keep it
          </Button>
          <Button variant="destructive" onClick={submit} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
