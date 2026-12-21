import { Suspense } from "react";
import { BillForm } from "@/components/supplier-bills/bill-form";

export const metadata = { title: "Enter supplier bill" };

export default function Page() {
  return (
    <Suspense>
      <BillForm base="/dashboard/finance" />
    </Suspense>
  );
}
