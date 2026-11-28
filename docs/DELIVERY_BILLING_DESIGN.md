# Delivery, Invoice, Payment

Delivery notes agreed 2026-11-13. **Invoicing revised 2026-11-27:** an invoice is
issued from the sales order once the customer has approved it, not from a
delivered note. Additive to the rest of the system: no change to the stage
pipeline, inventory or order statuses. The worker's Dispatch stage stays a
production step and is not linked to delivery notes.

## Decisions

| # | Decision |
|---|---|
| 1 | **Delivery notes** (`DN-YYYY-NNNN`). An order can have several (partial deliveries). Each note lists order lines with **bags** (and optional cartons). Delivery notes and invoices are independent of each other. |
| 2 | A line can go on a note once its **Packing** stage is complete. Max bags = QC-passed bags (Quality Check output) − bags on the line's other non-cancelled notes. |
| 3 | Note lifecycle: **Pending** (created, printable, out for delivery) → **Delivered** (receiver name, date, optional signed-copy photos) or **Cancelled** (reason). Corrections = cancel and create a new note. Notes show no prices. |
| 4 | **One active invoice per order** (`INV-YYYY-NNNN`), created by Finance/Admin once the order is **customer approved** (status Customer Approved or later; not Cancelled). Lines are a snapshot taken at issue: every order line at its order quantity × unit price, purchased clichés, and the revised approved price as a "Price adjustment" row, so the total is always the approved total. KWD, 3 decimals, no tax. |
| 5 | **Due on issue**: due date = issue date. Unpaid after that day = overdue. |
| 6 | **Partial payments**: cash, cheque, bank transfer or K-Net, each with date, reference and optional proof photo, up to the balance (no overpayment). This is where the advance (60%) and the balance are recorded. Invoice shows Unpaid / Partly paid / Paid. A wrong payment can be deleted (audited). |
| 7 | An invoice can be **voided** (reason) only while it has no payments — for an order that isn't going ahead or goods that weren't delivered. With a payment recorded, delete the payment first (after refunding the customer). A voided order can be invoiced again. If quantities change at delivery (±15% in the terms), void and re-issue. |
| 8 | **Roles**: delivery notes — Warehouse, Manager, Admin. Invoices and payments — Finance, Admin. Manager views invoices. Sales sees invoice and delivery status of their own orders (read-only). Finance sees delivery notes. |
| 9 | Notifications: customer approves an order → Finance/Admin ("order ready to invoice"); invoice issued and payment recorded → the order's sales rep. |
| 10 | PDFs (delivery note, invoice) are rendered on request from the stored records, so they always match what was issued. The invoice PDF ends with the standard terms and conditions page (English and Arabic, `lib/terms.js`). |

## Integrity

- Bag limits are checked inside a transaction that locks the order row, so two notes created at once can't over-deliver a line.
- Invoicing also locks the order row and checks for an active invoice inside the transaction, so two people issuing together can't create two invoices for one order.
- An order with an active invoice **can't be edited** (the invoice would keep the old amounts): void the invoice first. The edit re-checks under the same order row lock, so an invoice issued while an edit is being saved can't slip through. An order that has any invoice (active or void) **can't be deleted** either: invoices are kept for the record, so cancel or archive the order instead.
- `Invoice.amountPaid` / `paymentStatus` are updated in the same transaction as each payment insert/delete (invoice row locked).

## Later (not in this phase)

Advance / final invoice pair per order, "revise quantity" on an issued invoice, credit notes and returns, customer statements, accounting export.
