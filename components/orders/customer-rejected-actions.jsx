"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Archive, Loader2, Pencil, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { LinePriceReview, initialLineTotals } from "@/components/orders/line-price-review";

/**
 * What to do once the customer has rejected the quote:
 * - Make a New Offer (approvers): re-price the lines, starting from the
 *   rejected quote's prices, and generate a new quote.
 * - Edit Order: change the order itself; it goes back for approval.
 * - Close Order: archive it. Confirmed twice (dialog + tick box) so a
 *   mis-tap can't close an order; it can still be unarchived later.
 */
export function CustomerRejectedActions({ order, canMakeOffer, editHref, onUpdate, onClosed }) {
  const [makingOffer, setMakingOffer] = useState(false);
  const [lineTotals, setLineTotals] = useState({});
  const [offerRemarks, setOfferRemarks] = useState("");
  const [submittingOffer, setSubmittingOffer] = useState(false);

  const [closeOpen, setCloseOpen] = useState(false);
  const [closeConfirmed, setCloseConfirmed] = useState(false);
  const [closeReason, setCloseReason] = useState("");
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    setMakingOffer(false);
    setOfferRemarks("");
  }, [order.id]);

  function startOffer() {
    setLineTotals(initialLineTotals(order));
    setOfferRemarks("");
    setMakingOffer(true);
  }

  async function submitOffer() {
    setSubmittingOffer(true);
    try {
      const { data } = await api.post(`/orders/${order.id}/approve`, {
        action: "APPROVE",
        lineTotals,
        remarks: offerRemarks.trim() || "New offer after the customer rejected the quote",
      });
      setMakingOffer(false);
      onUpdate(data.order);
      toast.success("New offer ready — quote generated", {
        description: "Mark it as sent once you've shared it with the customer.",
      });
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Failed to make the new offer"));
    } finally {
      setSubmittingOffer(false);
    }
  }

  function openClose() {
    setCloseConfirmed(false);
    setCloseReason("");
    setCloseOpen(true);
  }

  async function submitClose() {
    setClosing(true);
    try {
      const { data } = await api.post(`/orders/${order.id}/archive`, {
        archived: true,
        reason: closeReason.trim() || undefined,
      });
      setCloseOpen(false);
      toast.success(`${order.orderNo} closed and archived`);
      (onClosed || onUpdate)(data.order);
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Failed to close the order"));
    } finally {
      setClosing(false);
    }
  }

  return (
    <div className="space-y-2.5 pt-2 border-t">
      <div>
        <p className="text-sm font-semibold text-foreground">The customer rejected this quote — what next?</p>
        <p className="text-muted-foreground">
          {canMakeOffer
            ? "Make them a new offer at a different price, change the order itself, or close it."
            : "Change the order and re-submit it for approval, or close it."}
        </p>
      </div>

      {makingOffer ? (
        <div className="space-y-2.5 rounded-md border bg-muted/40 p-3">
          <LinePriceReview order={order} value={lineTotals} onChange={setLineTotals} newOffer />
          <Input
            value={offerRemarks}
            onChange={(e) => setOfferRemarks(e.target.value)}
            placeholder="What changed in this offer? (optional — shown on the timeline)"
            className="h-8 bg-background text-xs"
          />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setMakingOffer(false)} disabled={submittingOffer}>
              Back
            </Button>
            <Button size="sm" onClick={submitOffer} disabled={submittingOffer}>
              {submittingOffer ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Tag className="h-3.5 w-3.5" />}
              Create New Quote
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {canMakeOffer && (
            <Button size="sm" onClick={startOffer}>
              <Tag className="h-3.5 w-3.5" /> Make a New Offer
            </Button>
          )}
          {editHref && (
            <Button size="sm" variant="outline" asChild>
              <Link href={editHref}>
                <Pencil className="h-3.5 w-3.5" /> Edit Order
              </Link>
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="text-destructive hover:text-destructive sm:ml-auto"
            onClick={openClose}
          >
            <Archive className="h-3.5 w-3.5" /> Close Order
          </Button>
        </div>
      )}

      <Dialog open={closeOpen} onOpenChange={(open) => !closing && setCloseOpen(open)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Close order {order.orderNo}?</DialogTitle>
            <DialogDescription>
              The order is archived as rejected by the customer and leaves the active list. Nothing is deleted, and it
              can be restored from the Archived tab.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <Textarea
              placeholder="Reason (optional — shown on the timeline)"
              value={closeReason}
              onChange={(e) => setCloseReason(e.target.value)}
              rows={2}
            />
            <label className="flex items-start gap-2 text-sm cursor-pointer">
              <Checkbox
                checked={closeConfirmed}
                onCheckedChange={(v) => setCloseConfirmed(v === true)}
                className="mt-0.5"
              />
              <span>Yes, close this order — the customer won't go ahead with it.</span>
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCloseOpen(false)} disabled={closing}>
              Keep Order Open
            </Button>
            <Button variant="destructive" onClick={submitClose} disabled={!closeConfirmed || closing}>
              {closing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />}
              Close Order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
