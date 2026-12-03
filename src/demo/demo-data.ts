// Made-up sample rows for demo mode (?demo=1). Every value here is invented for
// design review. Shapes match the data contract exactly, so demo mode exercises
// the same code paths as real CSVs. Deterministic, so screenshots are stable.
import type { DatasetKey, Row } from "@/lib/contract";
import { AIRLINE_NAMES, HUBS } from "@/lib/contract";

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const day = (d: number) => `2026-01-${String(d).padStart(2, "0")}`;

/** Spread an integer total over weights, exactly (largest remainder). */
function spread(total: number, weights: number[]): number[] {
  const w = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map((x) => (total * x) / w);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i]++;
    left--;
  }
  return out;
}

// Daily cancellations by cause (same shape as the Figma design).
const WEATHER = [2, 0, 4, 1, 0, 3, 12, 6, 2, 118, 86, 9, 3, 0, 2, 5, 1, 0, 4, 7, 3, 18, 10, 64, 478, 342, 81, 22, 6, 3, 1];
const CARRIER = [14, 9, 11, 8, 7, 12, 10, 9, 8, 16, 15, 12, 9, 8, 7, 10, 11, 9, 8, 12, 10, 9, 11, 14, 22, 19, 13, 10, 9, 8, 7];
const NAS = [4, 3, 5, 2, 3, 4, 6, 4, 3, 12, 10, 5, 3, 2, 3, 4, 3, 2, 4, 5, 3, 6, 5, 9, 15, 12, 8, 5, 4, 3, 2];
const SECURITY = Array.from({ length: 31 }, (_, i) => (i === 4 || i === 17 ? 1 : 0));

const NORTH = new Set(["BOS", "JFK", "ORD", "DEN", "SEA"]);
const CARRIERS_BY_HUB: Record<string, string[]> = {
  ATL: ["DL", "WN", "F9"], BOS: ["B6", "DL", "AA"], DEN: ["UA", "WN", "F9"], DFW: ["AA", "NK", "UA"],
  JFK: ["B6", "DL", "AA"], LAX: ["AS", "UA", "DL"], MIA: ["AA", "NK", "DL"], ORD: ["UA", "AA", "WN"],
  SEA: ["AS", "DL", "UA"], SFO: ["UA", "AS", "B6"],
};

function buildDaily() {
  const r = rng(7);
  const hubs = HUBS.map((h) => h.iata);
  const routes: { o: string; d: string; c: string; base: number }[] = [];
  for (const o of hubs) {
    const others = hubs.filter((h) => h !== o);
    for (let k = 0; k < 3; k++) {
      const d = others[(hubs.indexOf(o) * 3 + k * 2) % others.length];
      for (const c of CARRIERS_BY_HUB[o].slice(0, 2)) routes.push({ o, d, c, base: 14 + Math.floor(r() * 9) });
    }
  }
  const headline: Row[] = [];
  const timeline = new Map<string, Row>();
  for (let i = 0; i < 31; i++) {
    const storm = WEATHER[i] > 50;
    const wW = routes.map((rt) => (storm && NORTH.has(rt.o) ? 4 : 1) * (0.5 + r()));
    const wOther = routes.map(() => 0.5 + r());
    const wx = spread(WEATHER[i], wW);
    const ca = spread(CARRIER[i], wOther);
    const na = spread(NAS[i], wOther);
    const se = spread(SECURITY[i], wOther);
    routes.forEach((rt, j) => {
      const cancelled = wx[j] + ca[j] + na[j] + se[j];
      const flights = Math.max(rt.base, cancelled + 2);
      const departed = flights - cancelled;
      const avgLate = (storm ? 38 : 14) + r() * 10;
      const totalLate = Math.round(departed * avgLate);
      const causeMin = Math.round(totalLate * 0.82);
      const wxShare = storm ? 0.22 : 0.04;
      const stats = {
        carrier_code: rt.c, flights, cancelled, weather_cancelled: wx[j], departed,
        departed_15_plus_late: Math.round(departed * (storm ? 0.45 : 0.19)),
        total_dep_delay_min: totalLate, weather_delay_min: Math.round(causeMin * wxShare), all_causes_delay_min: causeMin,
      };
      // Counted at both ends, like headline_numbers.sql.
      headline.push({ flight_date: day(i + 1), airport_iata: rt.o, side: "dep", ...stats });
      headline.push({ flight_date: day(i + 1), airport_iata: rt.d, side: "arr", ...stats });
      const key = `${i}|${rt.o}|${rt.c}`;
      const t = timeline.get(key) ?? {
        flight_date: day(i + 1), origin_iata: rt.o, carrier_code: rt.c, flights: 0, cancelled: 0,
        cancelled_carrier: 0, cancelled_weather: 0, cancelled_nas: 0, cancelled_security: 0,
      };
      t.flights = (t.flights as number) + flights;
      t.cancelled = (t.cancelled as number) + cancelled;
      t.cancelled_carrier = (t.cancelled_carrier as number) + ca[j];
      t.cancelled_weather = (t.cancelled_weather as number) + wx[j];
      t.cancelled_nas = (t.cancelled_nas as number) + na[j];
      t.cancelled_security = (t.cancelled_security as number) + se[j];
      timeline.set(key, t);
    });
  }
  return { headline, timeline: [...timeline.values()] };
}

const RUNWAYS: Record<string, string[]> = {
  ATL: ["08L/26R", "08R/26L", "09L/27R", "09R/27L", "10/28"],
  BOS: ["04L/22R", "04R/22L", "09/27", "14/32", "15L/33R", "15R/33L"],
  DEN: ["07/25", "08/26", "16L/34R", "16R/34L", "17L/35R", "17R/35L"],
  DFW: ["13L/31R", "13R/31L", "17C/35C", "17L/35R", "17R/35L", "18L/36R", "18R/36L"],
  JFK: ["04L/22R", "04R/22L", "13L/31R", "13R/31L"],
  LAX: ["06L/24R", "06R/24L", "07L/25R", "07R/25L"],
  MIA: ["08L/26R", "08R/26L", "09/27", "12/30"],
  ORD: ["04L/22R", "04R/22L", "09C/27C", "09L/27R", "09R/27L", "10C/28C", "10L/28R", "10R/28L"],
  SEA: ["16C/34C", "16L/34R", "16R/34L"],
  SFO: ["01L/19R", "01R/19L", "10L/28R", "10R/28L"],
};
const DEN_SHARES: Record<string, number[]> = {
  "07/25": [58, 24, 12, 6], "08/26": [60, 23, 11, 6], "16L/34R": [78, 14, 6, 2],
  "16R/34L": [77, 15, 6, 2], "17L/35R": [80, 13, 5, 2], "17R/35L": [81, 12, 5, 2],
};
const BANDS = ["0-10", "10-15", "15-20", "20+"];

function buildCrosswind() {
  const r = rng(11);
  const bands: Row[] = [];
  const summary: Row[] = [];
  for (const [ap, rws] of Object.entries(RUNWAYS)) {
    for (const rw of rws) {
      let shares = DEN_SHARES[rw] && ap === "DEN" ? DEN_SHARES[rw] : null;
      if (!shares) {
        const hi = 3 + r() * 12;
        shares = [100 - hi - 12 - r() * 8, 12 + r() * 6, hi * 0.65, hi * 0.35];
      }
      const total = 1100;
      const obs = spread(total, shares);
      obs.forEach((o, j) => bands.push({ iata_code: ap, runway_designator: rw, crosswind_band: BANDS[j], observations: o }));
      summary.push({
        iata_code: ap, airport_name: `${HUBS.find((h) => h.iata === ap)?.city} International`, runway_designator: rw,
        length_ft: 9000 + Math.round(r() * 3000), surface_type: "CONC", observed_wind_hours: total,
        avg_wind_knots: +(8 + r() * 4).toFixed(2), peak_wind_or_gust_knots: +(30 + r() * 15).toFixed(2),
        avg_crosswind_knots: +(4 + r() * 4).toFixed(2), max_crosswind_knots: +(22 + r() * 12).toFixed(2),
        hours_crosswind_ge_15kt: obs[2] + obs[3],
      });
    }
  }
  return { bands, summary };
}

function buildRoutes() {
  const r = rng(23);
  const hubs = HUBS.map((h) => h.iata);
  const rows: Row[] = [];
  for (const o of hubs) for (const d of hubs) {
    if (o === d) continue;
    const base = 120 + Math.round(r() * 200);
    const opts: Row[] = [];
    const nonstop = [...new Set([...CARRIERS_BY_HUB[o].slice(0, 2), CARRIERS_BY_HUB[d][0]])].slice(0, 2);
    for (const c of nonstop) {
      opts.push({ route_type: "Nonstop", routing: `${o} -> ${d}`, carrier_code: c, fewest_leg_flights: 30 + Math.round(r() * 250),
        flying_time_min: base, total_avg_dep_delay_min: +(8 + r() * 18).toFixed(1), trip_cancel_pct: +(1 + r() * 4).toFixed(1), trip_on_time_pct: +(64 + r() * 18).toFixed(1) });
    }
    const vias = hubs.filter((h) => h !== o && h !== d);
    for (let k = 0; k < 3; k++) {
      const m = vias[Math.floor(r() * vias.length)];
      const c = CARRIERS_BY_HUB[m][0];
      if (opts.some((x) => x.routing === `${o} -> ${m} -> ${d}`)) continue;
      opts.push({ route_type: "One stop", routing: `${o} -> ${m} -> ${d}`, carrier_code: c, fewest_leg_flights: 20 + Math.round(r() * 120),
        flying_time_min: Math.round(base * (1.1 + r() * 0.35)), total_avg_dep_delay_min: +(20 + r() * 25).toFixed(1),
        trip_cancel_pct: +(1.5 + r() * 5).toFixed(1), trip_on_time_pct: +(44 + r() * 20).toFixed(1) });
    }
    const rank = (key: string) => {
      const sorted = [...opts].sort((a, b) => (a[key] as number) - (b[key] as number));
      return (row: Row) => 1 + sorted.findIndex((x) => x[key] === row[key]);
    };
    const dr = rank("total_avg_dep_delay_min");
    const cr = rank("trip_cancel_pct");
    for (const x of opts) { x.delay_rank = dr(x); x.cancel_rank = cr(x); x.recommendation_score = (x.delay_rank as number) + (x.cancel_rank as number); }
    opts.sort((a, b) => Number(b.route_type === "Nonstop") - Number(a.route_type === "Nonstop") || (a.recommendation_score as number) - (b.recommendation_score as number));
    for (const x of opts) rows.push({ origin_iata: o, dest_iata: d, ...x });
  }
  // Match the design's featured pair: BOS -> MIA.
  return rows;
}

function buildResilience() {
  const r = rng(31);
  const states = ["GA", "IL", "NY", "MA", "TX", "CO", "FL", "CA", "WA"];
  const carriers = ["DL", "WN", "AA", "F9", "NK", "UA", "B6", "AS"];
  const rows: Row[] = [];
  for (const s of states) {
    const picks = carriers.filter(() => r() > 0.3).slice(0, 6);
    const perf = picks.map((c) => ({ c, n: 40 + Math.round(r() * 900), v: +(22 + r() * 38).toFixed(2), a: +(10 + r() * 30).toFixed(1) }));
    if (s === "GA") {
      perf.splice(0, perf.length,
        { c: "DL", n: 940, v: 28.4, a: 14.2 }, { c: "WN", n: 310, v: 33.9, a: 18.8 }, { c: "AA", n: 180, v: 41.2, a: 22.5 },
        { c: "F9", n: 95, v: 51.7, a: 29.1 }, { c: "NK", n: 70, v: 57.3, a: 31.6 });
    }
    const byVol = [...perf].sort((a, b) => a.n - b.n);
    const q = new Map(byVol.map((p, i) => [p.c, 1 + Math.floor((i * 4) / byVol.length)]));
    for (const p of perf) {
      const peers = perf.filter((x) => q.get(x.c) === q.get(p.c)).sort((a, b) => a.v - b.v);
      rows.push({ carrier: p.c, region: s, volume_quartile: q.get(p.c)!, flight_count: p.n, avg_delay_min: p.a, delay_volatility_score: p.v, resilience_rank: 1 + peers.findIndex((x) => x.c === p.c) });
    }
  }
  return rows;
}

let cache: Record<DatasetKey, Row[]> | null = null;

export function demoData(): Record<DatasetKey, Row[]> {
  if (cache) return cache;
  const { headline, timeline } = buildDaily();
  const { bands, summary } = buildCrosswind();
  cache = {
    headline_daily: headline,
    timeline_cancellations: timeline,
    lookup_airports: HUBS.map((h) => ({ iata_code: h.iata, airport_name: `${h.city} airport`, city: h.city, state_code: "", latitude: null, longitude: null })),
    lookup_airlines: Object.entries(AIRLINE_NAMES).map(([carrier_code, carrier_name]) => ({ carrier_code, carrier_name })),
    q1_interstate_shock: [
      ["Illinois", "Georgia", 68, 412], ["New York", "Florida", 61, 388], ["Colorado", "Texas", 57, 301], ["Massachusetts", "Florida", 54, 276],
      ["Georgia", "New York", 50, 342], ["Texas", "California", 47, 290], ["Illinois", "New York", 45, 255], ["California", "Washington", 42, 198],
    ].map(([o, d, avg, k]) => ({ origin_state: o, destination_state: d, calm_arrivals: (k as number) * 6, knockon_flights: k, pct_knockon: +((100 / 6)).toFixed(1), avg_knockon_delay_min: avg, total_impact_hours: +(((avg as number) * (k as number)) / 60).toFixed(1) })),
    q1m_hub_routes: [
      ["ORD", "IL", "LGA", "NY"], ["BOS", "MA", "ATL", "GA"], ["JFK", "NY", "MIA", "FL"], ["DEN", "CO", "SEA", "WA"], ["DFW", "TX", "LAX", "CA"],
      ["ATL", "GA", "ORD", "IL"], ["SFO", "CA", "JFK", "NY"], ["MIA", "FL", "BOS", "MA"],
    ].map(([o, os, d, ds], i) => ({ origin_iata: o, origin_state: os, dest_iata: d === "LGA" ? "JFK" : d, dest_state: ds, distance_miles: 700 + i * 160, typical_air_time_min: 120 + i * 18, total_flights: 900 - i * 70, cancellation_rate_pct: +(2 + i * 0.6).toFixed(2), avg_taxi_out_min: +(16 + i * 0.8).toFixed(1), avg_dep_delay_min: +(28 - i * 1.9).toFixed(1), avg_total_breakdown_delay_min: +(24 - i * 1.5).toFixed(2) })),
    q2_airports_adverse_weather: [
      ["ORD", 14, 52], ["JFK", 16, 47], ["BOS", 12, 41], ["DEN", 15, 40], ["ATL", 11, 33], ["SEA", 9, 27], ["SFO", 13, 30], ["DFW", 12, 28], ["MIA", 10, 22], ["LAX", 9, 18],
    ].map(([a, f, ad], i) => ({ iata_code: a, airport_name: `${HUBS.find((h) => h.iata === a)?.city} airport`, adverse_flights: 900 - i * 60, fair_avg_delay_min: f, adverse_avg_delay_min: ad, delay_increase_min: (ad as number) - (f as number), fair_cancel_pct: 1.2, adverse_cancel_pct: +(9 - i * 0.6).toFixed(2), cancel_increase_pct_pts: +(7.8 - i * 0.6).toFixed(2), delay_rank: i + 1, cancel_rank: i + 1, overall_impact_score: 2 * (i + 1) })),
    q2m_weather_conditions: [
      ["Freezing Rain", 143, 76.9, 42.1], ["Snow", 1420, 31.2, 38.4], ["Thunderstorm", 14, 7.1, 35.2], ["Fog", 1170, 6.4, 24.8], ["Rain", 1820, 4.1, 21.3], ["Cloudy", 12230, 2.2, 17.9], ["Clear", 17250, 1.1, 14.6],
    ].map(([c, n, cr, dd]) => ({ condition_category: c, total_flights: n, cancellation_rate_pct: cr, avg_taxi_out_min: 19.5, avg_dep_delay_min: dd, avg_weather_delay_min: +((dd as number) / 4).toFixed(2), avg_nas_delay_min: 4.2, avg_total_breakdown_delay_min: +((dd as number) * 0.9).toFixed(2) })),
    q3_tail_rotation: [
      ...[[887, 195.1, 1964], [756, 115.1, 1412], [548, 100.1, 1385], [351, 56.6, 1102], [143, 73.4, 990], [69, 40.3, 640]].map(([p, a, w], i) => ({ day_type: "Weather delay 45+ min on 1st flight", leg_of_day: i + 1, planes: p, avg_dep_delay_min: a, worst_dep_delay_min: w })),
      ...[[7210, 5.2, 3339], [6840, 10.1, 1210], [5920, 12.5, 1102], [4630, 13.7, 990], [3110, 15.2, 870], [1880, 16.4, 760]].map(([p, a, w], i) => ({ day_type: "No weather delay on 1st flight", leg_of_day: i + 1, planes: p, avg_dep_delay_min: a, worst_dep_delay_min: w })),
    ],
    q3m_turnaround: [["B6", "ATL", 88], ["AA", "ORD", 140], ["UA", "DEN", 210], ["DL", "BOS", 96], ["WN", "DEN", 180], ["AS", "SEA", 160], ["NK", "MIA", 54], ["F9", "DEN", 72]].map(([c, h, n], i) => ({ carrier_code: c, hub_iata: h, connected_legs: n, avg_turnaround_min: 95 - i * 4, tight_or_negative_buffer_pct: +(17 - i * 1.4).toFixed(2), avg_curr_dep_delay_min: +(34 - i * 2.5).toFixed(1), avg_late_aircraft_delay_min: +(19.6 - i * 1.8).toFixed(2), avg_dep_delay_tight_turn_min: +(119 - i * 9).toFixed(1), avg_dep_delay_ample_turn_min: +(11 - i * 0.6).toFixed(1) })),
    q4m_runway_crosswind: summary,
    q4_crosswind_bands: bands,
    q5_carrier_resilience: buildResilience(),
    q5m_airline_delay_causes: ["AA", "B6", "DL", "UA", "WN", "AS", "NK", "F9"].map((c, i) => ({ carrier_code: c, carrier_name: AIRLINE_NAMES[c], primary_hub_iata: "Multi/Unassigned", total_flights: 6000 - i * 600, cancellation_rate_pct: +(2.6 + i * 0.3).toFixed(2), avg_dep_delay_min: +(21.7 - i * 1.1).toFixed(1), avg_carrier_delay_min: +(8.8 - i * 0.6).toFixed(2), avg_weather_delay_min: +(2.6 - i * 0.2).toFixed(2), avg_nas_delay_min: +(4.1 - i * 0.2).toFixed(2), avg_late_aircraft_delay_min: +(6.2 - i * 0.4).toFixed(2), avg_security_delay_min: 0.05, avg_total_breakdown_delay_min: +(21.75 - i * 1.4).toFixed(2) })),
    q6_routes_all_pairs: buildRoutes(),
  };
  return cache;
}
