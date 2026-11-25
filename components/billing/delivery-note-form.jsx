"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, FieldError } from "@/components/ui/form-field";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { formatQty } from "@/lib/billing";
import { bagSizeLabel } from "@/lib/order-labels";
import { deliveryNoteSchema } from "@/lib/validations/billing";
import { validateForm } from "@/lib/validations/form-utils";
import { EmptyCard, ErrorBanner, LoadingBlock, PageHeading, useApiData } from "./shared";

/** Bags/cartons inputs pre-filled with everything still to deliver. */
function initialLines(order) {
  return Object.fromEntries(
    order.lines.map((l) => [
      l.id,
      {
        bags: l.remainingBags > 0 ? String(l.remainingBags) : "",
        cartons: l.remainingBags > 0 && l.remainingCartons > 0 ? String(l.remainingCartons) : "",
      },
    ]),
  );
}

export function DeliveryNoteForm({ base }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data, error, loading } = useApiData("/deliveries/deliverable-orders");
  const orders = useMemo(() => data?.orders ?? [], [data]);

  const [orderId, setOrderId] = useState("");
  const [lines, setLines] = useState({});
  const [fields, setFields] = useState({ driverName: "", vehicleNo: "", notes: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const order = orders.find((o) => o.id === orderId);

  function selectOrder(id) {
    setOrderId(id);
    setErrors({});
    const next = orders.find((o) => o.id === id);
    setLines(next ? initialLines(next) : {});
  }

  // Arriving from an order screen with ?orderId= preselects it.
  useEffect(() => {
    const preset = searchParams.get("orderId");
    if (preset && !orderId && orders.some((o) => o.id === preset)) selectOrder(preset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders]);

  function setLine(id, key, value) {
    setLines((prev) => ({ ...prev, [id]: { ...prev[id], [key]: value } }));
    setErrors((prev) => ({ ...prev, [`line.${id}`]: undefined, lines: undefined }));
  }

  async function submit(e) {
    e.preventDefault();
    if (!order) {
      setErrors({ orderId: "Choose an order" });
      return;
    }
    const payload = {
      orderId,
      ...fields,
      lines: order.lines.map((l) => ({ orderLineId: l.id, bags: lines[l.id]?.bags ?? "", cartons: lines[l.id]?.cartons ?? "" })),
    };
    const result = validateForm(deliveryNoteSchema, payload);
    const lineErrors = {};
    order.lines.forEach((l, i) => {
      const message = result.success ? null : result.errors[`lines.${i}.bags`] || result.errors[`lines.${i}.cartons`];
      const bags = Number(lines[l.id]?.bags || 0);
      if (message) lineErrors[`line.${l.id}`] = message;
      else if (bags > l.remainingBags) lineErrors[`line.${l.id}`] = `Only ${formatQty(l.remainingBags)} bags left`;
    });
    const formErrors = result.success ? {} : result.errors;
    if (!result.success || Object.keys(lineErrors).length) {
      setErrors({ ...formErrors, ...lineErrors });
      return;
    }

    setSaving(true);
    try {
      const { data: res } = await api.post("/deliveries", payload);
      toast.success(`${res.deliveryNote.deliveryNo} created`);
      router.push(`${base}/deliveries/${res.deliveryNote.id}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6 max-w-5xl">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href={`${base}/deliveries`}>
            <ArrowLeft className="h-4 w-4" /> Deliveries
          </Link>
        </Button>
      </div>
      <PageHeading
        title="New delivery note"
        description="Choose an order, then how many bags of each packed line go on this delivery."
      />
      <ErrorBanner message={error} />

      {loading ? (
        <LoadingBlock text="Loading orders ready to deliver…" />
      ) : orders.length === 0 ? (
        <EmptyCard text="No order has packed bags waiting to be delivered." />
      ) : (
        <>
          <FormField label="Order" required error={errors.orderId} className="max-w-md">
            <SearchableSelect
              value={orderId}
              onValueChange={selectOrder}
              options={orders.map((o) => ({ value: o.id, label: `${o.orderNo} · ${o.customer?.name ?? ""}` }))}
              placeholder="Select an order…"
              searchPlaceholder="Search order or customer…"
              error={Boolean(errors.orderId)}
            />
          </FormField>

          {order && (
            <>
              <div className="rounded-lg border bg-card overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Line</TableHead>
                      <TableHead className="text-right">Passed QC</TableHead>
                      <TableHead className="text-right">Delivered</TableHead>
                      <TableHead className="text-right">Left</TableHead>
                      <TableHead className="w-36">Bags now</TableHead>
                      <TableHead className="w-28">Cartons</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {order.lines.map((l) => {
                      const deliverable = l.remainingBags > 0;
                      const lineError = errors[`line.${l.id}`];
                      return (
                        <TableRow key={l.id} className={deliverable ? "" : "opacity-60"}>
                          <TableCell>
                            <p className="font-medium">
                              Line {l.lineNo} · {bagSizeLabel(l)}
                            </p>
                            <p className="text-caption">
                              {l.withHandle ? "With handle" : "No handle"} · {l.colorCount > 0 ? `${l.colorCount} colors` : "Plain"}
                              {!l.isPacked && " · not packed yet"}
                            </p>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{formatQty(l.passedBags)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatQty(l.deliveredBags)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatQty(l.remainingBags)}</TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              inputMode="numeric"
                              min="0"
                              max={l.remainingBags}
                              value={lines[l.id]?.bags ?? ""}
                              onChange={(e) => setLine(l.id, "bags", e.target.value)}
                              disabled={!deliverable}
                              aria-label={`Bags for line ${l.lineNo}`}
                              aria-invalid={Boolean(lineError)}
                              className={lineError ? "border-destructive" : ""}
                            />
                            <FieldError message={lineError} className="mt-1" />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              inputMode="numeric"
                              min="0"
                              value={lines[l.id]?.cartons ?? ""}
                              onChange={(e) => setLine(l.id, "cartons", e.target.value)}
                              disabled={!deliverable}
                              aria-label={`Cartons for line ${l.lineNo}`}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <FieldError message={errors.lines} />

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Driver" error={errors.driverName}>
                  <Input value={fields.driverName} maxLength={100} onChange={(e) => setFields({ ...fields, driverName: e.target.value })} />
                </FormField>
                <FormField label="Vehicle number" error={errors.vehicleNo}>
                  <Input value={fields.vehicleNo} maxLength={30} onChange={(e) => setFields({ ...fields, vehicleNo: e.target.value })} />
                </FormField>
                <FormField label="Notes" error={errors.notes} className="sm:col-span-2">
                  <Textarea
                    value={fields.notes}
                    maxLength={500}
                    onChange={(e) => setFields({ ...fields, notes: e.target.value })}
                    placeholder="Printed on the delivery note"
                  />
                </FormField>
              </div>

              <div className="flex justify-end gap-2">
                <Button asChild variant="outline">
                  <Link href={`${base}/deliveries`}>Cancel</Link>
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create delivery note
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </form>
  );
}
