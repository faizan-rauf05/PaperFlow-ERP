# Delivery → Invoice → Payment

Agreed 2026-11-13. Additive: no change to the stage pipeline, inventory or order
statuses. The worker's Dispatch stage stays a production step and is not linked
to delivery notes.

## Decisions

| # | Decision |
|---|---|
| 1 | **Delivery notes** (`DN-YYYY-NNNN`). An order can have several (partial deliveries). Each note lists order lines with **bags** (and optional cartons). |
| 2 | A line can go on a note once its **Packing** stage is complete. Max bags = QC-passed bags (Quality Check output) − bags on the line's other non-cancelled notes. |
| 3 | Note lifecycle: **Pending** (created, printable, out for delivery) → **Delivered** (receiver name, date, optional signed-copy photos) or **Cancelled** (reason; only while not invoiced). Corrections = cancel and create a new note. Notes show no prices. |
| 4 | **One invoice per delivered note** (`INV-YYYY-NNNN`). Lines are a snapshot taken at issue: delivered bags × the line's unit price; a purchased cliché is billed on the first invoice that includes its line; a revised approved price is shared out as a "Price adjustment" row in proportion to the bag value on the invoice. KWD, 3 decimals, no tax. |
| 5 | **Paid on delivery**: due date = the note's delivery date. Unpaid after that day = overdue. |
| 6 | **Partial payments**: cash, cheque, bank transfer or K-Net, each with date, reference and optional proof photo, up to the balance (no overpayment). Invoice shows Unpaid / Partly paid / Paid. A wrong payment can be deleted (audited). |
| 7 | An invoice can be cancelled (reason) only while it has no payments; its note can then be invoiced again. No credit notes yet. |
| 8 | **Roles**: delivery notes — Warehouse, Manager, Admin. Invoices and payments — Finance, Admin. Manager views invoices. Sales sees delivery and payment status of their own orders (read-only). Finance sees delivery notes (to invoice them). |
| 9 | Notifications: note delivered → Finance/Admin ("ready to invoice"); invoice issued and payment recorded → the order's sales rep. |
| 10 | PDFs (delivery note, invoice) are rendered on request from the stored records, so they always match what was issued. |

## Integrity

- Bag limits are checked inside a transaction that locks the order row, so two notes created at once can't over-deliver a line.
- "One active invoice per note" is an atomic guard on the note (`invoiced` flag set with a conditional update), like stage claiming.
- `Invoice.amountPaid` / `paymentStatus` are updated in the same transaction as each payment insert/delete.

## Later (not in this phase)

Credit notes and returns, customer statements, advance invoices, payment terms other than on delivery, accounting export.
