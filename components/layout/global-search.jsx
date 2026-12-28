"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { useDebounced } from "@/hooks/use-debounced";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { GLOBAL_SEARCH_MIN_LENGTH, globalSearchPlaceholder, globalSearchScopeText } from "@/lib/global-search";
import { cn } from "@/lib/utils";

/**
 * Header search across every module the role can open (see lib/global-search.js).
 * Results come grouped by module; arrow keys move, Enter opens, Esc closes,
 * Ctrl/⌘+K focuses the box from anywhere.
 */
export function GlobalSearch({ role }) {
  const router = useRouter();
  const inputRef = useRef(null);
  const boxRef = useRef(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [state, setState] = useState({ q: "", groups: [], error: null });
  const [active, setActive] = useState(0);
  const q = useDebounced(query.trim());

  const placeholder = globalSearchPlaceholder(role);
  const searchable = q.length >= GLOBAL_SEARCH_MIN_LENGTH;

  useEffect(() => {
    if (!searchable) return;
    let cancelled = false;
    api
      .get("/search", { params: { q } })
      .then(({ data }) => {
        if (!cancelled) setState({ q, groups: data.groups ?? [], error: null });
      })
      .catch((e) => {
        if (!cancelled) setState({ q, groups: [], error: getApiErrorMessage(e, "Search failed") });
      });
    setActive(0);
    return () => {
      cancelled = true;
    };
  }, [q, searchable]);

  // Ctrl/⌘+K focuses the search from anywhere.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Close when clicking outside.
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!boxRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  if (!placeholder) return null;

  // Results for what's typed now; while the next request runs, show "Searching…".
  const loading = searchable && state.q !== q;
  const groups = searchable && !loading ? state.groups : [];
  const results = groups.flatMap((g) => g.results);

  const go = (result) => {
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
    router.push(result.href);
  };

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    } else if (e.key === "ArrowDown" && results.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp" && results.length) {
      e.preventDefault();
      setActive((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      go(results[active]);
    }
  };

  let index = -1;

  return (
    <div ref={boxRef} className="relative w-full">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls="global-search-results"
        aria-label="Search the app"
        placeholder={placeholder}
        className="bg-muted/50 pl-9 pr-16"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center">
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="rounded-sm text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <Kbd className="hidden sm:inline-flex">Ctrl K</Kbd>
        )}
      </div>

      {open && (
        <div
          id="global-search-results"
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-[70vh] overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {!searchable ? (
            <p className="px-3 py-2.5 text-sm text-muted-foreground">
              Searches {globalSearchScopeText(role)}. Type at least {GLOBAL_SEARCH_MIN_LENGTH} characters.
            </p>
          ) : loading ? (
            <p className="flex items-center gap-2 px-3 py-2.5 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Searching…
            </p>
          ) : state.error ? (
            <p className="px-3 py-2.5 text-sm text-destructive">{state.error}</p>
          ) : groups.length === 0 ? (
            <p className="px-3 py-2.5 text-sm text-muted-foreground">Nothing found for “{q}”.</p>
          ) : (
            groups.map((group) => (
              <div key={group.key} className="py-1">
                <p className="px-3 py-1 text-xs font-medium text-muted-foreground">{group.label}</p>
                {group.results.map((r) => {
                  index += 1;
                  const i = index;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      role="option"
                      aria-selected={i === active}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => go(r)}
                      className={cn(
                        "flex w-full flex-col items-start rounded-sm px-3 py-1.5 text-left text-sm",
                        i === active ? "bg-accent text-accent-foreground" : "hover:bg-accent/60",
                      )}
                    >
                      <span className="font-medium">{r.title}</span>
                      {r.subtitle && <span className="text-xs text-muted-foreground">{r.subtitle}</span>}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
