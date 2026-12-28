"use client";

import { ListToolbar, ViewTabs } from "@/components/shared/list-controls";
import { SearchInput } from "@/components/shared/search-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const VIEW_TABS = [
  { value: "active", label: "Active" },
  { value: "cancelled", label: "Cancelled" },
  { value: "archived", label: "Archived" },
];

const STATUS_OPTIONS = [
  { value: "ALL", label: "All statuses" },
  { value: "DRAFT", label: "Draft" },
  { value: "PENDING_APPROVAL", label: "Pending Approval" },
  { value: "APPROVED", label: "Approved" },
  { value: "READY_FOR_WORK", label: "Ready for Work" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "COMPLETED", label: "Completed" },
  { value: "REJECTED", label: "Rejected" },
];

/**
 * Controls above every orders list (Sales, Admin, Manager): Active / Cancelled /
 * Archived as view tabs, then the status filter (active orders only) and search.
 * Pass `status` = "ALL" for no status filter.
 */
export function OrdersListToolbar({ view, onViewChange, status, onStatusChange, search, onSearchChange }) {
  return (
    <div className="space-y-4">
      <ViewTabs value={view} onChange={onViewChange} options={VIEW_TABS} label="Order view" />
      <ListToolbar>
        {view === "active" && (
          <Select value={status} onValueChange={onStatusChange}>
            <SelectTrigger className="w-full sm:w-48" aria-label="Order status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <SearchInput
          value={search}
          onChange={onSearchChange}
          placeholder="Search orders by order #, customer or sales rep…"
          label="Search orders"
        />
      </ListToolbar>
    </div>
  );
}
