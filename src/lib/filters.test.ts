import { describe, expect, it } from "vitest";
import { demoData } from "@/demo/demo-data";
import { DATASETS, DATASET_KEYS } from "./contract";
import { applyFilters, DEFAULT_FILTERS, unsupportedFilters } from "./filters";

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
