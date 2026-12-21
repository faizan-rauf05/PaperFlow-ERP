"use client";

import dynamic from "next/dynamic";

/**
 * Lazy entry points for the dashboard charts. recharts is large, so it loads
 * in its own chunk after the page and its KPI figures have painted, and never
 * runs on the server. Until it arrives each card shows a same-height placeholder.
 */
function Placeholder() {
  return <div className="h-72 animate-pulse rounded-lg border bg-muted/30" aria-hidden="true" />;
}

const load = (name) => dynamic(() => import("./charts-impl").then((m) => m[name]), { ssr: false, loading: Placeholder });

export const ColumnsChartCard = load("ColumnsChartCard");
export const AreaChartCard = load("AreaChartCard");
export const RankedBarsCard = load("RankedBarsCard");
export const DonutCard = load("DonutCard");
