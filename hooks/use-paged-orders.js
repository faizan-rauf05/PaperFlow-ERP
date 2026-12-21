"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { usePaging } from "@/hooks/use-page-size";
import { useDebounced } from "@/hooks/use-debounced";

/**
 * One page of the orders list, fetched from the server with its filters.
 * `counts` is the number of live orders per status (for the headline cards),
 * `pagination` drives the page bar. The previous rows stay on screen while
 * the next page loads.
 */
export function usePagedOrders({ view = "active", status = "", search = "", withPending = false } = {}) {
  const q = useDebounced(search.trim());
  const { page, setPage, pageSize, setPageSize } = usePaging(`${view}|${status}|${q}`);
  const [state, setState] = useState({ orders: [], pending: [], pagination: null, counts: {}, loading: true });
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setState((s) => ({ ...s, loading: true }));
    try {
      const [{ data }, pendingRes] = await Promise.all([
        api.get("/orders", { params: { page, pageSize, view, status: status || undefined, q: q || undefined } }),
        // Proposals waiting for review are always shown, whatever page the list is on.
        withPending
          ? api.get("/orders", { params: { status: "PENDING_APPROVAL", view: "active", page: 1, pageSize: 100 } })
          : Promise.resolve(null),
      ]);
      if (id === requestId.current) {
        setState({
          orders: data.orders || [],
          pending: pendingRes?.data.orders || [],
          pagination: data.pagination,
          counts: data.counts || {},
          loading: false,
        });
      }
    } catch (e) {
      if (id === requestId.current) {
        toast.error(getApiErrorMessage(e));
        setState((s) => ({ ...s, loading: false }));
      }
    }
  }, [page, pageSize, view, status, q, withPending]);

  useEffect(() => {
    load();
  }, [load]);

  /** Swap one order in the visible page after an action, without refetching. */
  const updateOrder = useCallback(
    (updated) =>
      setState((s) => ({
        ...s,
        orders: s.orders.map((o) => (o.id === updated.id ? updated : o)),
        pending: s.pending.map((o) => (o.id === updated.id ? updated : o)),
      })),
    [],
  );

  return { ...state, reload: load, updateOrder, setPage, setPageSize };
}
