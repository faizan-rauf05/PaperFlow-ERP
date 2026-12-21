"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Factory,
  ShoppingBag,
  TrendingUp,
  Eye,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  DollarSign,
  FileDown,
  Plus,
  Edit,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { OrderRowActions } from "@/components/orders/order-row-actions";
import { CustomerQuoteSection } from "@/components/orders/customer-quote-section";
import { OrderTimeline } from "@/components/orders/order-timeline";
import { LinePriceReview, initialLineTotals } from "@/components/orders/line-price-review";
import { OrderBillingSummary } from "@/components/billing/order-billing-summary";
import { MaterialSourcingSection } from "@/components/orders/material-sourcing-section";
import { FactoryGlueAlert } from "@/components/inventory/factory-glue-alert";
import { toast } from "sonner";
import { PaginationBar } from "@/components/shared/pagination-bar";
import { usePagedOrders } from "@/hooks/use-paged-orders";
import { PageHeader } from "@/components/shared/page-header";
import { OrdersListToolbar } from "@/components/orders/orders-list-toolbar";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { EDITABLE_ORDER_STATUSES } from "@/lib/validations/sales-order";
import { formatDateTime } from "@/lib/utils";
import { formatKWD } from "@/lib/currency";
import { bagSizeLabel, handleLabel } from "@/lib/order-labels";
import { bagWeightLabel, formatWeight, matchedRollBagWeight } from "@/lib/paper-sizing";
import { OrderStatusBadge, PriorityBadge, StatusBadge } from "@/components/shared/status-badge";

export default function ManagerDashboard() {
  const router = useRouter();
  const [kpis, setKpis] = useState(null);
  const [viewFilter, setViewFilter] = useState("active"); // "active" | "cancelled" | "archived"
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Review / Approval Modal State
  const [reviewOrder, setReviewOrder] = useState(null);
  const [lineTotals, setLineTotals] = useState({});
  const [remarks, setRemarks] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [materialSources, setMaterialSources] = useState({});

  const {
    orders: viewFilteredOrders,
    pending: pendingApprovals,
    counts,
    pagination,
    loading,
    reload: loadOrders,
    updateOrder,
    setPage,
    setPageSize,
  } = usePagedOrders({
    view: viewFilter,
    status: viewFilter === "active" && statusFilter !== "ALL" ? statusFilter : "",
    search: searchQuery,
    withPending: true,
  });

  const loadKpis = useCallback(async () => {
    try {
      const { data } = await api.get("/kpi");
      setKpis(data?.kpis || null);
    } catch {
      setKpis(null);
    }
  }, []);

  useEffect(() => {
    loadKpis();
  }, [loadKpis]);

  const load = useCallback(() => {
    loadKpis();
    loadOrders();
  }, [loadKpis, loadOrders]);

  function updateOrderInList() {
    loadOrders();
  }

  // Closing (archiving) an order moves it out of the current view.
  function closeReviewAndReload() {
    setReviewOrder(null);
    loadOrders();
  }

  // Keep the open review dialog + the list row in sync after a quote /
  // customer-response / cliche / send-to-production action, without closing it
  function applyOrderUpdate(updatedOrder) {
    setReviewOrder(updatedOrder);
    updateOrder(updatedOrder);
  }

  function openReviewModal(o) {
    setReviewOrder(o);
    setLineTotals(initialLineTotals(o));
    setRemarks("");
    setMaterialSources({});
  }

  async function handleApproveOrReject(action) {
    if (!reviewOrder) return;
    if (action === "REJECT" && !remarks.trim()) {
      toast.error("Please enter a reason / remarks for rejecting the order");
      return;
    }

    setSubmittingReview(true);
    try {
      await api.post(`/orders/${reviewOrder.id}/approve`, {
        action,
        lineTotals: action === "APPROVE" ? lineTotals : undefined,
        remarks: remarks.trim() || undefined,
        materialSources: action === "APPROVE" ? materialSources : undefined,
      });

      toast.success(
        action === "APPROVE"
          ? "Order approved — quote generated, ready to send to the customer"
          : "Order proposal rejected",
      );
      setReviewOrder(null);
      load();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setSubmittingReview(false);
    }
  }

  const kpiCards = [
    {
      title: "Pending Approvals",
      value: counts.PENDING_APPROVAL ?? 0,
      subtitle: "Awaiting manager review",
      icon: Clock,
      color: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    },
    {
      title: "Ready for Work",
      value: counts.READY_FOR_WORK ?? 0,
      subtitle: "Available for workers",
      icon: ShoppingBag,
      color: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
    },
    {
      title: "In Progress Orders",
      value: (counts.IN_PROGRESS ?? 0) + (counts.RUNNING ?? 0),
      subtitle: "Active production",
      icon: Factory,
      color: "bg-purple-500/15 text-purple-600 dark:text-purple-400",
    },
    {
      title: "Total Orders",
      value: Object.values(counts).reduce((sum, n) => sum + n, 0),
      subtitle: "All live orders (not archived)",
      icon: TrendingUp,
      color: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manager Dashboard"
        description="Review commercial sales proposals and monitor orders"
        actions={
          <Button asChild size="sm">
            <Link href="/dashboard/manager/orders/new">
              <Plus className="h-4 w-4" /> New Order Proposal
            </Link>
          </Button>
        }
      />

      <FactoryGlueAlert />

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.title}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      {kpi.title}
                    </p>
                    <span className="text-2xl font-bold">{loading ? "…" : kpi.value}</span>
                    <p className="text-xs text-muted-foreground">{kpi.subtitle}</p>
                  </div>
                  <div className={`p-2 rounded-lg ${kpi.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Pending Approval Queue Section */}
      {pendingApprovals.length > 0 && (
        <Card className="border-amber-500/40 bg-amber-500/5 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-amber-800 dark:text-amber-300">
              <Clock className="h-5 w-5 text-amber-600 animate-pulse" /> Orders Pending Approval Queue ({pendingApprovals.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Sales Rep</TableHead>
                  <TableHead>Proposed Total</TableHead>
                  <TableHead>Line Summary</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingApprovals.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono font-bold">{o.orderNo}</TableCell>
                    <TableCell className="font-medium">{o.customer?.name || "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {o.salesRepUser?.name || o.salesRep || "Unassigned"}
                    </TableCell>
                    <TableCell className="font-mono font-bold text-amber-800 dark:text-amber-300">
                      {formatKWD(o.proposedTotal || o.total)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {o.lines?.length || 0} line(s) · {o.lines?.[0]?.paperColor || "White"} {o.lines?.[0]?.paperType || "Virgin"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        onClick={() => openReviewModal(o)}
                       
                      >
                        Review Proposal &rarr;
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <OrdersListToolbar
        view={viewFilter}
        onViewChange={setViewFilter}
        status={statusFilter}
        onStatusChange={setStatusFilter}
        search={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* Main Orders Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>All Sales & Production Orders</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">Full pipeline from sales proposal to completion</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/manager/inventory">View Inventory</Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order No</TableHead>
                <TableHead>Customer / Sales Rep</TableHead>
                <TableHead>Lines Specs</TableHead>
                <TableHead>Commercial Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto text-primary" />
                  </TableCell>
                </TableRow>
              ) : viewFilteredOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No orders in database
                  </TableCell>
                </TableRow>
              ) : (
                viewFilteredOrders.map((o) => (
                  <TableRow
                    key={o.id}
                    className="align-top cursor-pointer hover:bg-muted/40"
                    onClick={() => router.push(`/dashboard/manager/production/${o.id}`)}
                  >
                    <TableCell className="font-mono font-medium pt-4">
                      {o.orderNo}
                      <PriorityBadge priority={o.priority} className="ml-1" />
                    </TableCell>
                    <TableCell className="pt-4">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-sm">{o.customer?.name || "—"}</p>
                        <p className="text-xs text-muted-foreground">
                          Rep: {o.salesRepUser?.name || o.salesRep || "Unassigned"}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="pt-3">
                      <div className="space-y-1.5 text-xs">
                        {(o.lines || []).map((l, lIdx) => (
                          <div key={lIdx} className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-foreground">
                              L{l.lineNo || lIdx + 1}: {bagSizeLabel(l)}
                            </span>
                            <span className="text-muted-foreground">
                              · {Number(l.quantity || l.plannedQty || 0).toLocaleString()} bags
                            </span>
                            <Badge variant="outline" className="text-[10px] py-0">
                              {l.paperColor || "White"} {l.paperType || "Virgin"} ({l.colorCount ?? 0} colors)
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="pt-4 font-mono text-sm">
                      <div>
                        Proposed: {formatKWD(o.proposedTotal || o.total)}
                      </div>
                      {o.approvedTotal && (
                        <div className="text-xs text-emerald-600 font-semibold">
                          Approved: {formatKWD(o.approvedTotal)}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="pt-4">
                      <OrderStatusBadge order={o} />
                      {o.isArchived && (
                        <StatusBadge tone="neutral" className="ml-1">Archived</StatusBadge>
                      )}
                    </TableCell>
                    <TableCell className="text-right pt-4 space-x-1" onClick={(e) => e.stopPropagation()}>
                      {o.status === "PENDING_APPROVAL" ? (
                        <Button
                          size="sm"
                          onClick={() => openReviewModal(o)}
                         
                        >
                          Review
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openReviewModal(o)}
                        >
                          <Eye className="h-4 w-4" /> View
                        </Button>
                      )}
                      {EDITABLE_ORDER_STATUSES.includes(o.status) && (
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/dashboard/manager/orders/${o.id}/edit`}>
                            <Edit className="h-4 w-4" /> Edit
                          </Link>
                        </Button>
                      )}
                      <OrderRowActions order={o} onUpdated={updateOrderInList} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      {pagination && <PaginationBar {...pagination} loading={loading} onPage={setPage} onPageSize={setPageSize} />}

      {/* Review & Approval Modal */}
      <Dialog open={!!reviewOrder} onOpenChange={() => setReviewOrder(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          {reviewOrder && (
            <>
              <DialogHeader className="border-b pb-3">
                <div className="flex items-center justify-between pr-6">
                  <div>
                    <DialogTitle className="font-mono text-lg flex items-center gap-2">
                      Review Commercial Proposal: {reviewOrder.orderNo}
                    </DialogTitle>
                    <p className="text-xs text-muted-foreground">
                      Customer: <strong>{reviewOrder.customer?.name}</strong> · Sales Rep:{" "}
                      <strong>{reviewOrder.salesRepUser?.name || reviewOrder.salesRep}</strong>
                    </p>
                  </div>
                  <OrderStatusBadge order={reviewOrder} />
                </div>
              </DialogHeader>

              <div className="space-y-4 py-3">
                {/* Order Lines Specifications */}
                <div>
                  <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wide mb-2">
                    Order Lines Specifications
                  </h4>
                  <div className="border rounded-md divide-y">
                    {(reviewOrder.lines || []).map((l, i) => (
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
                          <span>Paper Color: <strong>{l.paperColor || "White"}</strong></span>
                          <span>Paper Type: <strong>{l.paperType || "Virgin"}</strong></span>
                          <span>Colors: <strong>{l.colorCount ?? 0} Print Color(s)</strong></span>
                          <span>Handle: <strong>{handleLabel(l)}</strong></span>
                          <span>Paper: <strong>{l.paperGsm} gsm</strong></span>
                          {(() => {
                            const bagWeight = matchedRollBagWeight(l);
                            return bagWeight ? (
                              <span title={bagWeightLabel(bagWeight)}>
                                Bag Weight: <strong>{formatWeight(bagWeight.perBagG, "g")}</strong>
                              </span>
                            ) : null;
                          })()}
                          {l.lineTotal && (
                            <span className="font-mono text-foreground font-medium">
                              Line Price: {formatKWD(l.lineTotal)}
                            </span>
                          )}
                        </div>

                        {/* Reference Files */}
                        {Array.isArray(l.referenceFiles) && l.referenceFiles.length > 0 && (
                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] text-muted-foreground font-medium">Attached Design Files:</span>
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
                    ))}
                  </div>
                </div>

                {/* Commercial Pricing Review Inputs — only while awaiting internal approval */}
                {reviewOrder.status === "PENDING_APPROVAL" && (
                <div className="p-4 border rounded-lg bg-muted/40 space-y-3">
                  <h4 className="font-semibold text-sm flex items-center gap-1.5">
                    <DollarSign className="h-4 w-4 text-emerald-600" /> Commercial Price Review
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <span className="text-xs text-muted-foreground">Sales Rep Proposed Price</span>
                      <p className="font-mono text-lg font-bold text-foreground">
                        {formatKWD(reviewOrder.proposedTotal || reviewOrder.total)}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Original quote proposed by sales rep is preserved in history.
                      </p>
                    </div>
                    <div className="sm:col-span-2">
                      <LinePriceReview order={reviewOrder} value={lineTotals} onChange={setLineTotals} />
                    </div>
                  </div>

                  <FormField label="Manager Remarks / Approval Notes">
                    <Input
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="e.g. Price confirmed, approved for production..."
                      className="bg-background"
                    />
                  </FormField>
                </div>
                )}

                {reviewOrder.status === "PENDING_APPROVAL" && (
                  <MaterialSourcingSection orderId={reviewOrder.id} value={materialSources} onChange={setMaterialSources} />
                )}

                {/* Quote sent → customer response → clichés → send to production */}
                <CustomerQuoteSection
                  order={reviewOrder}
                  onUpdate={applyOrderUpdate}
                  canMakeOffer
                  editHref={`/dashboard/manager/orders/${reviewOrder.id}/edit`}
                  onClosed={closeReviewAndReload}
                />
                <OrderBillingSummary order={reviewOrder} base="/dashboard/manager" canCreateDelivery />

                <OrderTimeline orderId={reviewOrder.id} refreshKey={reviewOrder.updatedAt} />

                {/* Approval History Trail */}
                <div>
                  <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-primary" /> Previous Approval History
                  </h4>
                  {Array.isArray(reviewOrder.approvals) && reviewOrder.approvals.length > 0 ? (
                    <div className="border rounded-md divide-y max-h-40 overflow-y-auto">
                      {reviewOrder.approvals.map((app, aIdx) => (
                        <div key={app.id || aIdx} className="p-2.5 text-xs space-y-1">
                          <div className="flex items-center justify-between font-semibold">
                            <span>Status: {app.status}</span>
                            <span className="text-muted-foreground text-[11px]">
                              {formatDateTime(app.reviewedAt || app.createdAt)}
                            </span>
                          </div>
                          {app.remarks && <p className="text-muted-foreground">"{app.remarks}"</p>}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground italic border p-3 rounded">
                      No previous approval attempts.
                    </p>
                  )}
                </div>
              </div>

              {reviewOrder.status === "PENDING_APPROVAL" ? (
                <DialogFooter className="flex items-center justify-between sm:justify-between w-full">
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => handleApproveOrReject("REJECT")}
                    disabled={submittingReview}
                  >
                    <XCircle className="h-4 w-4" /> Reject Proposal
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" onClick={() => setReviewOrder(null)}>
                      Cancel
                    </Button>
                    <Button
                      onClick={() => handleApproveOrReject("APPROVE")}
                      disabled={submittingReview}
                    >
                      {submittingReview ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      Approve Order
                    </Button>
                  </div>
                </DialogFooter>
              ) : (
                <DialogFooter>
                  <Button variant="outline" onClick={() => setReviewOrder(null)}>
                    Close
                  </Button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
