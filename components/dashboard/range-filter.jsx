"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, Check, ChevronDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { key: "today", label: "Today" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "custom", label: "Custom range" },
];

/**
 * One dropdown for the dashboard's time window: it shows the current choice
 * (e.g. "This month"), marks it in the list, and offers Today, This week,
 * This month or a custom range. The choice goes into the URL, so the server
 * renders only that window.
 */
export function RangeFilter({ range }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [showCustom, setShowCustom] = useState(range.key === "custom");
  const [from, setFrom] = useState(range.fromDate);
  const [to, setTo] = useState(range.toDate);

  function go(query) {
    setOpen(false);
    startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false }));
  }

  function pick(key) {
    if (key === "custom") {
      setShowCustom(true);
      return;
    }
    go(key === "month" ? "" : `range=${key}`);
  }

  const customValid = from && to && from <= to && from <= range.today;

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground">Filter</span>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) setShowCustom(range.key === "custom");
        }}
      >
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="min-w-[10.5rem] justify-between gap-2" aria-label="Time range">
            <span className="flex items-center gap-2">
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarDays className="h-4 w-4 text-muted-foreground" />}
              <span className="truncate">{range.label}</span>
            </span>
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-64 p-1">
          <ul role="listbox" aria-label="Time range">
            {OPTIONS.map((o) => {
              const selected = o.key === range.key;
              return (
                <li key={o.key} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onClick={() => pick(o.key)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-sm hover:bg-accent",
                      selected && "font-medium",
                    )}
                  >
                    {o.label}
                    {selected && <Check className="h-4 w-4 text-primary" />}
                  </button>
                </li>
              );
            })}
          </ul>
          {showCustom && (
            <div className="space-y-2 border-t p-2 mt-1">
              <label className="block text-xs text-muted-foreground">
                From
                <Input type="date" value={from} max={range.today} onChange={(e) => setFrom(e.target.value)} className="mt-1 h-8" />
              </label>
              <label className="block text-xs text-muted-foreground">
                To
                <Input type="date" value={to} max={range.today} onChange={(e) => setTo(e.target.value)} className="mt-1 h-8" />
              </label>
              <Button size="sm" className="w-full" disabled={!customValid} onClick={() => go(`range=custom&from=${from}&to=${to}`)}>
                Apply
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}
