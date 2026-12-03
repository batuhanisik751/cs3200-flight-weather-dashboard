import { describe, expect, it } from "vitest";
import { demoData } from "@/demo/demo-data";
import { DATASETS, DATASET_KEYS } from "./contract";
import { appliedFilters, applyFilters, DEFAULT_FILTERS, filterScope, headlineRows, unsupportedFilters } from "./filters";

const rows = [
  { flight_date: "2026-01-02", origin_iata: "BOS", dest_iata: "MIA", carrier_code: "B6" },
  { flight_date: "2026-01-25", origin_iata: "ORD", dest_iata: "BOS", carrier_code: "UA" },
  { flight_date: "2026-01-25", origin_iata: "ATL", dest_iata: "DEN", carrier_code: "DL" },
];
const cols = { date: "flight_date", airline: "carrier_code", airport: ["origin_iata", "dest_iata"] };

describe("applyFilters", () => {
  it("keeps everything with the default filters", () => {
    expect(applyFilters(rows, cols, DEFAULT_FILTERS)).toHaveLength(3);
  });
  it("filters by date range, airline, and airport on either end", () => {
    expect(applyFilters(rows, cols, { ...DEFAULT_FILTERS, from: "2026-01-22", to: "2026-01-28" })).toHaveLength(2);
    expect(applyFilters(rows, cols, { ...DEFAULT_FILTERS, airline: "UA" })).toHaveLength(1);
    expect(applyFilters(rows, cols, { ...DEFAULT_FILTERS, airport: "BOS" })).toHaveLength(2);
  });
  it("leaves rows alone for filters the view doesn't support", () => {
    expect(applyFilters(rows, {}, { ...DEFAULT_FILTERS, airline: "UA", airport: "BOS" })).toHaveLength(3);
    expect(unsupportedFilters({ ...DEFAULT_FILTERS, airline: "UA", airport: "BOS" }, { airport: ["origin_iata"] })).toEqual(["airline"]);
  });
});

describe("headlineRows", () => {
  // Two flights: BOS → MIA (B6) and ORD → BOS (UA), each counted at both ends.
  const h = [
    { flight_date: "2026-01-02", airport_iata: "BOS", side: "dep", carrier_code: "B6", flights: 1 },
    { flight_date: "2026-01-02", airport_iata: "MIA", side: "arr", carrier_code: "B6", flights: 1 },
    { flight_date: "2026-01-25", airport_iata: "ORD", side: "dep", carrier_code: "UA", flights: 1 },
    { flight_date: "2026-01-25", airport_iata: "BOS", side: "arr", carrier_code: "UA", flights: 1 },
  ];
  const total = (f: typeof DEFAULT_FILTERS) => headlineRows(h, f).reduce((a, r) => a + Number(r.flights), 0);
  it("counts each flight once across all airports", () => {
    expect(total(DEFAULT_FILTERS)).toBe(2);
  });
  it("counts flights leaving or flying to the picked airport", () => {
    expect(total({ ...DEFAULT_FILTERS, airport: "BOS" })).toBe(2);
    expect(total({ ...DEFAULT_FILTERS, airport: "MIA" })).toBe(1);
  });
  it("applies the date and airline filters too", () => {
    expect(total({ ...DEFAULT_FILTERS, airline: "UA" })).toBe(1);
    expect(total({ ...DEFAULT_FILTERS, airport: "BOS", from: "2026-01-20" })).toBe(1);
  });
});

describe("appliedFilters", () => {
  it("is empty with the default filters", () => {
    expect(appliedFilters(DEFAULT_FILTERS, cols)).toEqual([]);
  });
  it("lists only the filters that are on and that the view uses", () => {
    expect(appliedFilters({ ...DEFAULT_FILTERS, airline: "UA", airport: "BOS" }, { airport: ["origin_iata"] })).toEqual(["airport"]);
    expect(appliedFilters({ ...DEFAULT_FILTERS, from: "2026-01-22" }, cols)).toEqual(["date"]);
    expect(appliedFilters({ ...DEFAULT_FILTERS, airline: "UA" }, {})).toEqual([]);
  });
});

describe("filterScope", () => {
  it("is empty with the default filters", () => {
    expect(filterScope(DEFAULT_FILTERS, cols)).toEqual({});
  });
  it("gives the values of the filters the view applies, and nothing else", () => {
    const f = { ...DEFAULT_FILTERS, from: "2026-01-22", to: "2026-01-28", airline: "UA", airport: "ORD" };
    expect(filterScope(f, cols)).toEqual({ date: { from: "2026-01-22", to: "2026-01-28" }, airline: "UA", airport: "ORD" });
    expect(filterScope(f, { airline: "carrier_code" })).toEqual({ airline: "UA" });
  });
});

describe("demo data", () => {
  it("matches the data contract for every dataset", () => {
    const demo = demoData();
    for (const key of DATASET_KEYS) {
      const expected = Object.keys(DATASETS[key].columns).sort();
      expect(demo[key].length, key).toBeGreaterThan(0);
      for (const row of demo[key]) expect(Object.keys(row).sort(), key).toEqual(expected);
    }
  });
  it("covers every hub pair for Check my flight", () => {
    const pairs = new Set(demoData().q6_routes_all_pairs.map((r) => `${r.origin_iata}-${r.dest_iata}`));
    expect(pairs.size).toBe(90);
  });
});
