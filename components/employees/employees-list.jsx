"use client";

import { PaginationBar } from "@/components/shared/pagination-bar";
import { useClientPaging } from "@/hooks/use-page-size";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FilterChips, ListToolbar } from "@/components/shared/list-controls";
import { SearchInput } from "@/components/shared/search-input";
import { useDebounced } from "@/hooks/use-debounced";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  EmptyCard,
  ErrorBanner,
  LoadingBlock,
  PageHeading,
  ReloadButton,
  shortDate,
  useApiData,
} from "@/components/billing/shared";
import { DEPARTMENTS } from "@/lib/employees";
import { EmployeeStatusBadge, PortalBadge } from "./badges";

const TABS = [
  { value: "ACTIVE", label: "Active" },
  { value: "ON_LEAVE", label: "On leave" },
  { value: "FORMER", label: "Former" },
  { value: "ALL", label: "All" },
];

const ALL_DEPARTMENTS = "ALL";

/** Employee list for HR or Admin. `base` = that dashboard's path. */
export function EmployeesList({ base }) {
  const router = useRouter();
  const [tab, setTab] = useState("ACTIVE");
  const [department, setDepartment] = useState(ALL_DEPARTMENTS);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput.trim());

  const params = new URLSearchParams({ view: tab });
  if (department !== ALL_DEPARTMENTS) params.set("department", department);
  if (search) params.set("search", search);
  const { data, error, loading, reload } = useApiData(`/employees?${params}`);
  const allEmployees = data?.employees ?? [];
  const { rows: employees, bar } = useClientPaging(allEmployees, `${tab}|${department}|${search}`);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Employees"
        description="Everyone who works here. Portal access is set by Admin and doesn't change the record."
        actions={
          <>
            <ReloadButton onClick={reload} loading={loading} />
            <Button asChild size="sm">
              <Link href={`${base}/employees/new`}>
                <Plus className="h-4 w-4" /> Add employee
              </Link>
            </Button>
          </>
        }
      />

      <ListToolbar>
        <FilterChips value={tab} onChange={setTab} options={TABS} label="Employee status" />
        <Select value={department} onValueChange={setDepartment}>
          <SelectTrigger className="w-48" aria-label="Department">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_DEPARTMENTS}>All departments</SelectItem>
            {DEPARTMENTS.map((d) => (
              <SelectItem key={d} value={d}>
                {d}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <SearchInput value={searchInput} onChange={setSearchInput} placeholder="Search employees by name, employee #, job title, phone or Civil ID…" label="Search employees" />
      </ListToolbar>

      <ErrorBanner message={error} />

      {loading && !data ? (
        <LoadingBlock text="Loading employees…" />
      ) : employees.length === 0 ? (
        <EmptyCard text={search ? "No employees match your search." : "No employees here yet."} />
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>No.</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Job title</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Portal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {employees.map((e) => (
                <TableRow key={e.id} className="cursor-pointer" onClick={() => router.push(`${base}/employees/${e.id}`)}>
                  <TableCell className="tabular-nums">{e.employeeNo}</TableCell>
                  <TableCell className="font-medium">
                    <Link href={`${base}/employees/${e.id}`} onClick={(ev) => ev.stopPropagation()} className="hover:underline">
                      {e.fullName}
                    </Link>
                  </TableCell>
                  <TableCell className="max-w-48 truncate">{e.jobTitle}</TableCell>
                  <TableCell>{e.department}</TableCell>
                  <TableCell>{e.phone || "—"}</TableCell>
                  <TableCell>{shortDate(e.joinDate)}</TableCell>
                  <TableCell>
                    <EmployeeStatusBadge status={e.status} />
                  </TableCell>
                  <TableCell>
                    <PortalBadge user={e.user} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <PaginationBar {...bar} />
    </div>
  );
}
