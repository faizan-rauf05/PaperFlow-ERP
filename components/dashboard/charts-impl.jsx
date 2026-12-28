"use client";

import { useState } from "react";
import { BarChart3, Table2 } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/lib/utils";

/**
 * Dashboard chart kit (recharts). Colors are CSS variables from `.viz` in
 * globals.css, so light/dark swap in one place. Data arrives as small
 * pre-aggregated arrays from the server; nothing here fetches or polls.
 * Each card has a Chart / Table switch so the numbers never depend on color.
 */

const FORMATS = {
  kwd: { full: (n) => `${Number(n).toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} KWD` },
  int: { full: (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 0 }) },
};
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const full = (format, n) => (FORMATS[format] ?? FORMATS.int).full(n);
const axisNumber = (n) => compact.format(n);

const seriesColor = (i) => `var(--viz-${(i % 6) + 1})`;
const TICK = { fill: "var(--viz-text)", fontSize: 12 };
const GRID = { stroke: "var(--viz-grid)", strokeWidth: 1 };

function ChartCard({ title, subtitle, legend, table, children, empty, className }) {
  const [showTable, setShowTable] = useState(false);
  return (
    <section className={cn("viz rounded-lg border bg-card", className)}>
      <div className="flex items-start gap-2 border-b px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-section-heading">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {!empty && (
          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-xs text-muted-foreground hover:bg-muted/50"
            aria-pressed={showTable}
          >
            {showTable ? <BarChart3 className="h-3.5 w-3.5" /> : <Table2 className="h-3.5 w-3.5" />}
            {showTable ? "Chart" : "Table"}
          </button>
        )}
      </div>
      <div className="px-4 py-3">
        {empty ? (
          <p className="flex h-40 items-center justify-center text-center text-sm text-muted-foreground">{empty}</p>
        ) : showTable ? (
          <DataTable {...table} />
        ) : (
          <>
            {legend}
            {children}
          </>
        )}
      </div>
    </section>
  );
}

function DataTable({ columns, rows, format }) {
  return (
    <div className="max-h-64 overflow-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr>
            {columns.map((c, i) => (
              <th key={c.key} className={cn("py-1.5 font-medium", i > 0 && "text-right")}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className="border-t">
              {columns.map((c, i) => (
                <td key={c.key} className={cn("py-1.5", i > 0 && "text-right tabular-nums")}>
                  {i === 0 ? row[c.key] : full(c.format ?? format, row[c.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Legend({ items }) {
  return (
    <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: item.color }} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

function VizTooltip({ active, payload, label, format, series, extra }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="viz rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium text-foreground">{label ?? point.label ?? point.name}</p>
      {payload.map((entry, i) => (
        <p key={entry.dataKey ?? i} className="flex items-center gap-2 text-muted-foreground">
          <span className="h-2 w-2 rounded-[2px]" style={{ background: entry.color || entry.payload?.fill }} aria-hidden="true" />
          <span>{series?.find((s) => s.key === entry.dataKey)?.label ?? entry.name}</span>
          <span className="ml-auto pl-3 font-medium tabular-nums text-foreground">{full(format, entry.value)}</span>
        </p>
      ))}
      {extra?.map((row) => (
        <p key={row.key} className="flex items-center gap-2 pl-4 text-muted-foreground">
          <span>{row.label}</span>
          <span className="ml-auto pl-3 tabular-nums text-foreground">{full(row.format ?? format, point[row.key] ?? 0)}</span>
        </p>
      ))}
    </div>
  );
}

const hasValues = (data, keys) => data.some((d) => keys.some((k) => Number(d[k]) > 0));

/** Vertical columns: one series, grouped series, or stacked series over a category axis. */
export function ColumnsChartCard({ title, subtitle, data, series, format = "int", stacked = false, height = 240 }) {
  const empty = !hasValues(data, series.map((s) => s.key)) && "Nothing to show yet.";
  const legendItems = series.map((s, i) => ({ label: s.label, color: seriesColor(i) }));
  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      empty={empty}
      legend={series.length > 1 ? <Legend items={legendItems} /> : null}
      table={{ columns: [{ key: "label", label: "" }, ...series.map((s) => ({ key: s.key, label: s.label }))], rows: data, format }}
    >
      <div role="img" aria-label={`${title}. Use the Table view for the numbers.`}>
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={2} barCategoryGap="28%">
            <CartesianGrid vertical={false} {...GRID} />
            <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={{ stroke: "var(--viz-axis)" }} interval="preserveStartEnd" />
            <YAxis tick={TICK} tickLine={false} axisLine={false} tickFormatter={axisNumber} width={44} />
            <Tooltip cursor={{ fill: "var(--viz-hover)" }} content={<VizTooltip format={format} series={series} />} />
            {series.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                stackId={stacked ? "a" : undefined}
                fill={seriesColor(i)}
                maxBarSize={24}
                radius={stacked ? (i === series.length - 1 ? [4, 4, 0, 0] : 0) : [4, 4, 0, 0]}
                stroke={stacked ? "var(--viz-surface)" : undefined}
                strokeWidth={stacked ? 2 : 0}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/** One series as a line over a faint area wash (trend over time). `extra` rows show in the tooltip only. */
export function AreaChartCard({ title, subtitle, data, seriesKey, seriesLabel, format = "int", extra, height = 240 }) {
  const empty = !hasValues(data, [seriesKey]) && "Nothing to show yet.";
  const series = [{ key: seriesKey, label: seriesLabel }];
  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      empty={empty}
      table={{
        columns: [{ key: "label", label: "" }, { key: seriesKey, label: seriesLabel }, ...(extra ?? []).map((e) => ({ key: e.key, label: e.label }))],
        rows: data,
        format,
      }}
    >
      <div role="img" aria-label={`${title}. Use the Table view for the numbers.`}>
        <ResponsiveContainer width="100%" height={height}>
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} {...GRID} />
            <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={{ stroke: "var(--viz-axis)" }} interval="preserveStartEnd" minTickGap={24} />
            <YAxis tick={TICK} tickLine={false} axisLine={false} tickFormatter={axisNumber} width={44} />
            <Tooltip
              cursor={{ stroke: "var(--viz-axis)", strokeWidth: 1 }}
              content={<VizTooltip format={format} series={series} extra={extra} />}
            />
            <Area
              type="monotone"
              dataKey={seriesKey}
              name={seriesLabel}
              stroke="var(--viz-1)"
              strokeWidth={2}
              fill="var(--viz-1)"
              fillOpacity={0.1}
              dot={false}
              activeDot={{ r: 5, fill: "var(--viz-1)", stroke: "var(--viz-surface)", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/** Horizontal ranked bars, one hue, value at the tip. Rows are already in the order to show. */
export function RankedBarsCard({ title, subtitle, data, format = "int", labelWidth = 130, emptyText = "Nothing to show yet." }) {
  const rows = data.map((d) => ({ label: d.label ?? d.name, value: Number(d.value) }));
  const empty = !rows.some((r) => r.value > 0) && emptyText;
  const height = Math.max(120, rows.length * 38 + 16);
  return (
    <ChartCard title={title} subtitle={subtitle} empty={empty} table={{ columns: [{ key: "label", label: "" }, { key: "value", label: "Value" }], rows, format }}>
      <div role="img" aria-label={`${title}. Use the Table view for the numbers.`}>
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 64, left: 0, bottom: 0 }} barCategoryGap="30%">
            <XAxis type="number" hide domain={[0, "dataMax"]} />
            <YAxis
              type="category"
              dataKey="label"
              width={labelWidth}
              tick={TICK}
              tickLine={false}
              axisLine={{ stroke: "var(--viz-axis)" }}
              tickFormatter={(v) => (String(v).length > 20 ? `${String(v).slice(0, 19)}…` : v)}
            />
            <Tooltip cursor={{ fill: "var(--viz-hover)" }} content={<VizTooltip format={format} series={[{ key: "value", label: "Total" }]} />} />
            <Bar dataKey="value" name="Total" fill="var(--viz-1)" maxBarSize={20} radius={[0, 4, 4, 0]}>
              <LabelList dataKey="value" position="right" formatter={axisNumber} style={{ fill: "var(--viz-ink)", fontSize: 12 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/**
 * Part-to-whole ring for a handful of parts (up to six). The legend lists
 * every part with its figure and share, so nothing depends on color alone.
 * `tone` (good/warning/serious/critical/muted) is for state; else slot order.
 */
export function DonutCard({ title, subtitle, data, format = "int", centerLabel = "Total", emptyText = "Nothing to show yet." }) {
  const parts = data.filter((d) => Number(d.value) > 0).map((d, i) => ({ ...d, value: Number(d.value), fill: d.tone ? `var(--viz-${d.tone})` : seriesColor(i) }));
  const total = parts.reduce((s, p) => s + p.value, 0);
  const empty = total === 0 && emptyText;
  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      empty={empty}
      table={{ columns: [{ key: "name", label: "" }, { key: "value", label: "Value" }], rows: parts, format }}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3" role="img" aria-label={`${title}. Use the Table view for the numbers.`}>
        <div className="relative h-40 w-40 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip content={<VizTooltip format={format} />} />
              <Pie data={parts} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="100%" paddingAngle={2} stroke="var(--viz-surface)" strokeWidth={2} startAngle={90} endAngle={-270}>
                {parts.map((p) => (
                  <Cell key={p.name} fill={p.fill} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-lg font-semibold leading-tight text-foreground">{format === "kwd" ? compact.format(total) : full(format, total)}</span>
            <span className="text-xs text-muted-foreground">{centerLabel}</span>
          </div>
        </div>
        <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
          {parts.map((p) => (
            <li key={p.name} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: p.fill }} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{p.name}</span>
              <span className="tabular-nums text-foreground">{format === "kwd" ? full("kwd", p.value) : full(format, p.value)}</span>
              <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{Math.round((p.value / total) * 100)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </ChartCard>
  );
}
