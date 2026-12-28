"use client";

import Link from "next/link";
import { ArrowLeft, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Detail,
  ErrorBanner,
  LoadingBlock,
  PageHeading,
  ReloadButton,
  shortDate,
  useApiData,
} from "@/components/billing/shared";
import { businessDateString } from "@/lib/business-time";
import { EXPIRING_DOCUMENTS, daysUntil, employmentTypeLabel, expiryState, isEnded, toDateInput } from "@/lib/employees";
import { cn } from "@/lib/utils";
import { EmployeeStatusBadge } from "./badges";
import { PayCard } from "./pay-card";
import { PortalAccessCard } from "./portal-access-card";
import { toneClass } from "@/lib/status-tones";

function Section({ title, children }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">{children}</CardContent>
    </Card>
  );
}

const EXPIRY_STYLE = {
  expired: toneClass("danger"),
  soon: toneClass("attention"),
};

/** A document's expiry date, with a flag when it has passed or is close. */
function ExpiryValue({ value, today }) {
  if (!value) return null;
  const state = expiryState(value, today);
  const days = daysUntil(toDateInput(value), today);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {shortDate(value)}
      {EXPIRY_STYLE[state] && (
        <Badge variant="outline" className={cn(EXPIRY_STYLE[state])}>
          {state === "expired" ? `Expired ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago` : `Expires in ${days} day${days === 1 ? "" : "s"}`}
        </Badge>
      )}
    </span>
  );
}

/**
 * One employee. HR and Admin see the whole record; `canManagePortal` (Admin)
 * adds the controls for who can sign in.
 */
export function EmployeeDetail({ id, base, canManagePortal }) {
  const { data, error, loading, reload } = useApiData(`/employees/${id}`);
  const employee = data?.employee;
  const today = businessDateString();

  return (
    <div className="space-y-6 max-w-5xl">
      <Button asChild variant="ghost" size="sm">
        <Link href={`${base}/employees`}>
          <ArrowLeft className="h-4 w-4" /> Employees
        </Link>
      </Button>

      <ErrorBanner message={error} />
      {loading && !employee ? (
        <LoadingBlock text="Loading employee…" />
      ) : (
        employee && (
          <>
            <PageHeading
              title={employee.fullName}
              description={`${employee.employeeNo} · ${employee.jobTitle} · ${employee.department}`}
              actions={
                <>
                  <EmployeeStatusBadge status={employee.status} />
                  <ReloadButton onClick={reload} loading={loading} />
                  <Button asChild size="sm">
                    <Link href={`${base}/employees/${employee.id}/edit`}>
                      <Pencil className="h-4 w-4" /> Edit
                    </Link>
                  </Button>
                </>
              }
            />

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <Section title="Job">
                  <Detail label="Department">{employee.department}</Detail>
                  <Detail label="Job title">{employee.jobTitle}</Detail>
                  <Detail label="Employment type">{employmentTypeLabel(employee.employmentType)}</Detail>
                  <Detail label="Joined">{shortDate(employee.joinDate)}</Detail>
                  {isEnded(employee.status) && (
                    <>
                      <Detail label="Last working day">{shortDate(employee.endDate)}</Detail>
                      <Detail label="Reason">{employee.endReason}</Detail>
                    </>
                  )}
                </Section>

                <Section title="Personal details">
                  <Detail label="Gender">{employee.gender && employee.gender.charAt(0) + employee.gender.slice(1).toLowerCase()}</Detail>
                  <Detail label="Date of birth">{employee.dateOfBirth && shortDate(employee.dateOfBirth)}</Detail>
                  <Detail label="Nationality">{employee.nationality}</Detail>
                  <Detail label="Phone">{employee.phone}</Detail>
                  <Detail label="Personal email">{employee.personalEmail}</Detail>
                  <Detail label="Address">{employee.address}</Detail>
                </Section>

                <Section title="Identity & documents">
                  <Detail label="Civil ID">{employee.civilId}</Detail>
                  <Detail label="Passport number">{employee.passportNo}</Detail>
                  {EXPIRING_DOCUMENTS.map((doc) => (
                    <Detail key={doc.field} label={`${doc.label} expiry`}>
                      <ExpiryValue value={employee[doc.field]} today={today} />
                    </Detail>
                  ))}
                </Section>

                <Section title="Emergency contact">
                  <Detail label="Name">{employee.emergencyContactName}</Detail>
                  <Detail label="Phone">{employee.emergencyContactPhone}</Detail>
                  <Detail label="Relation">{employee.emergencyContactRelation}</Detail>
                </Section>

                {employee.notes && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Notes</CardTitle>
                    </CardHeader>
                    <CardContent className="whitespace-pre-wrap text-sm">{employee.notes}</CardContent>
                  </Card>
                )}
              </div>

              <div className="space-y-6">
                <PayCard employee={employee} onChanged={reload} />
                <PortalAccessCard employee={employee} canManage={canManagePortal} onChanged={reload} />
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
}
