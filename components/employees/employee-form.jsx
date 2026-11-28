"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PageHeading } from "@/components/billing/shared";
import { scrollToFirstError, useUnsavedChangesGuard } from "@/components/unsaved-changes-guard";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { businessDateString } from "@/lib/business-time";
import { DEPARTMENTS, EMPLOYEE_STATUS_META, EMPLOYMENT_TYPES, GENDERS, isEnded, toDateInput } from "@/lib/employees";
import { employeeSchema } from "@/lib/validations/employee";
import { clearFieldError, validateForm } from "@/lib/validations/form-utils";

const TEXT_FIELDS = [
  "fullName",
  "nationality",
  "civilId",
  "passportNo",
  "phone",
  "personalEmail",
  "address",
  "emergencyContactName",
  "emergencyContactPhone",
  "emergencyContactRelation",
  "jobTitle",
  "endReason",
  "notes",
];
const DATE_FIELDS = ["dateOfBirth", "civilIdExpiry", "passportExpiry", "residencyExpiry", "joinDate", "endDate"];

function initialValues(employee) {
  const values = {
    gender: employee?.gender ?? "",
    department: employee?.department ?? "",
    employmentType: employee?.employmentType ?? "FULL_TIME",
    status: employee?.status ?? "ACTIVE",
  };
  for (const f of TEXT_FIELDS) values[f] = employee?.[f] ?? "";
  for (const f of DATE_FIELDS) values[f] = toDateInput(employee?.[f]);
  if (!employee) values.joinDate = businessDateString();
  return values;
}

function Section({ title, description, children }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">{children}</CardContent>
    </Card>
  );
}

/** Add (no `employee`) or edit an employee record. `base` = the role's dashboard path. */
export function EmployeeForm({ base, employee }) {
  const formRef = useRef(null);
  const [values, setValues] = useState(() => initialValues(employee));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const initialJson = useRef(JSON.stringify(values));
  const isDirty = JSON.stringify(values) !== initialJson.current;
  const backHref = employee ? `${base}/employees/${employee.id}` : `${base}/employees`;
  const { leaveTo, requestLeave, dialog } = useUnsavedChangesGuard(isDirty, { noun: "this employee" });

  const ended = isEnded(values.status);

  function set(field, value) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => clearFieldError(prev, field));
  }

  const text = (field, props = {}) => (
    <Input value={values[field]} onChange={(e) => set(field, e.target.value)} {...props} />
  );
  const date = (field) => <Input type="date" value={values[field]} onChange={(e) => set(field, e.target.value)} />;

  async function submit(e) {
    e.preventDefault();
    const result = validateForm(employeeSchema, values);
    if (!result.success) {
      setErrors(result.errors);
      scrollToFirstError(formRef.current);
      return;
    }
    setSaving(true);
    try {
      const { data } = employee
        ? await api.put(`/employees/${employee.id}`, values)
        : await api.post("/employees", values);
      toast.success(employee ? "Employee updated" : `${data.employee.employeeNo} added`);
      leaveTo(`${base}/employees/${data.employee.id}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-6 max-w-4xl">
      <Button asChild variant="ghost" size="sm">
        <Link href={backHref}>
          <ArrowLeft className="h-4 w-4" /> {employee ? employee.fullName : "Employees"}
        </Link>
      </Button>
      <PageHeading
        title={employee ? `Edit ${employee.fullName}` : "Add employee"}
        description={employee ? employee.employeeNo : "The employee number is given automatically when you save."}
      />

      <Section title="Job">
        <FormField label="Full name" required error={errors.fullName} className="sm:col-span-2">
          {text("fullName", { maxLength: 100 })}
        </FormField>
        <FormField label="Job title" required error={errors.jobTitle}>
          {text("jobTitle", { maxLength: 100, placeholder: "e.g. Machine operator" })}
        </FormField>
        <FormField label="Department" required error={errors.department}>
          <Select value={values.department} onValueChange={(v) => set("department", v)}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose a department" />
            </SelectTrigger>
            <SelectContent>
              {DEPARTMENTS.map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField label="Employment type" required error={errors.employmentType}>
          <SegmentedChoice
            options={EMPLOYMENT_TYPES}
            value={values.employmentType}
            onChange={(v) => set("employmentType", v)}
          />
        </FormField>
        <FormField label="Joining date" required error={errors.joinDate}>
          {date("joinDate")}
        </FormField>
        <FormField
          label="Status"
          required
          error={errors.status}
          hint="Resigned or Terminated asks for the last working day."
        >
          <Select value={values.status} onValueChange={(v) => set("status", v)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(EMPLOYEE_STATUS_META).map(([value, meta]) => (
                <SelectItem key={value} value={value}>
                  {meta.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        {ended && (
          <>
            <FormField label="Last working day" required error={errors.endDate}>
              {date("endDate")}
            </FormField>
            <FormField label="Reason" error={errors.endReason}>
              {text("endReason", { maxLength: 300 })}
            </FormField>
          </>
        )}
      </Section>

      <Section title="Personal details">
        <FormField label="Gender" error={errors.gender}>
          <SegmentedChoice options={GENDERS} value={values.gender} onChange={(v) => set("gender", v)} />
        </FormField>
        <FormField label="Date of birth" error={errors.dateOfBirth}>
          {date("dateOfBirth")}
        </FormField>
        <FormField label="Nationality" error={errors.nationality}>
          {text("nationality", { maxLength: 60 })}
        </FormField>
        <FormField label="Phone" error={errors.phone}>
          {text("phone", { type: "tel", maxLength: 30 })}
        </FormField>
        <FormField label="Personal email" error={errors.personalEmail}>
          {text("personalEmail", { type: "email", maxLength: 120 })}
        </FormField>
        <FormField label="Address" error={errors.address}>
          {text("address", { maxLength: 300 })}
        </FormField>
      </Section>

      <Section title="Identity & documents" description="These dates feed the expiry reminders on the HR dashboard.">
        <FormField label="Civil ID" error={errors.civilId} hint="12 digits">
          {text("civilId", { inputMode: "numeric", maxLength: 12 })}
        </FormField>
        <FormField label="Civil ID expiry" error={errors.civilIdExpiry}>
          {date("civilIdExpiry")}
        </FormField>
        <FormField label="Passport number" error={errors.passportNo}>
          {text("passportNo", { maxLength: 30 })}
        </FormField>
        <FormField label="Passport expiry" error={errors.passportExpiry}>
          {date("passportExpiry")}
        </FormField>
        <FormField label="Residency permit expiry" error={errors.residencyExpiry}>
          {date("residencyExpiry")}
        </FormField>
      </Section>

      <Section title="Emergency contact">
        <FormField label="Name" error={errors.emergencyContactName}>
          {text("emergencyContactName", { maxLength: 100 })}
        </FormField>
        <FormField label="Phone" error={errors.emergencyContactPhone}>
          {text("emergencyContactPhone", { type: "tel", maxLength: 30 })}
        </FormField>
        <FormField label="Relation" error={errors.emergencyContactRelation} hint="e.g. Spouse, Brother">
          {text("emergencyContactRelation", { maxLength: 50 })}
        </FormField>
      </Section>

      <Section title="Notes">
        <FormField label="Internal notes" error={errors.notes} className="sm:col-span-2">
          <Textarea value={values.notes} maxLength={1000} onChange={(e) => set("notes", e.target.value)} />
        </FormField>
      </Section>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => requestLeave(backHref)} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {employee ? "Save changes" : "Add employee"}
        </Button>
      </div>
      {dialog}
    </form>
  );
}
