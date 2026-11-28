import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatKwd, formatQty } from "@/lib/billing";

/** Charges, then subtotal, any price adjustment and the total. */
export function InvoiceLinesTable({ lines, subtotal, total }) {
  const charges = lines.filter((l) => l.kind !== "ADJUSTMENT");
  const adjustments = lines.filter((l) => l.kind === "ADJUSTMENT");
  return (
    <div className="rounded-lg border bg-card overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Description</TableHead>
            <TableHead className="text-right">Qty</TableHead>
            <TableHead className="text-right">Unit price</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {charges.map((l) => (
            <TableRow key={l.id ?? l.lineNo}>
              <TableCell className="whitespace-normal">{l.description}</TableCell>
              <TableCell className="text-right tabular-nums">{formatQty(l.quantity)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatKwd(l.unitPrice)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatKwd(l.amount)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={3}>Subtotal</TableCell>
            <TableCell className="text-right tabular-nums">{formatKwd(subtotal)}</TableCell>
          </TableRow>
          {adjustments.map((l) => (
            <TableRow key={l.id ?? l.lineNo}>
              <TableCell colSpan={3}>{l.description}</TableCell>
              <TableCell className="text-right tabular-nums">
                {Number(l.amount) > 0 ? "+" : "−"}
                {formatKwd(Math.abs(Number(l.amount)))}
              </TableCell>
            </TableRow>
          ))}
          <TableRow className="text-base">
            <TableCell colSpan={3} className="font-semibold">
              Total
            </TableCell>
            <TableCell className="text-right font-semibold tabular-nums">{formatKwd(total)}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
