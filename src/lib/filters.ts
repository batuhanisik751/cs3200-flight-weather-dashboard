// Filter bar logic (pure). A view supports a filter only if its CSV has the column for it.
import type { Row } from "./contract";

export interface Filters {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  airline: string; // carrier code, "" = all
  airport: string; // IATA code, "" = all
}

export const JAN_START = "2026-01-01";
export const JAN_END = "2026-01-31";
export const DEFAULT_FILTERS: Filters = { from: JAN_START, to: JAN_END, airline: "", airport: "" };

export interface FilterColumns {
  date?: string;
  airline?: string;
  /** Any of these columns may match the selected airport (e.g. origin or destination). */
  airport?: string[];
}

export type FilterName = "date" | "airline" | "airport";

export function activeFilters(f: Filters): FilterName[] {
  const out: FilterName[] = [];
  if (f.from !== JAN_START || f.to !== JAN_END) out.push("date");
  if (f.airline) out.push("airline");
  if (f.airport) out.push("airport");
  return out;
}

/** Filters that are switched on but that this view can't apply. */
export function unsupportedFilters(f: Filters, cols: FilterColumns): FilterName[] {
  return activeFilters(f).filter((name) => !cols[name]);
}

/** Filters that are switched on and that this view does apply (so its rows are filtered). */
export function appliedFilters(f: Filters, cols: FilterColumns): FilterName[] {
  return activeFilters(f).filter((name) => Boolean(cols[name]));
}

/** The filters this view applies, with their values, so its labels can say what they cover. */
export interface FilterScope {
  date?: { from: string; to: string };
  airline?: string;
  airport?: string;
}

export function filterScope(f: Filters, cols: FilterColumns): FilterScope {
  const scope: FilterScope = {};
  for (const name of appliedFilters(f, cols)) {
    if (name === "date") scope.date = { from: f.from, to: f.to };
    if (name === "airline") scope.airline = f.airline;
    if (name === "airport") scope.airport = f.airport;
  }
  return scope;
}

export function applyFilters(rows: Row[], cols: FilterColumns, f: Filters): Row[] {
  return rows.filter((r) => {
    if (cols.date) {
      const d = r[cols.date];
      if (typeof d === "string" && (d < f.from || d > f.to)) return false;
    }
    if (cols.airline && f.airline && r[cols.airline] !== f.airline) return false;
    if (cols.airport && f.airport && !cols.airport.some((c) => r[c] === f.airport)) return false;
    return true;
  });
}

/**
 * Rows of headline_daily.csv to add up for the filters. That file counts every flight at
 * both ends (side "dep" at the airport it left, "arr" at the airport it flew to). With no
 * airport picked, only the "dep" rows count, so each flight counts once; with one picked,
 * both of its sides count: every flight leaving or flying to it.
 */
export function headlineRows(rows: Row[], f: Filters): Row[] {
  return applyFilters(rows, { date: "flight_date", airline: "carrier_code" }, f).filter((r) =>
    f.airport ? r.airport_iata === f.airport : r.side === "dep",
  );
}

export function describeSupport(cols: FilterColumns): string {
  const names = (["date", "airline", "airport"] as FilterName[]).filter((n) => cols[n]);
  return names.length ? `Filters: ${names.join(" · ")}` : "Filters: none";
}

export const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function sum(rows: Row[], col: string): number {
  return rows.reduce((acc, r) => acc + num(r[col]), 0);
}
