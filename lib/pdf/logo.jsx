import fs from "fs";
import path from "path";
import { Image, Text } from "@react-pdf/renderer";

/** The company logo, as supplied in /public. Read once and kept. */
const LOGO_PATH = path.join(process.cwd(), "public", "logo.png");
const LOGO_ASPECT = 745 / 469; // width / height of public/logo.png

let cached;
function loadLogo() {
  if (cached === undefined) {
    try {
      cached = fs.readFileSync(LOGO_PATH);
    } catch (error) {
      // A missing file must never stop a quote or invoice from being produced.
      console.error("PDF logo could not be read:", error);
      cached = null;
    }
  }
  return cached;
}

/**
 * Company logo for the top of a PDF. Falls back to the company name in text
 * when the logo file can't be read, so the header is never empty.
 */
export function PdfBrand({ height = 60, fallbackName, fallbackStyle }) {
  const data = loadLogo();
  if (!data) return fallbackName ? <Text style={fallbackStyle}>{fallbackName}</Text> : null;
  return <Image src={{ data, format: "png" }} style={{ height, width: height * LOGO_ASPECT }} />;
}
