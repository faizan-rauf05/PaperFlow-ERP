import { Suspense } from "react";
import { InvoicesPage } from "@/components/billing/invoices-list";

export const metadata = { title: "Invoices" };

export default function Page() {
  return (
    <Suspense>
      <InvoicesPage base="/dashboard/finance" canEdit />
    </Suspense>
  );
}
