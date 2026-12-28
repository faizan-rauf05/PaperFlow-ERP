"use client";

import Link from "next/link";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

/*
 * Two different controls, on purpose:
 *  - ViewTabs / LinkTabs: underline tabs that switch to a different view or set
 *    of data (Orders: Active / Cancelled / Archived; Inventory: Stock / Movements).
 *    They sit on their own full-width line above the list.
 *  - FilterChips: rounded chips that narrow the list being shown by one field,
 *    usually status (Deliveries: Out for delivery / Delivered …). They sit in the
 *    ListToolbar next to the search. A filter with many options is a Select instead.
 */

/** Underline tabs that switch views. `options` = [{ value, label, count? }]. */
export function ViewTabs({ value, onChange, options, label }) {
  return (
    <Tabs value={value} onValueChange={onChange}>
      <TabsList aria-label={label} className="w-full flex-wrap">
        {options.map((o) => (
          <TabsTrigger key={o.value} value={o.value}>
            {o.label}
            {o.count != null && <TabCount>{o.count}</TabCount>}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

/** ViewTabs where each tab is its own URL. `options` = [{ value, label, href }]. */
export function LinkTabs({ value, options, label }) {
  return (
    <Tabs value={value}>
      <TabsList aria-label={label} className="w-full flex-wrap">
        {options.map((o) => (
          <TabsTrigger key={o.value} value={o.value} asChild>
            <Link href={o.href}>{o.label}</Link>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

function TabCount({ children }) {
  return <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground">{children}</span>;
}

/** Quick filter chips: one choice at a time. `options` = [{ value, label, count? }]. */
export function FilterChips({ value, onChange, options, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      {options.map((o) => {
        const selected = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground",
            )}
          >
            {o.label}
            {o.count != null && <span className={cn("tabular-nums", selected ? "opacity-80" : "opacity-70")}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Layout for the controls above a list: filters on the left, search on the right. */
export function ListToolbar({ children }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}
