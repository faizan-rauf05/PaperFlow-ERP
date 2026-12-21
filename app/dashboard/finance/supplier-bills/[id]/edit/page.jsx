import { Suspense } from "react";
import { BillForm } from "@/components/supplier-bills/bill-form";

export const metadata = { title: "Edit supplier bill" };

export default async function Page({ params }) {
  const { id } = await params;
  return (
    <Suspense>
      <BillForm base="/dashboard/finance" billId={id} />
    </Suspense>
  );
}
