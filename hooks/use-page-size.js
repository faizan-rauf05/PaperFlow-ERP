"use client";

import { useCallback, useEffect, useState } from "react";
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from "@/lib/pagination";

const STORAGE_KEY = "paperflow:page-size";
const EVENT = "paperflow:page-size-changed";

function readStored() {
  try {
    const value = Number(window.localStorage.getItem(STORAGE_KEY));
    return PAGE_SIZE_OPTIONS.includes(value) ? value : DEFAULT_PAGE_SIZE;
  } catch {
    return DEFAULT_PAGE_SIZE;
  }
}

/**
 * The rows-per-page choice, remembered in this browser and shared by every
 * list. Starts at the default so the server and first client render agree,
 * then switches to the saved value.
 */
export function usePageSize() {
  const [pageSize, setSize] = useState(DEFAULT_PAGE_SIZE);

  useEffect(() => {
    setSize(readStored());
    const sync = () => setSize(readStored());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setPageSize = useCallback((value) => {
    if (!PAGE_SIZE_OPTIONS.includes(value)) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      /* storage blocked: the choice still applies until reload */
    }
    setSize(value);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return [pageSize, setPageSize];
}

/**
 * Page state for a list. The page returns to 1 whenever `resetKey` changes
 * (a new search or filter) or the page size does.
 */
export function usePaging(resetKey = "") {
  const [pageSize, setPageSize] = usePageSize();
  const [state, setState] = useState({ page: 1, key: resetKey, size: pageSize });

  const page = state.key === resetKey && state.size === pageSize ? state.page : 1;
  const setPage = useCallback((next) => setState({ page: next, key: resetKey, size: pageSize }), [resetKey, pageSize]);

  return { page, setPage, pageSize, setPageSize };
}

/** Client-side paging for a list that is already fully loaded (small, bounded lists). */
export function useClientPaging(items, resetKey = "") {
  const { page, setPage, pageSize, setPageSize } = usePaging(resetKey);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, totalPages);
  const start = (current - 1) * pageSize;
  return {
    rows: items.slice(start, start + pageSize),
    bar: { page: current, pageSize, total, totalPages, onPage: setPage, onPageSize: setPageSize },
  };
}
