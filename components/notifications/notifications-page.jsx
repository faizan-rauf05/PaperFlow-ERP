"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyCard, ErrorBanner, LoadingBlock, PageHeading, ReloadButton, useApiData } from "@/components/billing/shared";
import { PaginationBar } from "@/components/shared/pagination-bar";
import { NotificationItem } from "@/components/notifications/notification-item";
import { usePaging } from "@/hooks/use-page-size";
import { cn } from "@/lib/utils";
import api from "@/lib/api/client";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
];

/** Full notification history, one page at a time. Used by every role's dashboard. */
export function NotificationsPage() {
  const router = useRouter();
  const [filter, setFilter] = useState("all");
  const { page, setPage, pageSize, setPageSize } = usePaging(filter);
  const params = new URLSearchParams({ page, pageSize });
  if (filter === "unread") params.set("unreadOnly", "true");
  const { data, error, loading, reload } = useApiData(`/notifications?${params}`);
  const items = data?.notifications ?? [];
  const pagination = data?.pagination;

  async function open(n) {
    if (!n.read) await api.patch(`/notifications/${n.id}`).catch(() => {});
    if (n.link) router.push(n.link);
    else reload();
  }

  async function markAllRead() {
    await api.patch("/notifications/read-all").catch(() => {});
    reload();
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title="Notifications"
        description="Everything sent to you, newest first. Click one to go to the order or record it is about."
        actions={
          <>
            <ReloadButton onClick={reload} loading={loading} />
            {(data?.unreadCount ?? 0) > 0 && (
              <Button variant="outline" size="sm" onClick={markAllRead}>
                <CheckCheck className="h-4 w-4" /> Mark all as read
              </Button>
            )}
          </>
        }
      />
      <div className="inline-flex rounded-md border bg-card p-0.5" role="group" aria-label="Show">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "rounded px-3 py-1 text-sm transition-colors",
              filter === f.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {f.label}
            {f.key === "unread" && data?.unreadCount ? ` (${data.unreadCount})` : ""}
          </button>
        ))}
      </div>
      <ErrorBanner message={error} />
      {loading && !data ? (
        <LoadingBlock text="Loading notifications…" />
      ) : items.length === 0 ? (
        <EmptyCard text={filter === "unread" ? "You're all caught up." : "No notifications yet."} />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {items.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => open(n)}
                className={cn("w-full px-4 py-3 text-left transition-colors hover:bg-muted/50", !n.read && "bg-muted/30")}
              >
                <NotificationItem notification={n} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {pagination && <PaginationBar {...pagination} loading={loading} onPage={setPage} onPageSize={setPageSize} />}
    </div>
  );
}
