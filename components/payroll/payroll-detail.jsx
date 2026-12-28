"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BadgeCheck, CheckCircle2, Eye, FileSpreadsheet, Loader2, Pencil, Plus, RotateCcw, Trash2, Undo2, Wallet } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FilterChips } from "@/components/shared/list-controls";
import { EmptyCard, ErrorBanner, LoadingBlock, PageHeading, ReloadButton, shortDate, useApiData } from "@/components/billing/shared";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { formatKwd } from "@/lib/billing";
import { businessDateString } from "@/lib/business-time";
import { PAY_METHODS, fromFils, monthLabel, toFils } from "@/lib/payroll";
import { markManyPaidSchema, markPaidSchema } from "@/lib/validations/payroll";
import { validateForm } from "@/lib/validations/form-utils";
import { LineDialog } from "./line-dialog";
import { PayrollStatusBadge } from "./payroll-list";
import { StatusBadge } from "@/components/shared/status-badge";

function Stat({ label, value, tone }) {
  return (
    <Card>
      <CardContent className="py-4">
        <p className="text-caption">{label}</p>
        <p className={`text-lg font-semibold tabular-nums mt-1 ${tone ?? ""}`}>{value}</p>
      </CardContent>
    </Card>
  );
}

const sumNet = (lines) => fromFils(lines.reduce((acc, l) => acc + toFils(l.netPay), 0));

function AddEmployeeDialog({ open, onOpenChange, runId, onDone }) {
  const { data, loading } = useApiData(open ? `/payroll/${runId}/addable-employees` : null);
  const [employeeId, setEmployeeId] = useState("");
  const [saving, setSaving] = useState(false);
  const employees = data?.employees ?? [];

  async function submit() {
    if (!employeeId) return;
    setSaving(true);
    try {
      await api.post(`/payroll/${runId}/lines`, { employeeId });
      setEmployeeId("");
      onOpenChange(false);
      onDone();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add an employee</DialogTitle>
          <DialogDescription>For someone who joined, left or came back during the month. Only employees with a salary set are listed.</DialogDescription>
        </DialogHeader>
        <FormField label="Employee">
          <Select value={employeeId} onValueChange={setEmployeeId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder={loading ? "Loading…" : employees.length ? "Choose an employee" : "Nobody left to add"} />
            </SelectTrigger>
            <SelectContent>
              {employees.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.employeeNo} · {e.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving || !employeeId}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Add
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Records that one employee has been paid: the date and how. */
function PayLineDialog({ line, open, onOpenChange, onDone }) {
  const [date, setDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && line) {
      setDate(businessDateString());
      setPaymentMethod(line.paymentMethod);
      setError("");
    }
  }, [open, line]);

  async function submit() {
    const payload = { date, paymentMethod };
    const result = validateForm(markPaidSchema, payload);
    if (!result.success) return setError(result.errors.date || result.errors.paymentMethod);
    if (date > businessDateString()) return setError("The payment date cannot be in the future");
    setSaving(true);
    try {
      await api.post(`/payroll/lines/${line.id}/paid`, payload);
      toast.success(`${line.employeeName} marked paid`);
      onOpenChange(false);
      onDone();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (!line) return null;
  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark {line.employeeName} as paid</DialogTitle>
          <DialogDescription>
            {formatKwd(line.netPay)} · {line.employeeNo}
          </DialogDescription>
        </DialogHeader>
        <FormField label="Paid on" required error={error}>
          <Input type="date" max={businessDateString()} value={date} onChange={(e) => { setDate(e.target.value); setError(""); }} />
        </FormField>
        <FormField label="Paid by">
          <SegmentedChoice options={PAY_METHODS} value={paymentMethod} onChange={setPaymentMethod} />
        </FormField>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Mark paid
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Marks several unpaid employees paid at once: everyone, or only bank transfers, or only cash. */
function PayManyDialog({ run, open, onOpenChange, onDone }) {
  const [date, setDate] = useState("");
  const [scope, setScope] = useState("ALL");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const unpaid = run.lines.filter((l) => !l.paidAt);
  const scopes = [
    { value: "ALL", label: "Everyone unpaid", lines: unpaid },
    ...PAY_METHODS.map((m) => ({ value: m.value, label: `Only ${m.label.toLowerCase()}`, lines: unpaid.filter((l) => l.paymentMethod === m.value) })),
  ].filter((s) => s.lines.length > 0);
  const chosen = scopes.find((s) => s.value === scope) ?? scopes[0];

  useEffect(() => {
    if (open) {
      setDate(businessDateString());
      setScope("ALL");
      setError("");
    }
  }, [open]);

  async function submit() {
    const payload = { date, method: chosen.value === "ALL" ? "" : chosen.value };
    const result = validateForm(markManyPaidSchema, payload);
    if (!result.success) return setError(result.errors.date);
    if (date > businessDateString()) return setError("The payment date cannot be in the future");
    setSaving(true);
    try {
      await api.post(`/payroll/${run.id}/pay`, payload);
      toast.success(`${chosen.lines.length} employee${chosen.lines.length === 1 ? "" : "s"} marked paid`);
      onOpenChange(false);
      onDone();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (!chosen) return null;
  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark as paid</DialogTitle>
          <DialogDescription>Each person is recorded as paid the way their line says (cash or bank transfer).</DialogDescription>
        </DialogHeader>
        <FormField label="Who">
          <Select value={chosen.value} onValueChange={setScope}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {scopes.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label} ({s.lines.length} · {formatKwd(sumNet(s.lines))})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField label="Paid on" required error={error}>
          <Input type="date" max={businessDateString()} value={date} onChange={(e) => { setDate(e.target.value); setError(""); }} />
        </FormField>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Mark {chosen.lines.length} paid
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * One month's payroll. HR and Admin edit a draft; `canApprove` (Admin) approves
 * and reopens it. After approval each employee is marked paid. `base` = the dashboard path.
 */
export function PayrollDetail({ id, base, canApprove }) {
  const router = useRouter();
  const { data, error, loading, reload } = useApiData(`/payroll/${id}`);
  const run = data?.run;
  const [openLineId, setOpenLineId] = useState(null);
  const [payLineId, setPayLineId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [payingMany, setPayingMany] = useState(false);
  const [confirm, setConfirm] = useState(null); // { type: approve | reopen | delete | undo, lineId? }
  const [busy, setBusy] = useState(false);
  const [stateFilter, setStateFilter] = useState("ALL");
  const [methodFilter, setMethodFilter] = useState("ALL");

  const lines = run?.lines ?? [];
  const openLine = lines.find((l) => l.id === openLineId) ?? null;
  const payLine = lines.find((l) => l.id === payLineId) ?? null;
  const undoLine = confirm?.lineId ? lines.find((l) => l.id === confirm.lineId) : null;
  const isDraft = run?.status === "DRAFT";

  const visible = useMemo(
    () =>
      lines.filter(
        (l) =>
          (methodFilter === "ALL" || l.paymentMethod === methodFilter) &&
          (stateFilter === "ALL" || (stateFilter === "PAID" ? Boolean(l.paidAt) : !l.paidAt)),
      ),
    [lines, methodFilter, stateFilter],
  );
  const unpaidCount = lines.filter((l) => !l.paidAt).length;
  const paidCount = lines.length - unpaidCount;

  const ACTIONS = {
    approve: {
      title: "Approve this payroll?",
      text: "Amounts are locked once approved. After that, each employee is marked paid.",
      label: "Approve",
      run: () => api.post(`/payroll/${id}/approve`),
      done: "Payroll approved",
    },
    reopen: {
      title: "Reopen this payroll?",
      text: "It goes back to a draft so amounts can be corrected, and needs approving again.",
      label: "Reopen",
      run: () => api.post(`/payroll/${id}/reopen`),
      done: "Payroll reopened",
    },
    delete: {
      title: "Delete this draft?",
      text: "The draft and everything entered on it is removed.",
      label: "Delete draft",
      run: () => api.delete(`/payroll/${id}`),
      done: "Draft deleted",
    },
    undo: {
      title: `Undo the payment for ${undoLine?.employeeName ?? "this employee"}?`,
      text: "They go back to unpaid. Use this only if the payment was recorded by mistake.",
      label: "Undo payment",
      run: () => api.delete(`/payroll/lines/${confirm?.lineId}/paid`),
      done: "Payment undone",
    },
  };

  async function runConfirmed() {
    const action = ACTIONS[confirm.type];
    setBusy(true);
    try {
      await action.run();
      toast.success(action.done);
      if (confirm.type === "delete") return router.push(`${base}/payroll`);
      setConfirm(null);
      reload();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  }

  const canUndo = (l) => Boolean(l.paidAt) && (run.status !== "PAID" || canApprove);

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm">
        <Link href={`${base}/payroll`}>
          <ArrowLeft className="h-4 w-4" /> Payroll
        </Link>
      </Button>

      <ErrorBanner message={error} />
      {loading && !run ? (
        <LoadingBlock text="Loading payroll…" />
      ) : (
        run && (
          <>
            <PageHeading
              title={`Payroll — ${monthLabel(run.month)}`}
              description={`Hourly rate = salary ÷ ${run.daysPerMonth} days ÷ ${Number(run.standardHours)} hours.${run.approvedAt ? ` Approved ${shortDate(run.approvedAt)}.` : ""}`}
              actions={
                <>
                  <PayrollStatusBadge status={run.status} paidCount={run.totals.paidCount} />
                  <ReloadButton onClick={reload} loading={loading} />
                  <Button asChild variant="outline" size="sm">
                    <a href={`/api/payroll/${run.id}/export`} download>
                      <FileSpreadsheet className="h-4 w-4" /> Export Excel
                    </a>
                  </Button>
                  {isDraft && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
                        <Plus className="h-4 w-4" /> Add employee
                      </Button>
                      <Button variant="outline" size="sm" className="text-destructive" onClick={() => setConfirm({ type: "delete" })}>
                        <Trash2 className="h-4 w-4" /> Delete
                      </Button>
                      {canApprove && (
                        <Button size="sm" onClick={() => setConfirm({ type: "approve" })} disabled={lines.length === 0}>
                          <CheckCircle2 className="h-4 w-4" /> Approve
                        </Button>
                      )}
                    </>
                  )}
                  {!isDraft && (
                    <>
                      {canApprove && run.status === "APPROVED" && paidCount === 0 && (
                        <Button variant="outline" size="sm" onClick={() => setConfirm({ type: "reopen" })}>
                          <RotateCcw className="h-4 w-4" /> Reopen
                        </Button>
                      )}
                      {unpaidCount > 0 && (
                        <Button size="sm" onClick={() => setPayingMany(true)}>
                          <Wallet className="h-4 w-4" /> Mark as paid
                        </Button>
                      )}
                    </>
                  )}
                </>
              }
            />

            {isDraft && !canApprove && (
              <p className="text-sm text-muted-foreground">This is a draft. Click Edit on a row to add overtime, bonuses or deductions. When it is ready, ask Admin to approve it.</p>
            )}
            {isDraft && canApprove && (
              <p className="text-sm text-muted-foreground">This is a draft. Click Edit on a row to add overtime, bonuses or deductions, then approve it.</p>
            )}

            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              <Stat label="Employees" value={run.totals.employees} />
              <Stat label="Basic + allowance" value={formatKwd(run.totals.basic + run.totals.allowance)} />
              <Stat label="Overtime + bonus" value={formatKwd(run.totals.overtime + run.totals.bonus)} />
              <Stat label="Deductions" value={`- ${formatKwd(run.totals.deductions)}`} />
              <Stat label="Total net pay" value={formatKwd(run.totals.net)} tone="text-primary" />
            </div>

            {!isDraft && lines.length > 0 && (
              <Card>
                <CardContent className="space-y-2 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-medium">
                      Paid {paidCount} of {lines.length} employees
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {formatKwd(run.totals.paidNet)} of {formatKwd(run.totals.net)}
                    </span>
                  </div>
                  <Progress value={lines.length ? (paidCount / lines.length) * 100 : 0} />
                </CardContent>
              </Card>
            )}

            {lines.length === 0 ? (
              <EmptyCard text="Nobody is on this payroll. Set salaries on employee records, or add someone with Add employee." />
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  {!isDraft && (
                    <FilterChips
                      value={stateFilter}
                      onChange={setStateFilter}
                      label="Payment status"
                      options={[
                        { value: "ALL", label: "All", count: lines.length },
                        { value: "UNPAID", label: "Unpaid", count: unpaidCount },
                        { value: "PAID", label: "Paid", count: paidCount },
                      ]}
                    />
                  )}
                  <Select value={methodFilter} onValueChange={setMethodFilter}>
                    <SelectTrigger className="w-44" aria-label="Paid by">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All salary payment types</SelectItem>
                      {PAY_METHODS.map((m) => (
                        <SelectItem key={m.value} value={m.value}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="rounded-lg border bg-card overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>No.</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead className="text-right">Basic</TableHead>
                        <TableHead className="text-right">Allowance</TableHead>
                        <TableHead className="text-right">Overtime</TableHead>
                        <TableHead className="text-right">Bonus</TableHead>
                        <TableHead className="text-right">Deductions</TableHead>
                        <TableHead className="text-right">Net pay</TableHead>
                        <TableHead className="text-right">Bank transfer</TableHead>
                        <TableHead className="text-right">Cash</TableHead>
                        {!isDraft && <TableHead>Payment</TableHead>}
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visible.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={12} className="py-8 text-center text-sm text-muted-foreground">
                            No employees match these filters.
                          </TableCell>
                        </TableRow>
                      )}
                      {visible.map((l) => (
                        <TableRow key={l.id} className="cursor-pointer" onClick={() => setOpenLineId(l.id)}>
                          <TableCell className="tabular-nums">{l.employeeNo}</TableCell>
                          <TableCell className="font-medium">{l.employeeName}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatKwd(l.basicSalary)}</TableCell>
                          <TableCell className="text-right tabular-nums">{Number(l.allowance) ? formatKwd(l.allowance) : "—"}</TableCell>
                          <TableCell className="text-right tabular-nums">{Number(l.overtimeTotal) ? formatKwd(l.overtimeTotal) : "—"}</TableCell>
                          <TableCell className="text-right tabular-nums">{Number(l.bonusTotal) ? formatKwd(l.bonusTotal) : "—"}</TableCell>
                          <TableCell className="text-right tabular-nums">{Number(l.deductionTotal) ? `- ${formatKwd(l.deductionTotal)}` : "—"}</TableCell>
                          <TableCell className="text-right tabular-nums font-medium">{formatKwd(l.netPay)}</TableCell>
                          <TableCell className="text-right tabular-nums">{Number(l.bank) ? formatKwd(l.bank) : "—"}</TableCell>
                          <TableCell className="text-right tabular-nums">{Number(l.cash) ? formatKwd(l.cash) : "—"}</TableCell>
                          {!isDraft && (
                            <TableCell>
                              {l.paidAt ? (
                                <StatusBadge tone="success">
                                  <BadgeCheck className="h-3 w-3" /> Paid {shortDate(l.paidAt)}
                                </StatusBadge>
                              ) : (
                                <StatusBadge tone="attention">Unpaid</StatusBadge>
                              )}
                            </TableCell>
                          )}
                          <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-end gap-2">
                              {isDraft ? (
                                <Button variant="outline" size="sm" onClick={() => setOpenLineId(l.id)}>
                                  <Pencil className="h-4 w-4" /> Edit
                                </Button>
                              ) : (
                                <>
                                  <Button variant="ghost" size="sm" onClick={() => setOpenLineId(l.id)}>
                                    <Eye className="h-4 w-4" /> View
                                  </Button>
                                  {!l.paidAt ? (
                                    <Button variant="outline" size="sm" onClick={() => setPayLineId(l.id)}>
                                      <Wallet className="h-4 w-4" /> Mark paid
                                    </Button>
                                  ) : (
                                    canUndo(l) && (
                                      <Button variant="ghost" size="sm" onClick={() => setConfirm({ type: "undo", lineId: l.id })}>
                                        <Undo2 className="h-4 w-4" /> Undo
                                      </Button>
                                    )
                                  )}
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                    <TableFooter>
                      <TableRow>
                        <TableCell colSpan={2} className="font-semibold">
                          Total
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{formatKwd(run.totals.basic)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatKwd(run.totals.allowance)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatKwd(run.totals.overtime)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatKwd(run.totals.bonus)}</TableCell>
                        <TableCell className="text-right tabular-nums">{`- ${formatKwd(run.totals.deductions)}`}</TableCell>
                        <TableCell className="text-right tabular-nums font-semibold">{formatKwd(run.totals.net)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatKwd(run.totals.bank)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatKwd(run.totals.cash)}</TableCell>
                        <TableCell colSpan={isDraft ? 1 : 2} />
                      </TableRow>
                    </TableFooter>
                  </Table>
                </div>
              </>
            )}

            <LineDialog line={openLine} run={run} open={Boolean(openLine)} onOpenChange={(v) => !v && setOpenLineId(null)} onChanged={reload} />
            <AddEmployeeDialog open={adding} onOpenChange={setAdding} runId={run.id} onDone={reload} />
            <PayLineDialog line={payLine} open={Boolean(payLine)} onOpenChange={(v) => !v && setPayLineId(null)} onDone={reload} />
            <PayManyDialog run={run} open={payingMany} onOpenChange={setPayingMany} onDone={reload} />

            <AlertDialog open={Boolean(confirm)} onOpenChange={(v) => !v && !busy && setConfirm(null)}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{confirm && ACTIONS[confirm.type].title}</AlertDialogTitle>
                  <AlertDialogDescription>{confirm && ACTIONS[confirm.type].text}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={(e) => {
                      e.preventDefault();
                      runConfirmed();
                    }}
                    disabled={busy}
                  >
                    {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                    {confirm && ACTIONS[confirm.type].label}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )
      )}
    </div>
  );
}
