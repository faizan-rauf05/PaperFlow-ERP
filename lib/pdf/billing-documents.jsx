import { Document, Page, View, Text, Image, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { bagSizeLabel } from "@/lib/order-labels";
import { PAYMENT_METHOD_LABELS } from "@/lib/billing";

const COMPANY_NAME = process.env.COMPANY_NAME || "PaperFlow Manufacturing";

const s = StyleSheet.create({
  page: { padding: 32, fontSize: 10, fontFamily: "Helvetica", color: "#1a1a1a" },
  headerRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 16 },
  companyName: { fontSize: 16, fontWeight: 700 },
  title: { fontSize: 14, fontWeight: 700, textAlign: "right" },
  meta: { fontSize: 10, color: "#555", textAlign: "right", marginTop: 2 },
  section: { marginBottom: 14 },
  twoCol: { flexDirection: "row", justifyContent: "space-between", marginBottom: 14 },
  label: { fontSize: 9, color: "#777", marginBottom: 3, textTransform: "uppercase" },
  strong: { fontSize: 12, fontWeight: 700 },
  muted: { color: "#555" },
  table: { marginTop: 4, borderTop: "1px solid #ddd" },
  row: { flexDirection: "row", borderBottom: "1px solid #eee", paddingVertical: 6 },
  headRow: { flexDirection: "row", borderBottom: "1px solid #1a1a1a", paddingVertical: 4, fontWeight: 700 },
  right: { textAlign: "right" },
  center: { textAlign: "center" },
  totals: { alignSelf: "flex-end", width: "45%", marginTop: 10 },
  totalsRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  grandRow: { flexDirection: "row", justifyContent: "space-between", paddingTop: 6, marginTop: 4, borderTop: "1px solid #1a1a1a", fontWeight: 700, fontSize: 12 },
  signRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 48 },
  signBox: { width: "42%" },
  signLine: { borderBottom: "1px solid #1a1a1a", height: 40, marginBottom: 4 },
  stamp: { marginTop: 12, fontSize: 11, fontWeight: 700 },
  footer: { position: "absolute", bottom: 24, left: 32, right: 32, fontSize: 8, color: "#999", textAlign: "center" },
});

const kwd = (n) => `${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} KWD`;
const qty = (n) => Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });

/** "2 Oct 2026" in Kuwait time. */
function pdfDate(date) {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuwait", day: "numeric", month: "short", year: "numeric" }).format(new Date(date));
}

function Header({ title, number, lines }) {
  return (
    <View style={s.headerRow}>
      <Text style={s.companyName}>{COMPANY_NAME}</Text>
      <View>
        <Text style={s.title}>{title}</Text>
        <Text style={s.meta}>{number}</Text>
        {lines.map((l) => (
          <Text key={l} style={s.meta}>
            {l}
          </Text>
        ))}
      </View>
    </View>
  );
}

function CustomerBlock({ customer }) {
  return (
    <View>
      <Text style={s.label}>Customer</Text>
      <Text style={s.strong}>{customer?.name || "—"}</Text>
      {customer?.address ? <Text style={s.muted}>{customer.address}</Text> : null}
      {customer?.phone ? <Text style={s.muted}>{customer.phone}</Text> : null}
    </View>
  );
}

/** Delivery note: what was handed over, no prices; signature boxes for both sides. */
export function DeliveryNoteDocument({ note }) {
  const col = { no: { width: "7%" }, desc: { width: "53%" }, bags: { width: "20%", ...s.right }, cartons: { width: "20%", ...s.right } };
  const totalBags = note.lines.reduce((sum, l) => sum + Number(l.bags), 0);
  const totalCartons = note.lines.reduce((sum, l) => sum + (l.cartons || 0), 0);
  return (
    <Document>
      <Page size="A4" style={s.page}>
        <Header
          title="DELIVERY NOTE"
          number={note.deliveryNo}
          lines={[`Order ${note.order.orderNo}`, `Issued ${pdfDate(note.createdAt)}`]}
        />
        <View style={s.twoCol}>
          <CustomerBlock customer={note.order.customer} />
          <View>
            {note.driverName ? <Text style={s.muted}>Driver: {note.driverName}</Text> : null}
            {note.vehicleNo ? <Text style={s.muted}>Vehicle: {note.vehicleNo}</Text> : null}
          </View>
        </View>

        <View style={s.table}>
          <View style={s.headRow}>
            <Text style={col.no}>#</Text>
            <Text style={col.desc}>Item</Text>
            <Text style={col.bags}>Bags</Text>
            <Text style={col.cartons}>Cartons</Text>
          </View>
          {note.lines.map((l) => (
            <View style={s.row} key={l.id}>
              <Text style={col.no}>{l.orderLine.lineNo}</Text>
              <Text style={col.desc}>
                Paper bags {bagSizeLabel(l.orderLine)} · {l.orderLine.withHandle ? "with handle" : "no handle"} ·{" "}
                {l.orderLine.colorCount > 0 ? `${l.orderLine.colorCount}-color print` : "plain"}
              </Text>
              <Text style={col.bags}>{qty(l.bags)}</Text>
              <Text style={col.cartons}>{l.cartons ?? "—"}</Text>
            </View>
          ))}
          <View style={[s.row, { fontWeight: 700 }]}>
            <Text style={col.no} />
            <Text style={col.desc}>Total</Text>
            <Text style={col.bags}>{qty(totalBags)}</Text>
            <Text style={col.cartons}>{totalCartons || "—"}</Text>
          </View>
        </View>

        {note.notes ? (
          <View style={[s.section, { marginTop: 12 }]}>
            <Text style={s.label}>Notes</Text>
            <Text>{note.notes}</Text>
          </View>
        ) : null}

        {note.status === "DELIVERED" ? (
          <Text style={s.stamp}>
            Delivered {pdfDate(note.deliveredAt)} · received by {note.receivedByName}
          </Text>
        ) : null}

        <View style={s.signRow}>
          <View style={s.signBox}>
            <View style={s.signLine} />
            <Text>Delivered by</Text>
          </View>
          <View style={s.signBox}>
            <View style={s.signLine} />
            <Text>Received by (name, signature, date)</Text>
          </View>
        </View>

        <Text style={s.footer}>Please check the goods on receipt. Report any shortage or damage when signing this note.</Text>
      </Page>
    </Document>
  );
}

/** Invoice, printed from its stored snapshot lines and payments. */
export function InvoiceDocument({ invoice }) {
  const col = { no: { width: "6%" }, desc: { width: "46%" }, qty: { width: "14%", ...s.right }, price: { width: "17%", ...s.right }, amount: { width: "17%", ...s.right } };
  const balance = Number(invoice.total) - Number(invoice.amountPaid);
  const charges = invoice.lines.filter((l) => l.kind !== "ADJUSTMENT");
  const adjustments = invoice.lines.filter((l) => l.kind === "ADJUSTMENT");
  return (
    <Document>
      <Page size="A4" style={s.page}>
        <Header
          title={invoice.status === "CANCELLED" ? "INVOICE (CANCELLED)" : "INVOICE"}
          number={invoice.invoiceNo}
          lines={[`Date ${pdfDate(invoice.issueDate)}`, `Due ${pdfDate(invoice.dueDate)} (on delivery)`]}
        />
        <View style={s.twoCol}>
          <CustomerBlock customer={invoice.customer} />
          <View>
            <Text style={s.muted}>Order {invoice.order.orderNo}</Text>
            <Text style={s.muted}>Delivery note {invoice.deliveryNote.deliveryNo}</Text>
            <Text style={s.muted}>Delivered {pdfDate(invoice.deliveryNote.deliveredAt)}</Text>
          </View>
        </View>

        <View style={s.table}>
          <View style={s.headRow}>
            <Text style={col.no}>#</Text>
            <Text style={col.desc}>Description</Text>
            <Text style={col.qty}>Qty</Text>
            <Text style={col.price}>Unit price</Text>
            <Text style={col.amount}>Amount</Text>
          </View>
          {charges.map((l, i) => (
            <View style={s.row} key={l.id}>
              <Text style={col.no}>{i + 1}</Text>
              <Text style={col.desc}>{l.description}</Text>
              <Text style={col.qty}>{qty(l.quantity)}</Text>
              <Text style={col.price}>{kwd(l.unitPrice)}</Text>
              <Text style={col.amount}>{kwd(l.amount)}</Text>
            </View>
          ))}
        </View>

        <View style={s.totals}>
          <View style={s.totalsRow}>
            <Text>Subtotal</Text>
            <Text>{kwd(invoice.subtotal)}</Text>
          </View>
          {adjustments.map((l) => (
            <View style={s.totalsRow} key={l.id}>
              <Text>Price adjustment</Text>
              <Text>
                {Number(l.amount) > 0 ? "+" : "-"}
                {kwd(Math.abs(Number(l.amount)))}
              </Text>
            </View>
          ))}
          <View style={s.grandRow}>
            <Text>Total</Text>
            <Text>{kwd(invoice.total)}</Text>
          </View>
          {invoice.payments.map((p) => (
            <View style={s.totalsRow} key={p.id}>
              <Text style={s.muted}>
                Paid {pdfDate(p.paidAt)} ({PAYMENT_METHOD_LABELS[p.method]})
              </Text>
              <Text style={s.muted}>-{kwd(p.amount)}</Text>
            </View>
          ))}
          {invoice.payments.length ? (
            <View style={s.grandRow}>
              <Text>Balance due</Text>
              <Text>{kwd(balance)}</Text>
            </View>
          ) : null}
        </View>

        {invoice.notes ? (
          <View style={[s.section, { marginTop: 16 }]}>
            <Text style={s.label}>Notes</Text>
            <Text>{invoice.notes}</Text>
          </View>
        ) : null}

        <Text style={s.footer}>Payment is due on delivery. Please quote {invoice.invoiceNo} with your payment.</Text>
      </Page>
    </Document>
  );
}

export function renderDeliveryNotePdf(note) {
  return renderToBuffer(<DeliveryNoteDocument note={note} />);
}

export function renderInvoicePdf(invoice) {
  return renderToBuffer(<InvoiceDocument invoice={invoice} />);
}
