"use client";
// One entry per query version. Each panel slot (Q1–Q6) shows the version named in ACTIVE.
// To switch a slot between the Tab 1 version and Ray's Modified Queries version,
// change one line in ACTIVE. Copy (titles, blurbs, takeaways) lives here too.
import { useMemo, useState, type ReactNode } from "react";
import type { DatasetKey, Row } from "@/lib/contract";
import type { FilterColumns, FilterScope } from "@/lib/filters";
import { num } from "@/lib/filters";
import { fmtPct, ordinal } from "@/lib/format";
import { firstPlaceLabel, routeOptions } from "@/lib/route-options";
import { DumbbellChart, HBarChart, LineChart, RouteList, StackedHBar } from "@/components/charts";
import { InlineSelect } from "@/components/ui";

export type SlotId = "q1" | "q2" | "q3" | "q4" | "q5" | "q6";

export interface Ctx {
  airlineName: (code: string) => string;
}

export interface Variant {
  id: string;
  slot: SlotId;
  /** "Tab 1 version", "Modified Queries version", ... */
  version: string;
  owner: string;
  title: string;
  dataset: DatasetKey;
  filters: FilterColumns;
  /** scope = the filters applied to rows, so a label never claims "the most of any" over a filtered subset. */
  headline: (rows: Row[], ctx: Ctx, scope: FilterScope) => { value: string; label: string } | null;
  Chart: (props: { rows: Row[]; ctx: Ctx }) => ReactNode;
  legend?: { label: string; color: string; shape?: "dot" | "square" }[];
  caption?: (rows: Row[]) => string;
  /** One-line finding for real data. null until the team writes it from final results. */
  takeaway: string | null;
  /** Takeaway shown in demo mode (matches the sample data). */
  demoTakeaway: string;
  traveler: string;
  industry: string;
  techniques: string[];
  link?: { text: string; href: string };
}

/** Which version each slot shows. The team chose Ray's Modified Queries (Nov 30); Q3 is the plane
 *  rotation query, Query 5 in the team's final queries (Dec 2). */
export const ACTIVE: Record<SlotId, string> = {
  q1: "q1-modified",
  q2: "q2-modified",
  q3: "q3-tab1",
  q4: "q4-bands",
  q5: "q5-modified",
  q6: "q6-allpairs",
};

const STATES: Record<string, string> = {
  Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO", Connecticut: "CT",
  Delaware: "DE", Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID", Illinois: "IL", Indiana: "IN", Iowa: "IA",
  Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD", Massachusetts: "MA", Michigan: "MI",
  Minnesota: "MN", Mississippi: "MS", Missouri: "MO", Montana: "MT", Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH",
  "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", Ohio: "OH",
  Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA", "Rhode Island": "RI", "South Carolina": "SC", "South Dakota": "SD",
  Tennessee: "TN", Texas: "TX", Utah: "UT", Vermont: "VT", Virginia: "VA", Washington: "WA", "West Virginia": "WV",
  Wisconsin: "WI", Wyoming: "WY", "Puerto Rico": "PR", "U.S. Virgin Islands": "VI", Guam: "GU",
};
const STATE_NAMES = Object.fromEntries(Object.entries(STATES).map(([n, c]) => [c, n]));
const abbr = (s: unknown) => STATES[String(s)] ?? String(s);
const stateName = (s: unknown) => STATE_NAMES[String(s)] ?? String(s);
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const r1 = (v: unknown) => num(v).toFixed(1);
const maxBy = (rows: Row[], col: string) => rows.reduce<Row | null>((best, r) => (best === null || num(r[col]) > num(best[col]) ? r : best), null);
const minBy = (rows: Row[], col: string) => rows.reduce<Row | null>((best, r) => (best === null || num(r[col]) < num(best[col]) ? r : best), null);

// ---------------- Q1 ----------------

const q1Tab1: Variant = {
  id: "q1-tab1",
  slot: "q1",
  version: "Tab 1 version",
  owner: "Conner",
  title: "Which state-to-state routes pick up the longest knock-on delays, even when the destination’s weather is calm?",
  dataset: "q1_interstate_shock",
  filters: {},
  headline: (rows) => {
    const top = maxBy(rows, "avg_knockon_delay_min");
    if (!top) return null;
    return {
      value: `${Math.round(num(top.avg_knockon_delay_min))} min`,
      label: `average knock-on delay on the worst route (${abbr(top.origin_state)} → ${abbr(top.destination_state)}), from planes that arrived late on their previous flight`,
    };
  },
  Chart: ({ rows }) => (
    <HBarChart
      label="Average knock-on delay by state-to-state route"
      data={[...rows]
        .sort((a, b) => num(b.avg_knockon_delay_min) - num(a.avg_knockon_delay_min))
        .slice(0, 10)
        .map((r) => ({
          label: `${abbr(r.origin_state)} → ${abbr(r.destination_state)}`,
          value: num(r.avg_knockon_delay_min),
          valueLabel: `${Math.round(num(r.avg_knockon_delay_min))} min`,
          tip: [
            `${s(r.origin_state)} → ${s(r.destination_state)}`,
            `${r1(r.avg_knockon_delay_min)} min average knock-on delay`,
            `${num(r.knockon_flights).toLocaleString()} of ${num(r.calm_arrivals).toLocaleString()} calm arrivals (${r1(r.pct_knockon)}%)`,
            `${r1(r.total_impact_hours)} hours in total`,
          ],
        }))}
    />
  ),
  takeaway: null,
  demoTakeaway: "Calm skies at the destination don’t guarantee an on-time arrival. Late planes carry delays across state lines.",
  traveler: "Avoid tight connections on routes that often inherit late inbound planes.",
  industry: "Shows where spare aircraft or schedule padding would stop delays spreading.",
  techniques: ["CTE", "conditional aggregation", "time-zone conversion", "HAVING"],
};

// Routes with only a few flights swing to extreme averages, so the panel ranks busy routes.
const MIN_ROUTE_FLIGHTS = 200;
const busyRoutes = (rows: Row[]) => {
  const busy = rows.filter((r) => num(r.total_flights) >= MIN_ROUTE_FLIGHTS);
  return busy.length ? busy : rows;
};

const q1Modified: Variant = {
  id: "q1-modified",
  slot: "q1",
  version: "Modified Queries version",
  owner: "Ray",
  title: "Which interstate routes have the worst delays, taxi-out times and cancellations?",
  dataset: "q1m_hub_routes",
  filters: { airport: ["origin_iata", "dest_iata"] },
  headline: (rows, _ctx, scope) => {
    const top = maxBy(busyRoutes(rows), "avg_dep_delay_min");
    if (!top) return null;
    const among = scope.airport ? `the worst interstate route to or from ${scope.airport}` : "the worst interstate route";
    return { value: `${r1(top.avg_dep_delay_min)} min`, label: `average departure delay on ${s(top.origin_iata)} → ${s(top.dest_iata)}, ${among}` };
  },
  caption: (rows) =>
    busyRoutes(rows) === rows
      ? `No route here had ${MIN_ROUTE_FLIGHTS}+ flights, so all ${rows.length.toLocaleString()} are ranked.`
      : `Ranks the ${busyRoutes(rows).length.toLocaleString()} of ${rows.length.toLocaleString()} interstate routes with at least ${MIN_ROUTE_FLIGHTS} January flights (about 7 a day).`,
  Chart: ({ rows }) => (
    <HBarChart
      label="Average departure delay by route"
      data={[...busyRoutes(rows)]
        .sort((a, b) => num(b.avg_dep_delay_min) - num(a.avg_dep_delay_min))
        .slice(0, 10)
        .map((r) => ({
          label: `${s(r.origin_iata)} → ${s(r.dest_iata)}`,
          value: num(r.avg_dep_delay_min),
          valueLabel: `${r1(r.avg_dep_delay_min)} min`,
          tip: [`${s(r.origin_iata)} → ${s(r.dest_iata)}`, `${num(r.total_flights).toLocaleString()} flights`, `${r1(r.cancellation_rate_pct)}% cancelled`, `${r1(r.avg_taxi_out_min)} min taxi-out`],
        }))}
    />
  ),
  takeaway: "Chicago O’Hare is on 8 of the 20 worst busy routes: South Bend → O’Hare averaged 42 min late, against 15.5 min on the typical interstate route.",
  demoTakeaway: "A handful of long interstate routes carry most of the delay between hubs.",
  traveler: "Check how your route compares before picking a flight.",
  industry: "Flags routes where taxi-out time and delays point to congestion.",
  techniques: ["multi-table joins", "conditional aggregation"],
};

// ---------------- Q2 ----------------

const q2Tab1: Variant = {
  id: "q2-tab1",
  slot: "q2",
  version: "Tab 1 version",
  owner: "Ben",
  title: "Which airports suffer most when the weather turns bad, compared with their own fair-weather days?",
  dataset: "q2_airports_adverse_weather",
  filters: { airport: ["iata_code"] },
  legend: [
    { label: "Fair weather", color: "var(--gray)", shape: "dot" },
    { label: "Adverse weather", color: "var(--s1)", shape: "dot" },
  ],
  headline: (rows) => {
    const top = maxBy(rows, "delay_increase_min");
    if (!top) return null;
    return {
      value: `+${Math.round(num(top.delay_increase_min))} min`,
      label: `extra average departure delay at ${s(top.iata_code)} in adverse weather (snow, freezing rain, storms, fog or visibility under 3 mi)`,
    };
  },
  Chart: ({ rows }) => (
    <DumbbellChart
      label="Average departure delay in fair and adverse weather, by airport"
      unit="min"
      data={[...rows]
        .sort((a, b) => num(b.delay_increase_min) - num(a.delay_increase_min))
        .map((r) => ({
          label: s(r.iata_code),
          a: num(r.fair_avg_delay_min),
          b: num(r.adverse_avg_delay_min),
          note: `+${Math.round(num(r.delay_increase_min))}`,
          tip: [
            s(r.airport_name) || s(r.iata_code),
            `Fair: ${r1(r.fair_avg_delay_min)} min · ${fmtPct(num(r.fair_cancel_pct))} cancelled`,
            `Adverse: ${r1(r.adverse_avg_delay_min)} min · ${fmtPct(num(r.adverse_cancel_pct))} cancelled`,
            `${num(r.adverse_flights).toLocaleString()} adverse-weather flights`,
          ],
        }))}
    />
  ),
  takeaway: null,
  demoTakeaway: "Northern hubs lose the most time when snow, fog or storms move in.",
  traveler: "Leave extra connection time at the airports near the top of this list in winter.",
  industry: "Shows which hubs need de-icing, staffing or slot buffers first.",
  techniques: ["window functions (LEAD, RANK)", "CTEs", "conditional aggregation"],
};

const q2Modified: Variant = {
  id: "q2-modified",
  slot: "q2",
  version: "Modified Queries version",
  owner: "Ray",
  title: "How do delays, taxi-out times and cancellations change with the weather at departure?",
  dataset: "q2m_weather_conditions",
  filters: {},
  headline: (rows) => {
    const top = maxBy(rows, "cancellation_rate_pct");
    if (!top) return null;
    return { value: fmtPct(num(top.cancellation_rate_pct)), label: `of flights were cancelled when the nearest weather report said ${s(top.condition_category).toLowerCase()}` };
  },
  Chart: ({ rows }) => (
    <HBarChart
      label="Average departure delay by weather condition"
      labelWidth={110}
      data={[...rows]
        .sort((a, b) => num(b.avg_dep_delay_min) - num(a.avg_dep_delay_min))
        .map((r) => ({
          label: s(r.condition_category),
          value: num(r.avg_dep_delay_min),
          valueLabel: `${r1(r.avg_dep_delay_min)} min`,
          tip: [s(r.condition_category), `${num(r.total_flights).toLocaleString()} flights`, `${r1(r.cancellation_rate_pct)}% cancelled`, `${r1(r.avg_taxi_out_min)} min taxi-out`],
        }))}
    />
  ),
  takeaway: "Freezing rain cancelled 85% of departures and snow 24%, against about 3% in clear or cloudy weather. Rain and fog only raised it to about 5%.",
  demoTakeaway: "Freezing rain and snow cancel far more flights than any other weather.",
  traveler: "Freezing rain in the forecast is the strongest sign your flight may not go.",
  industry: "Quantifies the delay and cancellation cost of each type of weather.",
  techniques: ["window function (ROW_NUMBER)", "nearest-match join", "CTE"],
};

// ---------------- Q3 ----------------

const WEATHER_DAY = (r: Row) => s(r.day_type).toLowerCase().includes("45");
const q3Lines = (rows: Row[]) => {
  const legs = [1, 2, 3, 4, 5, 6];
  const pick = (pred: (r: Row) => boolean) => legs.map((l) => rows.find((r) => pred(r) && num(r.leg_of_day) === l) ?? null);
  return { legs, weather: pick(WEATHER_DAY), normal: pick((r) => !WEATHER_DAY(r)) };
};

const q3Tab1: Variant = {
  id: "q3-tab1",
  slot: "q3",
  version: "Tab 1 version",
  owner: "Batuhan & Ashley",
  title: "When a plane’s first flight of the day is held up by weather, how late are its later flights?",
  dataset: "q3_tail_rotation",
  filters: {},
  legend: [
    { label: "Weather-delayed morning (45+ min)", color: "var(--s1)", shape: "dot" },
    { label: "Normal morning", color: "var(--s2)", shape: "dot" },
  ],
  headline: (rows) => {
    const { weather, normal } = q3Lines(rows);
    const w2 = weather[1];
    const n2 = normal[1];
    if (!w2 || !n2) return null;
    const diff = num(w2.avg_dep_delay_min) - num(n2.avg_dep_delay_min);
    return { value: `${diff >= 0 ? "+" : "−"}${Math.abs(Math.round(diff))} min`, label: "how much later the plane’s 2nd flight left, compared with a normal morning" };
  },
  Chart: ({ rows }) => {
    const { legs, weather, normal } = q3Lines(rows);
    const lastOf = (arr: (Row | null)[]) => [...arr].reverse().find(Boolean) ?? null;
    const mk = (arr: (Row | null)[], name: string, color: string, short: string) => {
      const last = lastOf(arr);
      return {
        name,
        color,
        endLabel: last ? `${short} · ${Math.round(num(last.avg_dep_delay_min))} min` : short,
        points: arr.map((r, i) => ({
          x: legs[i],
          y: r ? num(r.avg_dep_delay_min) : null,
          tip: r ? [`${ordinal(legs[i])} flight · ${short}`, `${r1(r.avg_dep_delay_min)} min average delay`, `${num(r.planes).toLocaleString()} planes`, `worst: ${num(r.worst_dep_delay_min).toLocaleString()} min`] : [],
        })),
      };
    };
    return (
      <LineChart
        label="Average departure delay by flight of the day"
        xLabels={legs.map(ordinal)}
        xTitle="flight of the day"
        series={[mk(weather, "Weather-delayed morning", "var(--s1)", "Weather-delayed"), mk(normal, "Normal morning", "var(--s2)", "Normal")]}
      />
    );
  },
  caption: (rows) => {
    const w = q3Lines(rows).weather.filter(Boolean) as Row[];
    if (w.length < 2) return "Average departure delay in minutes, by flight of the day.";
    const last = w[w.length - 1];
    return `Average departure delay in minutes, by flight of the day. Fewer planes fly each later flight: ${num(w[0].planes).toLocaleString()} on the 1st, ${num(last.planes).toLocaleString()} by the ${ordinal(num(last.leg_of_day))}. Uses every January flight, not only hub-to-hub ones.`;
  },
  takeaway: "After a weather-delayed first flight, the plane’s 2nd flight left 115 min late on average, against 10 min after a normal morning. By its 6th flight the gap was still 24 min.",
  demoTakeaway: "A weather-delayed morning stays with the plane all day. Even its 6th flight leaves about 24 min later than usual.",
  traveler: "If your plane’s first flight was weather-delayed, expect your later flight on it to leave late too.",
  industry: "Measures how far one morning disruption ripples through an aircraft’s day.",
  techniques: ["window function (ROW_NUMBER)", "CTEs", "self-join"],
};

const q3Modified: Variant = {
  id: "q3-modified",
  slot: "q3",
  version: "Modified Queries version",
  owner: "Ray",
  title: "How much delay carries over when a plane has a tight turnaround between flights?",
  dataset: "q3m_turnaround",
  filters: { airline: "carrier_code", airport: ["hub_iata"] },
  headline: (rows) => {
    const top = maxBy(rows, "avg_dep_delay_tight_turn_min");
    if (!top) return null;
    return {
      value: `${Math.round(num(top.avg_dep_delay_tight_turn_min))} min`,
      label: `average departure delay after a tight turnaround for ${s(top.carrier_code)} at ${s(top.hub_iata)}, vs ${Math.round(num(top.avg_dep_delay_ample_turn_min))} min with 45+ min to spare`,
    };
  },
  Chart: ({ rows }) => (
    <HBarChart
      label="Departure delay after a tight turnaround, by airline and hub"
      data={[...rows]
        .sort((a, b) => num(b.avg_dep_delay_tight_turn_min) - num(a.avg_dep_delay_tight_turn_min))
        .slice(0, 10)
        .map((r) => ({
          label: `${s(r.carrier_code)} ${s(r.hub_iata)}`,
          value: num(r.avg_dep_delay_tight_turn_min),
          valueLabel: `${Math.round(num(r.avg_dep_delay_tight_turn_min))} min`,
          tip: [`${s(r.carrier_code)} at ${s(r.hub_iata)}`, `${num(r.connected_legs)} connected legs`, `tight turn: ${r1(r.avg_dep_delay_tight_turn_min)} min late`, `ample turn: ${r1(r.avg_dep_delay_ample_turn_min)} min late`],
        }))}
    />
  ),
  takeaway: "With under 15 min between the plane landing and its next scheduled departure, the typical airline and hub saw that flight leave 107 min late, against 5 min with 45+ min to spare.",
  demoTakeaway: "Tight turnarounds turn a late arrival into a late departure.",
  traveler: "A plane that lands late with a short turnaround will likely leave late too.",
  industry: "Shows where longer turnaround buffers would cut knock-on delay.",
  techniques: ["window function (LAG)", "CTEs", "conditional aggregation"],
};

// ---------------- Q4 ----------------

const BAND_ORDER = ["0-10", "10-15", "15-20", "20+"];
const BAND_COLORS = { "0-10": "var(--seq1)", "10-15": "var(--seq2)", "15-20": "var(--seq3)", "20+": "var(--seq4)" };

function bandRows(rows: Row[]) {
  const map = new Map<string, { ap: string; rw: string; counts: Record<string, number> }>();
  for (const r of rows) {
    const k = `${s(r.iata_code)}|${s(r.runway_designator)}`;
    const e = map.get(k) ?? { ap: s(r.iata_code), rw: s(r.runway_designator), counts: {} };
    const band = s(r.crosswind_band).replace(/\s/g, "").replace("–", "-");
    e.counts[band] = (e.counts[band] ?? 0) + num(r.observations);
    map.set(k, e);
  }
  return [...map.values()].map((e) => {
    const total = Object.values(e.counts).reduce((a, b) => a + b, 0) || 1;
    return { ...e, total, strongShare: (100 * ((e.counts["15-20"] ?? 0) + (e.counts["20+"] ?? 0))) / total };
  });
}

function Q4BandsChart({ rows }: { rows: Row[] }) {
  const all = useMemo(() => bandRows(rows), [rows]);
  const airports = useMemo(() => [...new Set(all.map((r) => r.ap))].sort(), [all]);
  const windiest = useMemo(() => [...all].sort((a, b) => b.strongShare - a.strongShare)[0]?.ap ?? "", [all]);
  const [picked, setPicked] = useState<string | null>(null);
  const ap = picked && airports.includes(picked) ? picked : windiest;
  const shown = all.filter((r) => r.ap === ap).sort((a, b) => b.strongShare - a.strongShare);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4">
        <InlineSelect label="Airport" value={ap} options={airports.map((a) => ({ value: a, label: a }))} onChange={setPicked} />
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          {BAND_ORDER.map((b, i) => (
            <span key={b} className="inline-flex items-center gap-1.5 t-small text-ink-2">
              <span className="size-2.5 rounded-[3px]" style={{ background: BAND_COLORS[b as keyof typeof BAND_COLORS] }} />
              {i === 0 ? "0–10 kt" : b.replace("-", "–")}
            </span>
          ))}
        </span>
      </div>
      <StackedHBar
        label={`Share of observations in each crosswind band, ${ap} runways`}
        mode="share"
        colors={BAND_COLORS}
        valueHeader="% at 15+ kt"
        rows={shown.map((r) => ({
          label: r.rw,
          segments: BAND_ORDER.map((b) => ({ key: b, value: r.counts[b] ?? 0 })),
          valueLabel: `${Math.round(r.strongShare)}%`,
          tip: [`${r.ap} runway ${r.rw}`, ...BAND_ORDER.map((b) => `${b.replace("-", "–")} kt: ${Math.round((100 * (r.counts[b] ?? 0)) / r.total)}%`), `${r.total.toLocaleString()} observations`],
        }))}
      />
    </div>
  );
}

const q4Bands: Variant = {
  id: "q4-bands",
  slot: "q4",
  version: "Modified Queries version + bands",
  owner: "Ray",
  title: "How often do strong crosswinds hit each runway at the hub airports?",
  dataset: "q4_crosswind_bands",
  filters: { airport: ["iata_code"] },
  headline: (rows) => {
    const top = [...bandRows(rows)].sort((a, b) => b.strongShare - a.strongShare)[0];
    if (!top) return null;
    return { value: `${Math.round(top.strongShare)}%`, label: `of weather observations on ${top.ap} runway ${top.rw} had a crosswind of 15 knots or more` };
  },
  Chart: ({ rows }) => <Q4BandsChart rows={rows} />,
  caption: () => "Crosswind = wind speed × |sin(wind direction − runway heading)|. Bars show the share of January observations in each band.",
  takeaway: "JFK’s 04/22 runways had a 15+ knot crosswind in 11% of January observations, nearly twice any other hub’s windiest runway. Miami’s and Seattle’s runways never did.",
  demoTakeaway: "Runways that sit across the prevailing wind spend far more time above the 15-knot mark.",
  traveler: "Windy days at these airports mean bumpier landings and more runway changes.",
  industry: "Shows which runways lose capacity first when crosswinds pick up.",
  techniques: ["trigonometry in SQL (SIN, RADIANS)", "REGEXP_REPLACE", "CTE", "CASE bands"],
};

const q4Modified: Variant = {
  id: "q4-modified",
  slot: "q4",
  version: "Modified Queries version",
  owner: "Ray",
  title: "Which runways spend the most time with a strong crosswind?",
  dataset: "q4m_runway_crosswind",
  filters: { airport: ["iata_code"] },
  headline: (rows) => {
    const top = maxBy(rows, "hours_crosswind_ge_15kt");
    if (!top) return null;
    return { value: `${num(top.hours_crosswind_ge_15kt).toLocaleString()} h`, label: `with a 15+ knot crosswind on ${s(top.iata_code)} runway ${s(top.runway_designator)}` };
  },
  Chart: ({ rows }) => (
    <HBarChart
      label="Hours with a 15+ knot crosswind, by runway"
      labelWidth={110}
      data={[...rows]
        .sort((a, b) => num(b.hours_crosswind_ge_15kt) - num(a.hours_crosswind_ge_15kt))
        .slice(0, 10)
        .map((r) => ({
          label: `${s(r.iata_code)} ${s(r.runway_designator)}`,
          value: num(r.hours_crosswind_ge_15kt),
          valueLabel: `${num(r.hours_crosswind_ge_15kt).toLocaleString()} h`,
          tip: [`${s(r.iata_code)} ${s(r.runway_designator)}`, `avg crosswind ${r1(r.avg_crosswind_knots)} kt`, `max ${r1(r.max_crosswind_knots)} kt`, `${num(r.observed_wind_hours).toLocaleString()} observations`],
        }))}
    />
  ),
  takeaway: null,
  demoTakeaway: "Runways that sit across the prevailing wind spend far more time above the 15-knot mark.",
  traveler: "Windy days at these airports mean bumpier landings and more runway changes.",
  industry: "Shows which runways lose capacity first when crosswinds pick up.",
  techniques: ["trigonometry in SQL (SIN, RADIANS)", "REGEXP_REPLACE", "CTE"],
};

// ---------------- Q5 ----------------

function Q5Chart({ rows, ctx }: { rows: Row[]; ctx: Ctx }) {
  const regions = useMemo(() => {
    const count = new Map<string, number>();
    for (const r of rows) count.set(s(r.region), (count.get(s(r.region)) ?? 0) + 1);
    return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
  }, [rows]);
  const [picked, setPicked] = useState<string | null>(null);
  const region = picked && regions.includes(picked) ? picked : regions.includes("GA") ? "GA" : regions[0];
  const shown = rows.filter((r) => s(r.region) === region).sort((a, b) => num(a.delay_volatility_score) - num(b.delay_volatility_score));
  return (
    <div className="flex flex-col gap-3">
      <div>
        <InlineSelect label="State" value={region ?? ""} options={[...regions].sort().map((r) => ({ value: r, label: stateName(r) }))} onChange={setPicked} />
      </div>
      <HBarChart
        label={`Arrival delay volatility on weather days by airline, ${stateName(region)}`}
        labelWidth={150}
        data={shown.map((r) => ({
          label: s(r.carrier),
          sublabel: ctx.airlineName(s(r.carrier)),
          value: num(r.delay_volatility_score),
          valueLabel: `${r1(r.delay_volatility_score)} min`,
          tip: [
            `${ctx.airlineName(s(r.carrier))} in ${stateName(r.region)}`,
            `volatility ${r1(r.delay_volatility_score)} min · avg delay ${r1(r.avg_delay_min)} min`,
            `${num(r.flight_count).toLocaleString()} flights · volume quartile ${num(r.volume_quartile)}`,
            `rank ${num(r.resilience_rank)} in its quartile`,
          ],
        }))}
      />
    </div>
  );
}

const q5Tab1: Variant = {
  id: "q5-tab1",
  slot: "q5",
  version: "Tab 1 version",
  owner: "Andrew",
  title: "On weather days, which airlines keep their arrival delays the most consistent?",
  dataset: "q5_carrier_resilience",
  filters: { airline: "carrier" },
  headline: (rows, ctx, scope) => {
    const best = minBy(rows, "delay_volatility_score");
    if (!best) return null;
    return {
      value: ctx.airlineName(s(best.carrier)),
      label: scope.airline
        ? `steadiest arrival times on weather days in ${stateName(best.region)}, its steadiest state (${r1(best.delay_volatility_score)} min delay volatility)`
        : `steadiest arrival times on weather days: the lowest delay volatility of any airline in any state (${r1(best.delay_volatility_score)} min in ${stateName(best.region)})`,
    };
  },
  Chart: ({ rows, ctx }) => <Q5Chart rows={rows} ctx={ctx} />,
  caption: () => "Delay volatility = standard deviation of arrival delay on weather days. Ranks compare airlines with similar flight volume in the same state.",
  takeaway: null,
  demoTakeaway: "Some airlines’ delays swing twice as widely as others’ when the weather turns.",
  traveler: "Pick the airline whose arrival times are most predictable where you’re flying.",
  industry: "Benchmarks each airline’s weather resilience against similar-sized competitors.",
  techniques: ["window functions (NTILE, DENSE_RANK)", "CTEs", "STDDEV_SAMP"],
};

const CAUSES = [
  { key: "avg_carrier_delay_min", label: "Carrier", color: "var(--s1)" },
  { key: "avg_weather_delay_min", label: "Weather", color: "var(--s2)" },
  { key: "avg_nas_delay_min", label: "Air traffic system", color: "var(--s3)" },
  { key: "avg_late_aircraft_delay_min", label: "Late aircraft", color: "var(--s4)" },
  { key: "avg_security_delay_min", label: "Security", color: "var(--s5)" },
];

const q5Modified: Variant = {
  id: "q5-modified",
  slot: "q5",
  version: "Modified Queries version",
  owner: "Ray",
  title: "What causes each airline’s delays, and which airline loses the most time?",
  dataset: "q5m_airline_delay_causes",
  filters: { airline: "carrier_code" },
  legend: CAUSES.map((c) => ({ label: c.label, color: c.color })),
  headline: (rows, ctx, scope) => {
    const top = maxBy(rows, "avg_total_breakdown_delay_min");
    if (!top) return null;
    const label = `average cause-coded delay per flight for ${ctx.airlineName(s(top.carrier_code))}`;
    return { value: `${r1(top.avg_total_breakdown_delay_min)} min`, label: scope.airline ? label : `${label}, the most of any airline` };
  },
  Chart: ({ rows, ctx }) => (
    <StackedHBar
      label="Average delay minutes per flight by cause, by airline"
      mode="absolute"
      colors={Object.fromEntries(CAUSES.map((c) => [c.key, c.color]))}
      labelWidth={50}
      rows={[...rows]
        .sort((a, b) => num(b.avg_total_breakdown_delay_min) - num(a.avg_total_breakdown_delay_min))
        .map((r) => ({
          label: s(r.carrier_code),
          segments: CAUSES.map((c) => ({ key: c.key, value: num(r[c.key]) })),
          valueLabel: `${r1(r.avg_total_breakdown_delay_min)} min`,
          tip: [ctx.airlineName(s(r.carrier_code)), ...CAUSES.map((c) => `${c.label}: ${r1(r[c.key])} min`), `${r1(r.cancellation_rate_pct)}% cancelled`],
        }))}
    />
  ),
  takeaway: "Weather caused only about 10% of delay minutes. The airlines’ own problems and late-arriving planes caused about 72%, and JetBlue, SkyWest and Frontier lost the most time, about 22 min per flight.",
  demoTakeaway: "Most delay minutes come from the airlines themselves and late-arriving aircraft, not weather.",
  traveler: "Shows which airlines lose the most time per flight, and why.",
  industry: "Separates delays airlines control from ones they don’t.",
  techniques: ["LEFT JOINs", "conditional aggregation"],
};

// ---------------- Q6 ----------------
// routeOptions (src/lib/route-options.ts) lists a pair's options best first.

function featuredPair(rows: Row[]): [string, string] | null {
  if (routeOptions(rows, "BOS", "MIA").length) return ["BOS", "MIA"];
  const r = rows[0];
  return r ? [s(r.origin_iata), s(r.dest_iata)] : null;
}

const q6AllPairs: Variant = {
  id: "q6-allpairs",
  slot: "q6",
  version: "all-pairs version",
  owner: "Team",
  title: "What’s the best way to fly between two cities, based on January’s record?",
  dataset: "q6_routes_all_pairs",
  filters: { airline: "carrier_code", airport: ["origin_iata", "dest_iata"] },
  headline: (rows, ctx, scope) => {
    const pair = featuredPair(rows);
    if (!pair) return null;
    const options = routeOptions(rows, ...pair);
    const best = options[0];
    return {
      value: `${pair[0]} → ${pair[1]}`,
      // With an airline selected, only that airline's options are left, so don't call it #1 overall.
      label: scope.airline
        ? `best ${ctx.airlineName(scope.airline)} option: ${s(best.route_type).toLowerCase()}, score ${num(best.recommendation_score)} on delays plus cancellations (lower is better)`
        : `best option: ${ctx.airlineName(s(best.carrier_code))} ${s(best.route_type).toLowerCase()}, ${firstPlaceLabel(options)}`,
    };
  },
  Chart: ({ rows, ctx }) => {
    const pair = featuredPair(rows);
    if (!pair) return null;
    return (
      <RouteList
        data={routeOptions(rows, ...pair)
          .slice(0, 5)
          .map((r) => ({
            routing: s(r.routing).replace(/->/g, "→"),
            carrier: s(r.carrier_code),
            onTime: num(r.trip_on_time_pct),
            score: num(r.recommendation_score),
            tip: [`${ctx.airlineName(s(r.carrier_code))} · ${s(r.route_type)}`, `${r1(r.total_avg_dep_delay_min)} min avg delay`, `${r1(r.trip_cancel_pct)}% cancelled`],
          }))}
      />
    );
  },
  link: { text: "Try any city pair in Check my flight  ↓", href: "#check" },
  takeaway: "For 963 of the 4,560 city pairs with a nonstop, a one-stop routing beat every nonstop on delays and cancellations. For the rest, a nonstop ranked first or tied for first.",
  demoTakeaway: "Nonstops usually win, but a one-stop through ATL beats some nonstops on cancellations.",
  traveler: "Compare nonstop and one-stop options before you book.",
  industry: "Shows which connections customers would avoid if they could see the record.",
  techniques: ["CTEs", "UNION ALL", "self-join for connections", "window functions (RANK, MIN OVER)"],
};

export const VARIANTS: Variant[] = [q1Tab1, q1Modified, q2Tab1, q2Modified, q3Tab1, q3Modified, q4Bands, q4Modified, q5Tab1, q5Modified, q6AllPairs];

export const SLOTS: SlotId[] = ["q1", "q2", "q3", "q4", "q5", "q6"];

export function activeVariant(slot: SlotId): Variant {
  const v = VARIANTS.find((x) => x.id === ACTIVE[slot] && x.slot === slot);
  if (!v) throw new Error(`No variant "${ACTIVE[slot]}" for ${slot}`);
  return v;
}
