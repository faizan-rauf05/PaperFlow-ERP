import { Suspense } from "react";
import { DeliveryNoteForm } from "@/components/billing/delivery-note-form";

export const metadata = { title: "New delivery note" };

export default function NewDeliveryNotePage() {
  return (
    <Suspense>
      <DeliveryNoteForm base="/dashboard/warehouse" />
    </Suspense>
  );
}
