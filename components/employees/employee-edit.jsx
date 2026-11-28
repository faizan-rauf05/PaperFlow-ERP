"use client";

import { ErrorBanner, LoadingBlock, useApiData } from "@/components/billing/shared";
import { EmployeeForm } from "./employee-form";

/** Loads one employee, then shows the edit form pre-filled. */
export function EmployeeEdit({ id, base }) {
  const { data, error, loading } = useApiData(`/employees/${id}`);
  return (
    <>
      <ErrorBanner message={error} />
      {loading && !data ? <LoadingBlock text="Loading employee…" /> : data && <EmployeeForm base={base} employee={data.employee} />}
    </>
  );
}
