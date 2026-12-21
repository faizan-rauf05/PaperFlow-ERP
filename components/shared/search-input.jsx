"use client";

import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * The one search box used by every list in the app. Filters while typing
 * (callers debounce server requests with `useDebounced`) and has an × to clear.
 *
 * Placeholder convention: "Search <module> by <the exact fields matched>…",
 * so users always know what the box looks at.
 */
export function SearchInput({ value, onChange, placeholder, label, className }) {
  return (
    <div className={cn("relative w-full sm:w-80 sm:ml-auto", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        className="pl-9 pr-9"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
