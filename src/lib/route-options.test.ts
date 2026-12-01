import { describe, expect, it } from "vitest";
import { firstPlace, firstPlaceLabel, routeOptions, tiedOnScore } from "./route-options";

const opt = (routing: string, carrier: string, type: string, score: number, onTime: number, cancel: number, delay = 10) => ({
  origin_iata: "MIA",
  dest_iata: "LAX",
  routing,
  carrier_code: carrier,
  route_type: type,
  recommendation_score: score,
  trip_on_time_pct: onTime,
  trip_cancel_pct: cancel,
  total_avg_dep_delay_min: delay,
});

describe("routeOptions", () => {
  // MIA -> LAX in the January data: the SQL listed the nonstops first, so a
  // nonstop with score 12 was shown as "#1" above a one-stop with score 2.
  const rows = [
    opt("MIA -> LAX", "AA", "Nonstop", 12, 65.8, 3.6),
    opt("MIA -> LAX", "DL", "Nonstop", 17, 75.5, 2.0),
    opt("MIA -> DEN -> LAX", "UA", "One stop", 2, 71.5, 0.0),
    opt("MIA -> DEN -> LAX", "WN", "One stop", 3, 60.5, 0.0),
    { ...opt("BOS -> MIA", "NK", "Nonstop", 5, 77.3, 8.3), origin_iata: "BOS", dest_iata: "MIA" },
  ];

  it("puts the lowest score first, whatever the route type", () => {
    const got = routeOptions(rows, "MIA", "LAX").map((r) => r.carrier_code);
    expect(got).toEqual(["UA", "WN", "AA", "DL"]);
  });

  it("keeps only the pair (and airline) asked for, without changing the input", () => {
    expect(routeOptions(rows, "MIA", "LAX", "AA")).toHaveLength(1);
    expect(routeOptions(rows, "BOS", "MIA")).toHaveLength(1);
    expect(rows[0].carrier_code).toBe("AA");
  });

  it("breaks a tied score by on-time rate, then cancellations, then nonstop first", () => {
    // BOS -> MIA in the January data: three nonstops all scored 5.
    const tied = [
      opt("BOS -> MIA", "NK", "Nonstop", 5, 77.3, 8.3, 8.0),
      opt("BOS -> MIA", "AA", "Nonstop", 5, 83.2, 7.5, 9.6),
      opt("BOS -> MIA", "DL", "Nonstop", 5, 81.9, 6.5, 13.7),
      opt("BOS -> ATL -> MIA", "F9", "One stop", 8, 50, 6.9, 38),
    ].map((r) => ({ ...r, origin_iata: "BOS", dest_iata: "MIA" }));
    expect(routeOptions(tied, "BOS", "MIA").map((r) => r.carrier_code)).toEqual(["AA", "DL", "NK", "F9"]);

    const sameOnTime = [
      opt("X", "B6", "One stop", 4, 80, 3.0),
      opt("X", "DL", "Nonstop", 4, 80, 3.0),
      opt("X", "UA", "Nonstop", 4, 80, 2.0),
    ];
    expect(routeOptions(sameOnTime, "MIA", "LAX").map((r) => r.carrier_code)).toEqual(["UA", "DL", "B6"]);
  });
});

describe("first place wording", () => {
  it("says ranked #1 when the best score isn't shared", () => {
    const o = routeOptions([opt("A", "UA", "One stop", 2, 71.5, 0), opt("B", "AA", "Nonstop", 12, 65.8, 3.6)], "MIA", "LAX");
    expect(tiedOnScore(o)).toBe(1);
    expect(firstPlace(o)).toBe("clear");
    expect(firstPlaceLabel(o)).toBe("ranked #1 on delays plus cancellations");
  });

  it("says tied, and why the first one is listed first", () => {
    const o = routeOptions(
      [opt("A", "NK", "Nonstop", 5, 77.3, 8.3), opt("B", "AA", "Nonstop", 5, 83.2, 7.5), opt("C", "DL", "Nonstop", 5, 81.9, 6.5)],
      "MIA",
      "LAX",
    );
    expect(tiedOnScore(o)).toBe(3);
    expect(firstPlace(o)).toBe("on-time");
    expect(firstPlaceLabel(o)).toBe("tied #1 on delays plus cancellations with 2 others, and the best on-time rate of them");
  });

  it("says tied on on-time rate too when that's also equal", () => {
    const o = routeOptions([opt("A", "UA", "Nonstop", 4, 80, 2), opt("B", "DL", "Nonstop", 4, 80, 3)], "MIA", "LAX");
    expect(firstPlace(o)).toBe("tie");
    expect(firstPlaceLabel(o)).toBe("tied #1 on delays, cancellations and on-time rate with 1 other");
  });

  it("handles no options", () => {
    expect(tiedOnScore([])).toBe(0);
    expect(firstPlace([])).toBe("clear");
  });
});
