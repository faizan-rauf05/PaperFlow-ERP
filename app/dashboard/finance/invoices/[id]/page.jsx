import { InvoiceDetail } from "@/components/billing/invoice-detail";

export const metadata = { title: "Invoice" };

export default async function InvoicePage({ params }) {
  const { id } = await params;
  return <InvoiceDetail id={id} base="/dashboard/finance" deliveriesBase="/dashboard/finance" canEdit />;
}
