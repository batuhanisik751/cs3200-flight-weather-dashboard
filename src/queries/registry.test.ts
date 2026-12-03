import { describe, expect, it } from "vitest";
import { VARIANTS, type Ctx } from "./registry";

const ctx: Ctx = { airlineName: (c) => ({ AA: "American Airlines", UA: "United Air Lines" })[c] ?? c };
const variant = (id: string) => {
  const v = VARIANTS.find((x) => x.id === id);
  if (!v) throw new Error(`no variant ${id}`);
  return v;
};

// Headline labels must not claim "the most of any airline" or "the worst route"
// when a filter has already narrowed the rows to one airline or one airport.
describe("headline labels under filters", () => {
  it("Q1 (Ray's hub routes) names the airport when filtered by one", () => {
    const rows = [
      { origin_iata: "MIA", dest_iata: "JFK", avg_dep_delay_min: 26.4 },
      { origin_iata: "JFK", dest_iata: "ORD", avg_dep_delay_min: 19.8 },
    ];
    const v = variant("q1-modified");
    expect(v.headline(rows, ctx, {})?.label).toBe("average departure delay on MIA → JFK, the worst interstate route");
    expect(v.headline(rows, ctx, { airport: "JFK" })?.label).toBe(
      "average departure delay on MIA → JFK, the worst interstate route to or from JFK",
    );
  });

  it("Q1 ranks only busy routes when there are any, so a tiny route can't top the list", () => {
    const rows = [
      { origin_iata: "ASE", dest_iata: "DFW", avg_dep_delay_min: 90, total_flights: 12 },
      { origin_iata: "SBN", dest_iata: "ORD", avg_dep_delay_min: 42.2, total_flights: 247 },
      { origin_iata: "DTW", dest_iata: "ORD", avg_dep_delay_min: 37.7, total_flights: 407 },
    ];
    const v = variant("q1-modified");
    expect(v.headline(rows, ctx, {})?.value).toBe("42.2 min");
    expect(v.caption?.(rows)).toBe("Ranks the 2 of 3 interstate routes with at least 200 January flights (about 7 a day).");
  });

  it("Q5 (Ray's delay causes) drops 'the most of any airline' when one airline is selected", () => {
    const rows = [
      { carrier_code: "AA", avg_total_breakdown_delay_min: 23.89 },
      { carrier_code: "UA", avg_total_breakdown_delay_min: 14.34 },
    ];
    const v = variant("q5-modified");
    expect(v.headline(rows, ctx, {})?.label).toBe("average cause-coded delay per flight for American Airlines, the most of any airline");
    const one = v.headline([rows[1]], ctx, { airline: "UA" });
    expect(one?.value).toBe("14.3 min");
    expect(one?.label).toBe("average cause-coded delay per flight for United Air Lines");
  });

  it("Q6 doesn't call an airline's best option #1 overall when that airline is selected", () => {
    const pair = { origin_iata: "BOS", dest_iata: "MIA", trip_cancel_pct: 7, total_avg_dep_delay_min: 10 };
    const rows = [
      { ...pair, routing: "BOS -> MIA", carrier_code: "AA", route_type: "Nonstop", recommendation_score: 3, trip_on_time_pct: 83 },
      { ...pair, routing: "BOS -> MIA", carrier_code: "UA", route_type: "Nonstop", recommendation_score: 9, trip_on_time_pct: 70 },
    ];
    const v = variant("q6-allpairs");
    expect(v.headline(rows, ctx, {})?.label).toBe("best option: American Airlines nonstop, ranked #1 on delays plus cancellations");
    expect(v.headline([rows[1]], ctx, { airline: "UA" })?.label).toBe(
      "best United Air Lines option: nonstop, score 9 on delays plus cancellations (lower is better)",
    );
  });

  it("Q5 (Tab 1 resilience) says 'its steadiest state' when one airline is selected", () => {
    const rows = [{ carrier: "UA", region: "IL", delay_volatility_score: 31.2 }];
    const v = variant("q5-tab1");
    expect(v.headline(rows, ctx, {})?.label).toContain("of any airline in any state");
    const label = v.headline(rows, ctx, { airline: "UA" })?.label ?? "";
    expect(label).toContain("its steadiest state");
    expect(label).not.toContain("any airline");
  });
});
