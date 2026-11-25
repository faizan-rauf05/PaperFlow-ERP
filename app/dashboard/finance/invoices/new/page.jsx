import { Suspense } from "react";
import { InvoiceIssue } from "@/components/billing/invoice-issue";

export const metadata = { title: "Create invoice" };

export default function NewInvoicePage() {
  return (
    <Suspense>
      <InvoiceIssue base="/dashboard/finance" />
    </Suspense>
  );
}
