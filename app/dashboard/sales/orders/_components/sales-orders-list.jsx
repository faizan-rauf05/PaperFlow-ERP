"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  Eye,
  Edit,
  LogOut,
  UserCheck,
  FileDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { OrdersListToolbar } from "@/components/orders/orders-list-toolbar";
import { useUrlSearch } from "@/hooks/use-url-search";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { CustomerQuoteSection } from "@/components/orders/customer-quote-section";
import { OrderTimeline } from "@/components/orders/order-timeline";
import { OrderBillingSummary } from "@/components/billing/order-billing-summary";
import { OrderRowActions } from "@/components/orders/order-row-actions";
import { toast } from "sonner";
import { PaginationBar } from "@/components/shared/pagination-bar";
import { usePagedOrders } from "@/hooks/use-paged-orders";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { cn, formatDateTime } from "@/lib/utils";
import { formatKWD } from "@/lib/currency";
import { bagSizeLabel, handleLabel } from "@/lib/order-labels";
import { getOrderLineProgressRows } from "@/lib/order-progress";
import { EDITABLE_ORDER_STATUSES } from "@/lib/validations/sales-order";
import { OrderStatusBadge, PriorityBadge, StatusBadge } from "@/components/shared/status-badge";

export function SalesOrdersList({ openOrderId = null }) {
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useUrlSearch();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [viewFilter, setViewFilter] = useState("active"); // "active" | "cancelled" | "archived"

  // Inspection Modal State
  const [inspectOrder, setInspectOrder] = useState(null);

  // A notification can link straight to an order: open its details once.
  useEffect(() => {
    if (!openOrderId) return;
    api
      .get(`/orders/${openOrderId}`)
      .then(({ data }) => setInspectOrder(data.order))
      .catch((e) => toast.error(getApiErrorMessage(e)));
  }, [openOrderId]);

  // One page at a time, filtered by the server.
  const {
    orders: filteredOrders,
    pagination,
    loading,
    reload: loadData,
    updateOrder,
    setPage,
    setPageSize,
  } = usePagedOrders({
    view: viewFilter,
    status: viewFilter === "active" && statusFilter !== "ALL" ? statusFilter : "",
    search: searchQuery,
  });

  // Keep the open inspect dialog + the list row in sync after an action
  function applyOrderUpdate(updatedOrder) {
    setInspectOrder(updatedOrder);
    updateOrder(updatedOrder);
  }

  // Row-menu actions (archive/cancel) can move an order to another view, so
  // reload the page rather than patching the row.
  function updateOrderInList() {
    loadData();
  }

  // Closing (archiving) an order moves it out of the current view.
  function closeInspectAndReload() {
    setInspectOrder(null);
    loadData();
  }

  async function handleLogout() {
    await api.post("/auth/logout");
    router.push("/login");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        description="Create proposals, track approval status, and follow your customers' orders"
        actions={
          <Button asChild size="sm">
            <Link href="/dashboard/sales/orders/new">
              <Plus className="h-4 w-4" /> New Order Proposal
            </Link>
          </Button>
        }
      />

      <OrdersListToolbar
        view={viewFilter}
        onViewChange={setViewFilter}
        status={statusFilter}
        onStatusChange={setStatusFilter}
        search={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* Orders List Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 border-b text-xs font-semibold text-muted-foreground uppercase">
              <tr>
                <th className="py-3 px-4">Order #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Sales Rep</th>
                <th className="py-3 px-4">Lines & Specs</th>
                <th className="py-3 px-4 text-right">Proposed Price</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto text-primary" />
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-muted-foreground">
                    No orders found
                  </td>
                </tr>
              ) : (
                filteredOrders.map((o) => {
                  const latestApproval = o.approvals?.[0];

                  return (
                    <tr key={o.id} className="hover:bg-muted/30 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-semibold text-foreground">
                        {o.orderNo}
                        <PriorityBadge priority={o.priority} className="ml-1.5" />
                      </td>
                      <td className="py-3.5 px-4 font-medium text-foreground">
                        {o.customer?.name || "—"}
                      </td>
                      <td className="py-3.5 px-4 text-muted-foreground text-xs">
                        {o.salesRepUser?.name || o.salesRep || "Unassigned"}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-muted-foreground">
                        {o.lines?.length || 0} line(s) ·{" "}
                        {o.lines?.[0]
                          ? `${bagSizeLabel(o.lines[0])} (${o.lines[0].paperColor || "White"} ${o.lines[0].paperType || "Virgin"})`
                          : "Custom Paper Bag"}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-foreground">
                        {formatKWD(o.proposedTotal || o.total)}
                        {o.approvedTotal && Number(o.approvedTotal) !== Number(o.proposedTotal) && (
                          <span className="block text-[11px] text-emerald-600 font-normal">
                            Approved: {formatKWD(o.approvedTotal)}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <OrderStatusBadge order={o} />
                        {o.isArchived && (
                          <StatusBadge tone="neutral" className="ml-1">Archived</StatusBadge>
                        )}
                        {latestApproval?.remarks && (
                          <p className="text-[11px] text-muted-foreground italic truncate max-w-[140px] mx-auto mt-0.5">
                            "{latestApproval.remarks}"
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setInspectOrder(o)}
                          className="h-8 text-xs"
                          title="View Details & Approval History"
                        >
                          <Eye className="h-3.5 w-3.5" /> View
                        </Button>
                        {EDITABLE_ORDER_STATUSES.includes(o.status) && (
                          <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="h-8 text-xs border-primary/40 text-primary hover:bg-primary/10"
                          >
                            <Link href={`/dashboard/sales/orders/${o.id}/edit`}>
                              <Edit className="h-3.5 w-3.5" /> Edit
                            </Link>
                          </Button>
                        )}
                        <OrderRowActions order={o} onUpdated={updateOrderInList} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
      {pagination && <PaginationBar {...pagination} loading={loading} onPage={setPage} onPageSize={setPageSize} />}

      {/* Inspection & Approval History Modal */}
      <Dialog open={!!inspectOrder} onOpenChange={() => setInspectOrder(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          {inspectOrder && (
            <>
              <DialogHeader className="border-b pb-3">
                <div className="flex items-center justify-between pr-6">
                  <div>
                    <DialogTitle className="font-mono text-lg flex items-center gap-2">
                      Order #{inspectOrder.orderNo}
                    </DialogTitle>
                    <p className="text-xs text-muted-foreground">
                      Customer: <strong className="text-foreground">{inspectOrder.customer?.name}</strong> · Sales Rep:{" "}
                      <strong>{inspectOrder.salesRepUser?.name || inspectOrder.salesRep}</strong>
                    </p>
                  </div>
                  <OrderStatusBadge order={inspectOrder} />
                </div>
              </DialogHeader>

              <div className="space-y-4 py-3">
                {/* Line Items Details */}
                <div>
                  <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wide mb-2">
                    Line Items & Specifications
                  </h4>
                  <div className="border rounded-md divide-y">
                    {(() => {
                      const progressByLine = new Map(
                        getOrderLineProgressRows(inspectOrder).map((r) => [r.key, r]),
                      );
                      return (inspectOrder.lines || []).map((l, i) => {
                        const progress = progressByLine.get(l.id);
                        return (
                      <div key={i} className="p-3 text-xs space-y-1.5">
                        <div className="flex items-center justify-between font-semibold">
                          <span>
                            Line #{l.lineNo || i + 1}: {bagSizeLabel(l)} (H × W × B)
                          </span>
                          <span className="font-mono text-foreground font-bold">
                            {Number(l.quantity || l.plannedQty).toLocaleString()} bags
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                          <span>Paper: <strong>{l.paperColor || "White"} ({l.paperType || "Virgin"})</strong></span>
                          <span>Colors: <strong>{l.colorCount ?? 0}</strong></span>
                          <span>Handle: <strong>{handleLabel(l)}</strong></span>
                          <span>Paper: <strong>{l.paperGsm} gsm</strong></span>
                          {l.lineTotal && (
                            <span className="font-mono text-foreground font-medium">
                              Line Total: {formatKWD(l.lineTotal)}
                            </span>
                          )}
                          {progress && progress.stageLabel !== "—" && (
                            <span
                              className={cn(
                                "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                                progress.className,
                              )}
                            >
                              Production: {progress.stageLabel}
                            </span>
                          )}
                        </div>

                        {/* Reference Files */}
                        {Array.isArray(l.referenceFiles) && l.referenceFiles.length > 0 && (
                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] text-muted-foreground font-medium">Reference Files:</span>
                            {l.referenceFiles.map((rf, rIdx) => (
                              <a
                                key={rIdx}
                                href={rf.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] bg-primary/10 text-primary px-2 py-0.5 rounded border border-primary/20 hover:underline"
                              >
                                <FileDown className="h-3 w-3" /> {rf.name || `File ${rIdx + 1}`}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                        );
                      });
                    })()}
                  </div>
                </div>

                {/* Pricing Summary */}
                <div className="p-3 bg-muted/50 rounded-md border flex items-center justify-between text-xs font-mono">
                  <div>
                    <span className="text-muted-foreground">Proposed Total:</span>{" "}
                    <strong className="text-sm">{formatKWD(inspectOrder.proposedTotal || inspectOrder.total)}</strong>
                  </div>
                  {inspectOrder.approvedTotal && (
                    <div className="text-right">
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">Approved Total:</span>{" "}
                      <strong className="text-sm text-emerald-700 dark:text-emerald-400">{formatKWD(inspectOrder.approvedTotal)}</strong>
                    </div>
                  )}
                </div>

                <OrderTimeline orderId={inspectOrder.id} refreshKey={inspectOrder.updatedAt} />

                {/* Approval History Audit Trail */}
                <div>
                  <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-primary" /> Manager Approval History Log
                  </h4>
                  {Array.isArray(inspectOrder.approvals) && inspectOrder.approvals.length > 0 ? (
                    <div className="border rounded-md divide-y">
                      {inspectOrder.approvals.map((app, aIdx) => (
                        <div key={app.id || aIdx} className="p-3 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold flex items-center gap-1.5">
                              {app.status === "APPROVED" ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                              ) : app.status === "REJECTED" ? (
                                <XCircle className="h-3.5 w-3.5 text-destructive" />
                              ) : (
                                <Clock className="h-3.5 w-3.5 text-amber-600" />
                              )}
                              Approval Status: {app.status}
                            </span>
                            <span className="text-muted-foreground text-[11px]">
                              {formatDateTime(app.reviewedAt || app.createdAt)}
                            </span>
                          </div>
                          <p className="text-muted-foreground">
                            Reviewed by: <strong>{app.reviewedBy?.name || app.reviewedBy?.email || "Manager"}</strong>
                          </p>
                          {app.remarks && (
                            <p className="text-foreground bg-muted p-2 rounded text-xs mt-1 border">
                              Remarks: "{app.remarks}"
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground italic border p-3 rounded">
                      No approval history recorded yet.
                    </p>
                  )}
                </div>

                <CustomerQuoteSection
                  order={inspectOrder}
                  onUpdate={applyOrderUpdate}
                  canSendToProduction={false}
                  editHref={`/dashboard/sales/orders/${inspectOrder.id}/edit`}
                  onClosed={closeInspectAndReload}
                />
                <OrderBillingSummary order={inspectOrder} />
              </div>

              <DialogFooter>
                <Button variant="outline" size="sm" onClick={() => setInspectOrder(null)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
