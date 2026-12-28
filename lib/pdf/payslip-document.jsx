import { Document, Page, View, Text, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { PdfBrand } from "@/lib/pdf/logo";
import { monthLabel, overtimeTypeLabel, payMethodLabel, paySplit } from "@/lib/payroll";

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
  groupHead: { fontSize: 9, color: "#777", textTransform: "uppercase", marginTop: 12, marginBottom: 3 },
  row: { flexDirection: "row", justifyContent: "space-between", borderBottom: "1px solid #eee", paddingVertical: 5 },
  rowSub: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, paddingLeft: 12, color: "#555" },
  grand: { flexDirection: "row", justifyContent: "space-between", marginTop: 14, paddingTop: 8, borderTop: "1px solid #1a1a1a", fontSize: 13, fontWeight: 700 },
  signRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 56 },
  signBox: { width: "42%" },
  signLine: { borderBottom: "1px solid #1a1a1a", height: 30, marginBottom: 4 },
  footer: { position: "absolute", bottom: 24, left: 32, right: 32, fontSize: 8, color: "#999", textAlign: "center" },
});

const kwd = (n) => `${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} KWD`;

function pdfDate(date) {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(new Date(date));
}

const Line = ({ label, amount, sub }) => (
  <View style={sub ? s.rowSub : s.row}>
    <Text>{label}</Text>
    <Text>{amount}</Text>
  </View>
);

/** One employee's pay for one month, from the stored payroll line. */
export function PayslipDocument({ line }) {
  const run = line.run;
  const bonuses = line.adjustments.filter((a) => a.kind === "BONUS");
  const deductions = line.adjustments.filter((a) => a.kind === "DEDUCTION");
  const split = paySplit(line);
  return (
    <Document>
      <Page size="A4" style={s.page}>
        <View style={s.headerRow}>
          <PdfBrand fallbackName={COMPANY_NAME} fallbackStyle={s.companyName} />
          <View>
            <Text style={s.title}>PAYSLIP</Text>
            <Text style={s.meta}>{monthLabel(run.month)}</Text>
            {run.status === "DRAFT" && <Text style={s.meta}>Draft — not yet approved</Text>}
          </View>
        </View>

        <View style={s.twoCol}>
          <View>
            <Text style={s.label}>Employee</Text>
            <Text style={s.strong}>{line.employeeName}</Text>
            <Text style={s.muted}>{line.employeeNo}</Text>
            <Text style={s.muted}>{line.jobTitle}</Text>
          </View>
          <View>
            <Text style={[s.label, { textAlign: "right" }]}>Paid by</Text>
            {split.bank > 0 && <Text style={[s.strong, { textAlign: "right" }]}>{`Bank transfer ${kwd(split.bank)}`}</Text>}
            {split.cash > 0 && <Text style={[s.strong, { textAlign: "right" }]}>{`Cash ${kwd(split.cash)}`}</Text>}
            {split.bank <= 0 && split.cash <= 0 && <Text style={[s.strong, { textAlign: "right" }]}>{payMethodLabel(line.paymentMethod)}</Text>}
            {line.paidAt ? <Text style={[s.muted, { textAlign: "right" }]}>Paid on {pdfDate(line.paidAt)}</Text> : null}
          </View>
        </View>

        <Text style={s.groupHead}>Earnings</Text>
        <Line label="Basic salary" amount={kwd(line.basicSalary)} />
        {Number(line.allowance) > 0 && <Line label="Allowance" amount={kwd(line.allowance)} />}
        {line.overtime.length > 0 && <Line label="Overtime" amount={kwd(line.overtimeTotal)} />}
        {line.overtime.map((o) => (
          <Line
            key={o.id}
            sub
            label={`${pdfDate(o.date)} · ${overtimeTypeLabel(o.type)}${o.hours ? ` · ${Number(o.hours)} h` : ""}${o.note ? ` · ${o.note}` : ""}`}
            amount={kwd(o.amount)}
          />
        ))}
        {bonuses.length > 0 && <Line label="Bonus" amount={kwd(line.bonusTotal)} />}
        {bonuses.map((b) => (
          <Line key={b.id} sub label={b.note} amount={kwd(b.amount)} />
        ))}

        {deductions.length > 0 && (
          <>
            <Text style={s.groupHead}>Deductions</Text>
            {deductions.map((d) => (
              <Line key={d.id} label={d.note} amount={`- ${kwd(d.amount)}`} />
            ))}
          </>
        )}

        <View style={s.grand}>
          <Text>Net pay</Text>
          <Text>{kwd(line.netPay)}</Text>
        </View>

        <View style={s.signRow}>
          <View style={s.signBox}>
            <View style={s.signLine} />
            <Text style={s.muted}>Employee signature</Text>
          </View>
          <View style={s.signBox}>
            <View style={s.signLine} />
            <Text style={s.muted}>Authorised by</Text>
          </View>
        </View>

        <Text style={s.footer} fixed>
          Confidential — {line.employeeNo} · {monthLabel(run.month)}
        </Text>
      </Page>
    </Document>
  );
}

export function renderPayslipPdf(line) {
  return renderToBuffer(<PayslipDocument line={line} />);
}
