import { describe, expect, it } from "vitest";
import type { DatasetResult } from "./contract";
import { packResult, unpackResult } from "./pack";

describe("pack / unpack", () => {
  it("round-trips rows, including nulls", () => {
    const result: DatasetResult = {
      status: "connected",
      rows: [
        { flight_date: "2026-01-02", airport_iata: "BOS", flights: 12, weather_delay_min: null },
        { flight_date: "2026-01-03", airport_iata: "PVD", flights: 3, weather_delay_min: 41 },
      ],
    };
    const packed = packResult(result);
    expect(packed).toEqual({
      status: "connected",
      columns: ["flight_date", "airport_iata", "flights", "weather_delay_min"],
      data: [
        ["2026-01-02", "BOS", 12, null],
        ["2026-01-03", "PVD", 3, 41],
      ],
    });
    expect(unpackResult(packed)).toEqual(result);
  });

  it("passes missing and error results through unchanged", () => {
    expect(unpackResult(packResult({ status: "missing" }))).toEqual({ status: "missing" });
    expect(unpackResult(packResult({ status: "error", message: "bad" }))).toEqual({ status: "error", message: "bad" });
  });
});
