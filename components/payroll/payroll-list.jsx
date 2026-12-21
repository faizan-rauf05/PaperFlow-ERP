"use client";

import { PaginationBar } from "@/components/shared/pagination-bar";
import { useClientPaging } from "@/hooks/use-page-size";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyCard, ErrorBanner, LoadingBlock, PageHeading, ReloadButton, useApiData } from "@/components/billing/shared";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { formatKwd } from "@/lib/billing";
import { businessDateString } from "@/lib/business-time";
import { monthLabel, runStatusMeta } from "@/lib/payroll";
import { createRunSchema } from "@/lib/validations/payroll";
import { validateForm } from "@/lib/validations/form-utils";

export function PayrollStatusBadge({ status, paidCount = 0 }) {
  const meta = runStatusMeta(status, paidCount);
  return (
    <Badge variant="outline" className={meta?.className}>
      {meta?.label ?? status}
    </Badge>
  );
}

function NewRunDialog({ open, onOpenChange, base, existingMonths }) {
  const router = useRouter();
  const [month, setMonth] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setMonth(businessDateString().slice(0, 7));
      setError("");
    }
  }, [open]);

  async function submit() {
    const result = validateForm(createRunSchema, { month });
    if (!result.success) return setError(result.errors.month);
    if (existingMonths.includes(month)) return setError(`There is already a payroll for ${monthLabel(month)}`);
    setSaving(true);
    try {
      const { data } = await api.post("/payroll", { month });
      if (data.withoutSalary?.length) {
        toast.message(`${data.withoutSalary.length} employee(s) have no salary set and were left out`, {
          description: data.withoutSalary.slice(0, 4).join(", ") + (data.withoutSalary.length > 4 ? "…" : ""),
        });
      }
      router.push(`${base}/payroll/${data.run.id}`);
    } catch (e) {
      toast.error(getApiErrorMessage(e));
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New payroll</DialogTitle>
          <DialogDescription>
            Starts a draft with everyone who works here and has a salary set. You then add overtime, bonuses and deductions before approval.
          </DialogDescription>
        </DialogHeader>
        <FormField label="Month" required error={error}>
          <Input
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setError("");
            }}
          />
        </FormField>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Create payroll
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Payroll months for HR or Admin. `base` = that dashboard's path. */
export function PayrollList({ base }) {
  const router = useRouter();
  const { data, error, loading, reload } = useApiData("/payroll");
  const [creating, setCreating] = useState(false);
  const runs = data?.runs ?? [];
  const { rows: pageRuns, bar } = useClientPaging(runs);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Payroll"
        description="One payroll per month. HR prepares it, Admin approves it, then each employee is marked paid."
        actions={
          <>
            <ReloadButton onClick={reload} loading={loading} />
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> New payroll
            </Button>
          </>
        }
      />

      <ErrorBanner message={error} />

      {loading && !data ? (
        <LoadingBlock text="Loading payroll…" />
      ) : runs.length === 0 ? (
        <EmptyCard text="No payroll yet. Set each employee's salary on their record, then create the first month." />
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead className="text-right">Employees</TableHead>
                <TableHead className="text-right">Total net pay</TableHead>
                <TableHead>Paid</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRuns.map((r) => (
                <TableRow key={r.id} className="cursor-pointer" onClick={() => router.push(`${base}/payroll/${r.id}`)}>
                  <TableCell className="font-medium">
                    <Link href={`${base}/payroll/${r.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">
                      {monthLabel(r.month)}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{r.employees}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatKwd(r.totalNet)}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {r.status === "DRAFT" ? "—" : `${r.paidCount} of ${r.employees}`}
                  </TableCell>
                  <TableCell>
                    <PayrollStatusBadge status={r.status} paidCount={r.paidCount} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <PaginationBar {...bar} />

      <NewRunDialog open={creating} onOpenChange={setCreating} base={base} existingMonths={runs.map((r) => r.month)} />
    </div>
  );
}
