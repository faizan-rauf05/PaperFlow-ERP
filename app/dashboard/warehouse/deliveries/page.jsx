import { DeliveriesList } from "@/components/billing/deliveries-list";

export const metadata = { title: "Deliveries" };

export default function DeliveriesPage() {
  return <DeliveriesList base="/dashboard/warehouse" canEdit />;
}
