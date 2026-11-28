import path from "path";
import { Font, StyleSheet, Text, View } from "@react-pdf/renderer";
import { TERMS_AR, TERMS_EN, TERMS_TITLE_AR, TERMS_TITLE_EN } from "@/lib/terms";

// The PDF's built-in font can't draw Arabic, so Arabic text uses Noto Sans Arabic.
const FONT_DIR = path.join(process.cwd(), "lib", "pdf", "fonts");
const ARABIC_FAMILY = "NotoSansArabic";

let fontRegistered = false;
function registerArabicFont() {
  if (fontRegistered) return;
  Font.register({
    family: ARABIC_FAMILY,
    fonts: [
      { src: path.join(FONT_DIR, "NotoSansArabic-Regular.ttf") },
      { src: path.join(FONT_DIR, "NotoSansArabic-Bold.ttf"), fontWeight: 700 },
    ],
  });
  fontRegistered = true;
}

// Compact on purpose: small type and tight spacing so the terms fit under the totals.
const styles = StyleSheet.create({
  section: { marginTop: 14, paddingTop: 6, borderTop: "1px solid #ddd" },
  title: { fontSize: 8.5, fontWeight: 700, marginBottom: 3 },
  row: { flexDirection: "row", marginBottom: 1.5 },
  num: { width: 12, fontSize: 7.5 },
  clause: { flex: 1, fontSize: 7.5, lineHeight: 1.25 },
  arabicTitle: { fontFamily: ARABIC_FAMILY, fontSize: 9.5, lineHeight: 1.2, fontWeight: 700, marginTop: 5, marginBottom: 3, textAlign: "right", direction: "rtl" },
  arabicRow: { flexDirection: "row-reverse", marginBottom: 1.5 },
  arabicNum: { width: 12, fontFamily: ARABIC_FAMILY, fontSize: 8, lineHeight: 1.2, textAlign: "right" },
  arabicClause: { flex: 1, fontFamily: ARABIC_FAMILY, fontSize: 8, lineHeight: 1.2, textAlign: "right", direction: "rtl" },
});

/**
 * The standard terms and conditions, English then Arabic, for the end of a
 * quotation or an invoice. It follows the content (right under the totals) and
 * is never split: if it doesn't fit in the space left, it moves to the next page whole.
 */
export function TermsSection() {
  registerArabicFont();
  return (
    <View style={styles.section} wrap={false}>
      <Text style={styles.title}>{TERMS_TITLE_EN}</Text>
      {TERMS_EN.map((text, i) => (
        <View key={i} style={styles.row}>
          <Text style={styles.num}>{i + 1}.</Text>
          <Text style={styles.clause}>{text}</Text>
        </View>
      ))}

      <Text style={styles.arabicTitle}>{TERMS_TITLE_AR}</Text>
      {TERMS_AR.map((text, i) => (
        <View key={i} style={styles.arabicRow}>
          <Text style={styles.arabicNum}>{i + 1}.</Text>
          <Text style={styles.arabicClause}>{text}</Text>
        </View>
      ))}
    </View>
  );
}
