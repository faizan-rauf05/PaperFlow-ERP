# Pending: create invoice from the sales order list + invoice status

Parked 2026-11-27. Nothing here is built yet. To continue, start a new chat with
"Continue from `docs/PENDING_ORDER_INVOICE_ACTIONS.md`" and answer the decisions below.

## What exists today (so you know where to start)

- Invoices are issued from a **customer-approved sales order**, one active invoice per
  order, due on issue. Finance/Admin create them from **Invoices → To invoice** or
  `/dashboard/{finance,admin}/invoices/new?orderId=<id>` (order picker + preview, then Issue).
  See `docs/DELIVERY_BILLING_DESIGN.md`.
- The **Admin order review dialog** already has an **Invoice** button and an "Invoice & delivery"
  section (`components/billing/order-billing-summary.jsx`, used in
  `app/dashboard/admin/production/page.jsx` with `canCreateInvoice`). Manager and Sales see the
  same section without the button.
- `getOrderBillingSummary` (`lib/services/invoice.service.js`) already returns `invoices` and
  `canInvoice` for one order.
- What is missing: the **order list itself** has no invoice action and no invoice status.

## Purpose

Create an invoice and see its payment status without leaving the sales order list.

## Recommended design

1. **Row actions menu** on each order in the sales order list: **Create invoice**, shown only to
   roles that may issue invoices (Finance, Admin — `BILLING_EDIT_ROLES` in `lib/billing.js`).
   Visible only when the customer has approved the order and no active invoice exists.
   When an invoice exists it shows **View invoice** instead.
2. **Preview first:** the action opens the existing Create invoice page for that order
   (`/invoices/new?orderId=`), not a one-click issue. An issued invoice can't be edited, only voided,
   so the lines and total are checked before issuing.
3. **"Invoice" column** with a badge:
   - *Not invoiced* — customer-approved, no active invoice (the order can be invoiced)
   - *Unpaid* / *Partly paid* (with "510 of 850 KWD") / *Paid* / *Overdue*
   - nothing — the customer hasn't approved yet
   - a *Void* invoice counts as not invoiced
   Reuse `invoiceDisplayStatus` (`lib/billing.js`) and `InvoiceStatusBadge` (`components/billing/shared.jsx`).
4. **Who sees what:** Admin — menu + column. Manager and the order's own Sales rep — column only
   (they are in `BILLING_VIEW_ROLES`). Warehouse and Worker — nothing (no prices).

## Good / Bad

- Good: fewer clicks; unpaid orders visible at a glance; matches "create the invoice through the sales order".
- Bad: one extra relation in the order list query; status is only as fresh as the last load or
  Refresh (no polling, by design); the Admin order table is already wide.

## Decisions needed

1. **Preview first** (recommended) or **one-click create** with a confirmation dialog showing the total?
2. **Finance** has no sales orders list (they use the To invoice tab). Give them a read-only orders
   list? Recommended: no.
3. Should **Sales and Manager** see the invoice status column? Recommended: yes.

## Implementation notes

- `GET /api/orders` (and the order list on `app/dashboard/admin/production/page.jsx`,
  `app/dashboard/manager/page.jsx`, `app/dashboard/sales/page.jsx`): include the active invoice
  (`status`, `paymentStatus`, `total`, `amountPaid`, `dueDate`) **only** for `BILLING_VIEW_ROLES`;
  Sales stays limited to their own orders. Mind the cost-visibility rule in `lib/api/cost-visibility.js`.
- "Not invoiced" = order status in `INVOICEABLE_ORDER_STATUSES` and no `ISSUED` invoice.
- Keep it clean: one shared status component for the three lists, not three copies.
- Test with throwaway data as before (service-level run + HTTP check), then remove it.

## Related open points

- **Editing after invoicing: done 2026-11-27.** `updateSalesOrder` refuses to edit an order that has
  an active invoice ("void the invoice first"), re-checked under the order row lock. Still to do in the
  UI: hide or disable the Edit button for such orders (needs the invoice status on the order list,
  which is this task). **Deleting** an order that has invoices is blocked too (done 2026-11-27, even
  when the invoice is void: invoices are kept for the record; the message says to cancel or archive
  instead). Still not guarded: **cancelling** an order leaves its active invoice open for Finance to void.
- **Advance invoice + final invoice** per order and a **"revise quantity"** action on an issued
  invoice (for the ±15% delivery tolerance) — deliberately left for later; today: void and re-issue.
- Voiding an invoice that has payments is blocked; a **refund record** would be separate work.
