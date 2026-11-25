import { DeliveryNoteDetail } from "@/components/billing/delivery-note-detail";

export const metadata = { title: "Delivery note" };

export default async function DeliveryNotePage({ params }) {
  const { id } = await params;
  return (
    <DeliveryNoteDetail
      id={id}
      base="/dashboard/admin"
      canEdit
      billingBase="/dashboard/admin"
      canInvoice
    />
  );
}
