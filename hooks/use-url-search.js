"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

/**
 * A list's search text, started from the page's `?q=` so a header search
 * result opens the list already filtered. Follows `?q=` when it changes
 * (another header result on the same page).
 */
export function useUrlSearch() {
  const urlQuery = useSearchParams().get("q") ?? "";
  const [search, setSearch] = useState(urlQuery);
  useEffect(() => {
    setSearch(urlQuery);
  }, [urlQuery]);
  return [search, setSearch];
}
