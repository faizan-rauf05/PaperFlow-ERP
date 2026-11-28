"use client";

import { useEffect, useState } from "react";
import { Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { Detail } from "@/components/billing/shared";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { formatKwd } from "@/lib/billing";
import { PAY_METHODS, payMethodLabel } from "@/lib/payroll";
import { employeePaySchema } from "@/lib/validations/payroll";
import { validateForm } from "@/lib/validations/form-utils";

function PayDialog({ open, onOpenChange, employee, onDone }) {
  const [form, setForm] = useState({ basicSalary: "", allowance: "", paymentMethod: "CASH" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      basicSalary: employee.basicSalary == null ? "" : String(employee.basicSalary),
      allowance: Number(employee.allowance) ? String(employee.allowance) : "",
      paymentMethod: employee.paymentMethod ?? "CASH",
    });
    setErrors({});
  }, [open, employee]);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  async function submit() {
    const result = validateForm(employeePaySchema, form);
    if (!result.success) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    try {
      await api.put(`/employees/${employee.id}/pay`, form);
      toast.success("Pay details saved");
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
          <DialogTitle>Pay details — {employee.fullName}</DialogTitle>
          <DialogDescription>Monthly amounts in KWD. Leave the basic salary blank to keep this person off payroll.</DialogDescription>
        </DialogHeader>
        <FormField label="Basic salary (KWD per month)" error={errors.basicSalary}>
          <Input type="number" inputMode="decimal" step="0.001" min="0" value={form.basicSalary} onChange={set("basicSalary")} placeholder="0.000" />
        </FormField>
        <FormField label="Allowance (KWD per month)" error={errors.allowance} hint="Fixed extra paid every month. Optional.">
          <Input type="number" inputMode="decimal" step="0.001" min="0" value={form.allowance} onChange={set("allowance")} placeholder="0.000" />
        </FormField>
        <FormField label="Paid by" error={errors.paymentMethod}>
          <SegmentedChoice options={PAY_METHODS} value={form.paymentMethod} onChange={(v) => setForm((f) => ({ ...f, paymentMethod: v }))} />
        </FormField>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Salary details of an employee — HR and Admin. Overtime is entered on the monthly payroll, not here. */
export function PayCard({ employee, onChanged }) {
  const [open, setOpen] = useState(false);
  const onPayroll = employee.basicSalary !== null && employee.basicSalary !== undefined;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Pay</CardTitle>
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          <Pencil className="h-4 w-4" /> {onPayroll ? "Edit" : "Set up"}
        </Button>
      </CardHeader>
      <CardContent className="grid gap-4">
        {onPayroll ? (
          <>
            <Detail label="Basic salary">{formatKwd(employee.basicSalary)}</Detail>
            <Detail label="Allowance">{Number(employee.allowance) ? formatKwd(employee.allowance) : "None"}</Detail>
            <Detail label="Paid by">{payMethodLabel(employee.paymentMethod)}</Detail>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No salary set, so this person is not included in payroll.</p>
        )}
      </CardContent>
      <PayDialog open={open} onOpenChange={setOpen} employee={employee} onDone={onChanged} />
    </Card>
  );
}
