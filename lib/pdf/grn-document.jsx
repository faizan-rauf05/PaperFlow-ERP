import { Document, Page, View, Text, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { PdfBrand } from "@/lib/pdf/logo";
import { formatQuantity } from "@/lib/material-catalog";
import { STOCK_LOCATION_LABELS } from "@/lib/stock-locations";

const COMPANY_NAME = process.env.COMPANY_NAME || "PaperFlow Manufacturing";

const s = StyleSheet.create({
  page: { padding: 32, paddingBottom: 52, fontSize: 10, fontFamily: "Helvetica", color: "#1a1a1a" },
  headerRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 18 },
  companyName: { fontSize: 16, fontWeight: 700 },
  title: { fontSize: 14, fontWeight: 700, textAlign: "right" },
  meta: { fontSize: 10, color: "#555", textAlign: "right", marginTop: 2 },
  twoCol: { flexDirection: "row", justifyContent: "space-between", marginBottom: 16 },
  label: { fontSize: 9, color: "#777", marginBottom: 3, textTransform: "uppercase" },
  strong: { fontSize: 12, fontWeight: 700 },
  muted: { color: "#555" },
  row: { flexDirection: "row", justifyContent: "space-between", borderBottom: "1px solid #eee", paddingVertical: 6 },
  rowLabel: { color: "#555", width: "38%" },
  rowValue: { width: "62%", textAlign: "right" },
  signRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 64 },
  signBox: { width: "42%" },
  signLine: { borderBottom: "1px solid #1a1a1a", height: 30, marginBottom: 4 },
  footer: { position: "absolute", bottom: 24, left: 32, right: 32, fontSize: 8, color: "#999", textAlign: "center" },
});

const Row = ({ label, value }) =>
  value ? (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue}>{value}</Text>
    </View>
  ) : null;

function pdfDate(date) {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(new Date(date));
}

/** Goods received note: what arrived, from whom, where it went. Carries no prices. */
export function GrnDocument({ receipt }) {
  const m = receipt.material;
  const isPaper = m.materialType === "PAPER_ROLL";
  const typeLabel = m.materialType.charAt(0) + m.materialType.slice(1).toLowerCase().replace("_", " ");
  const packLabel = receipt.packCount && receipt.packSize ? `${receipt.packCount} × ${formatQuantity(receipt.packSize, m.unit)}` : "";
  return (
    <Document>
      <Page size="A4" style={s.page}>
        <View style={s.headerRow}>
          <PdfBrand fallbackName={COMPANY_NAME} fallbackStyle={s.companyName} />
          <View>
            <Text style={s.title}>GOODS RECEIVED NOTE</Text>
            <Text style={s.meta}>GRN-{receipt.id.slice(-8).toUpperCase()}</Text>
            <Text style={s.meta}>Received {pdfDate(receipt.receivedAt)}</Text>
          </View>
        </View>

        <View style={s.twoCol}>
          <View>
            <Text style={s.label}>Supplier</Text>
            <Text style={s.strong}>{m.supplier?.name || "—"}</Text>
            {receipt.supplierInvoiceNo ? (
              <Text style={s.muted}>
                Invoice {receipt.supplierInvoiceNo}
                {receipt.supplierInvoiceDate ? ` · ${pdfDate(receipt.supplierInvoiceDate)}` : ""}
              </Text>
            ) : null}
          </View>
          <View>
            <Text style={[s.label, { textAlign: "right" }]}>Received into</Text>
            <Text style={[s.strong, { textAlign: "right" }]}>{STOCK_LOCATION_LABELS[receipt.location]}</Text>
            {receipt.receivedBy?.name ? <Text style={[s.muted, { textAlign: "right" }]}>by {receipt.receivedBy.name}</Text> : null}
          </View>
        </View>

        <Row label="Item" value={m.name} />
        <Row label="Type" value={typeLabel} />
        <Row label="Code" value={m.code} />
        {isPaper && <Row label="Roll barcode" value={m.barCode} />}
        {isPaper && <Row label="Weight" value={m.weightKg ? `${Number(m.weightKg).toLocaleString("en-US")} kg` : ""} />}
        <Row label="Quantity" value={formatQuantity(receipt.quantity, m.unit)} />
        <Row label="Packs" value={packLabel} />
        <Row label="Batch" value={receipt.batchNo ? `${receipt.batchNo}${receipt.batchDate ? ` · ${pdfDate(receipt.batchDate)}` : ""}` : ""} />
        <Row label="Notes" value={receipt.notes} />

        <View style={s.signRow}>
          <View style={s.signBox}>
            <View style={s.signLine} />
            <Text style={s.muted}>Received by</Text>
          </View>
          <View style={s.signBox}>
            <View style={s.signLine} />
            <Text style={s.muted}>Supplier / driver signature</Text>
          </View>
        </View>

        <Text style={s.footer} fixed>
          Goods received note — {receipt.id.slice(-8).toUpperCase()}
        </Text>
      </Page>
    </Document>
  );
}

export function renderGrnPdf(receipt) {
  return renderToBuffer(<GrnDocument receipt={receipt} />);
}
