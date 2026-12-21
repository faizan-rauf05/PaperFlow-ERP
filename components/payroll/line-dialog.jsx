"use client";

import { useEffect, useMemo, useState } from "react";
import { FileText, Loader2, Plus, RefreshCw, Trash2, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { shortDate } from "@/components/billing/shared";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { formatKwd } from "@/lib/billing";
import { businessDateString } from "@/lib/business-time";
import {
  DEFAULT_FIXED_OVERTIME,
  OVERTIME_TYPES,
  PAY_METHODS,
  hourlyRate,
  monthBounds,
  overtimeAmount,
  overtimeTypeLabel,
  payMethodLabel,
} from "@/lib/payroll";
import { adjustmentSchema, overtimeSchema } from "@/lib/validations/payroll";
import { validateForm } from "@/lib/validations/form-utils";

const money = (n) => Number(n).toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

function Row({ label, value, strong }) {
  return (
    <div className={`flex items-center justify-between py-1 text-sm ${strong ? "font-semibold border-t mt-1 pt-2" : ""}`}>
      <span className={strong ? "" : "text-muted-foreground"}>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

/** Add-overtime form: starts on Fixed with the standard amount; type is chosen for every entry. */
function OvertimeForm({ line, run, onDone }) {
  const initialDate = () => {
    const today = businessDateString();
    return today.startsWith(run.month) ? today : monthBounds(run.month).first;
  };
  const blank = () => ({ date: initialDate(), type: "FIXED", fixedAmount: String(DEFAULT_FIXED_OVERTIME), hours: "", note: "" });
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const { first, last } = monthBounds(run.month);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const rate = hourlyRate(line.basicSalary, run.daysPerMonth, run.standardHours);
  const preview = useMemo(() => {
    const hours = Number(form.hours);
    if (form.type !== "FIXED" && !(hours > 0)) return null;
    if (form.type === "FIXED" && !(Number(form.fixedAmount) > 0)) return null;
    return overtimeAmount({
      type: form.type,
      hours,
      fixedAmount: Number(form.fixedAmount),
      basicSalary: line.basicSalary,
      daysPerMonth: run.daysPerMonth,
      standardHours: run.standardHours,
    });
  }, [form, line.basicSalary, run.daysPerMonth, run.standardHours]);

  async function submit() {
    const result = validateForm(overtimeSchema, form);
    if (!result.success) return setErrors(result.errors);
    if (form.date < first || form.date > last) return setErrors({ date: "The date must be in the payroll month" });
    setSaving(true);
    try {
      await api.post(`/payroll/lines/${line.id}/overtime`, form);
      setForm((f) => ({ ...blank(), date: f.date, type: f.type, fixedAmount: f.type === "FIXED" ? f.fixedAmount : String(DEFAULT_FIXED_OVERTIME) }));
      onDone();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3 rounded-md border bg-muted/30 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Date" error={errors.date}>
          <Input type="date" min={first} max={last} value={form.date} onChange={set("date")} />
        </FormField>
        <FormField label="Type">
          <SegmentedChoice
            options={OVERTIME_TYPES.map((t) => ({ value: t.value, label: t.short }))}
            value={form.type}
            onChange={(type) => {
              setForm((f) => ({ ...f, type }));
              setErrors({});
            }}
          />
        </FormField>
        {form.type === "FIXED" ? (
          <FormField label="Amount (KWD)" error={errors.fixedAmount}>
            <Input type="number" inputMode="decimal" step="0.001" min="0" value={form.fixedAmount} onChange={set("fixedAmount")} />
          </FormField>
        ) : (
          <FormField
            label="Hours"
            error={errors.hours}
            hint={`Hourly rate ${money(rate)} KWD${form.type === "DOUBLE_HOURLY" ? ` · double ${money(rate * 2)} KWD` : ""}`}
          >
            <Input type="number" inputMode="decimal" step="0.25" min="0" value={form.hours} onChange={set("hours")} placeholder="e.g. 3" />
          </FormField>
        )}
        <FormField label="Note" error={errors.note}>
          <Input value={form.note} maxLength={200} onChange={set("note")} placeholder="Optional" />
        </FormField>
      </div>
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{preview !== null ? `This entry: ${money(preview)} KWD` : ""}</p>
        <Button size="sm" onClick={submit} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add overtime
        </Button>
      </div>
    </div>
  );
}

function AdjustmentForm({ lineId, onDone }) {
  const [form, setForm] = useState({ kind: "DEDUCTION", amount: "", note: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  async function submit() {
    const result = validateForm(adjustmentSchema, form);
    if (!result.success) return setErrors(result.errors);
    setSaving(true);
    try {
      await api.post(`/payroll/lines/${lineId}/adjustments`, form);
      setForm((f) => ({ ...f, amount: "", note: "" }));
      onDone();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3 rounded-md border bg-muted/30 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Type">
          <SegmentedChoice
            options={[
              { value: "DEDUCTION", label: "Deduction" },
              { value: "BONUS", label: "Bonus" },
            ]}
            value={form.kind}
            onChange={(kind) => setForm((f) => ({ ...f, kind }))}
          />
        </FormField>
        <FormField label="Amount (KWD)" error={errors.amount}>
          <Input type="number" inputMode="decimal" step="0.001" min="0" value={form.amount} onChange={set("amount")} placeholder="0.000" />
        </FormField>
        <FormField label="Note" required error={errors.note} className="sm:col-span-2">
          <Input value={form.note} maxLength={200} onChange={set("note")} placeholder={form.kind === "DEDUCTION" ? "e.g. Absent 2 days" : "e.g. Target bonus"} />
        </FormField>
      </div>
      <div className="flex justify-end">
        <Button size="sm" onClick={submit} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add {form.kind === "BONUS" ? "bonus" : "deduction"}
        </Button>
      </div>
    </div>
  );
}

/**
 * One employee's month: pay summary, overtime and adjustments. Editable only
 * while the payroll is a draft.
 */
export function LineDialog({ line, run, open, onOpenChange, onChanged }) {
  const editable = run.status === "DRAFT";
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) setBusy(false);
  }, [open]);

  if (!line) return null;

  async function call(fn, success) {
    setBusy(true);
    try {
      await fn();
      if (success) toast.success(success);
      onChanged();
      return true;
    } catch (e) {
      toast.error(getApiErrorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  const bonuses = line.adjustments.filter((a) => a.kind === "BONUS");
  const deductions = line.adjustments.filter((a) => a.kind === "DEDUCTION");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {line.employeeName} <span className="text-muted-foreground font-normal">· {line.employeeNo}</span>
          </DialogTitle>
          <DialogDescription>
            {line.jobTitle}. Hourly rate {money(hourlyRate(line.basicSalary, run.daysPerMonth, run.standardHours))} KWD ({money(line.basicSalary)} ÷ {run.daysPerMonth} days ÷ {Number(run.standardHours)} hours).
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-md border p-3">
          <Row label="Basic salary" value={formatKwd(line.basicSalary)} />
          <Row label="Allowance" value={formatKwd(line.allowance)} />
          <Row label="Overtime" value={formatKwd(line.overtimeTotal)} />
          <Row label="Bonus" value={formatKwd(line.bonusTotal)} />
          <Row label="Deductions" value={`- ${formatKwd(line.deductionTotal)}`} />
          <Row strong label="Net pay" value={formatKwd(line.netPay)} />
          {Number(line.bank) > 0 && <Row label="Paid by bank transfer" value={formatKwd(line.bank)} />}
          {Number(line.cash) > 0 && <Row label="Paid in cash" value={formatKwd(line.cash)} />}
          {line.paidAt && <Row label="Paid" value={`${shortDate(line.paidAt)} · ${payMethodLabel(line.paymentMethod)}`} />}
        </div>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Overtime</h3>
          {line.overtime.length === 0 ? (
            <p className="text-sm text-muted-foreground">No overtime this month.</p>
          ) : (
            <ul className="divide-y rounded-md border">
              {line.overtime.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span className="min-w-0">
                    {shortDate(o.date)} <Badge variant="outline" className="ml-1">{overtimeTypeLabel(o.type)}</Badge>
                    {o.hours ? <span className="ml-2 text-muted-foreground">{Number(o.hours)} h</span> : null}
                    {o.note ? <span className="ml-2 text-muted-foreground">· {o.note}</span> : null}
                  </span>
                  <span className="flex items-center gap-2 tabular-nums">
                    {formatKwd(o.amount)}
                    {editable && (
                      <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Delete overtime" disabled={busy} onClick={() => call(() => api.delete(`/payroll/lines/${line.id}/overtime/${o.id}`))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {editable && <OvertimeForm line={line} run={run} onDone={onChanged} />}
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Bonuses and deductions</h3>
          {line.adjustments.length === 0 ? (
            <p className="text-sm text-muted-foreground">None.</p>
          ) : (
            <ul className="divide-y rounded-md border">
              {[...deductions, ...bonuses].map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span className="min-w-0">
                    <Badge variant="outline" className={a.kind === "BONUS" ? "text-emerald-700 dark:text-emerald-300" : "text-destructive"}>
                      {a.kind === "BONUS" ? "Bonus" : "Deduction"}
                    </Badge>
                    <span className="ml-2">{a.note}</span>
                  </span>
                  <span className="flex items-center gap-2 tabular-nums">
                    {a.kind === "BONUS" ? "" : "- "}
                    {formatKwd(a.amount)}
                    {editable && (
                      <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Delete entry" disabled={busy} onClick={() => call(() => api.delete(`/payroll/lines/${line.id}/adjustments/${a.id}`))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {editable && <AdjustmentForm lineId={line.id} onDone={onChanged} />}
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Payment</h3>
          <p className="text-sm text-muted-foreground">Overtime and bonuses are always paid in cash. Salary (basic + allowance − deductions) is paid the way chosen here.</p>
          <div className="flex flex-wrap items-center gap-3">
            <Select
              value={line.paymentMethod}
              disabled={!editable || busy}
              onValueChange={(paymentMethod) => call(() => api.put(`/payroll/lines/${line.id}`, { paymentMethod }))}
            >
              <SelectTrigger className="w-44" aria-label="Salary paid by">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAY_METHODS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button asChild variant="outline" size="sm">
              <a href={`/api/payroll/lines/${line.id}/payslip`} target="_blank" rel="noreferrer">
                <FileText className="h-4 w-4" /> Payslip PDF
              </a>
            </Button>
            {editable && (
              <>
                <Button variant="outline" size="sm" disabled={busy} onClick={() => call(() => api.post(`/payroll/lines/${line.id}/resync`), "Pay details refreshed")}>
                  <RefreshCw className="h-4 w-4" /> Use current salary
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive"
                  disabled={busy}
                  onClick={async () => {
                    if (await call(() => api.delete(`/payroll/lines/${line.id}`), `${line.employeeName} removed from this payroll`)) onOpenChange(false);
                  }}
                >
                  <UserMinus className="h-4 w-4" /> Remove from payroll
                </Button>
              </>
            )}
          </div>
          {editable && <p className="text-xs text-muted-foreground">This payroll keeps the salary as it was when created. After changing someone's salary, use "Use current salary" to update their line.</p>}
        </section>
      </DialogContent>
    </Dialog>
  );
}
