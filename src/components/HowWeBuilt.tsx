"use client";
import { SCHEMA_CONFIRMED } from "@/lib/contract";
import { activeVariant, SLOTS } from "@/queries/registry";
import { Badge, Chip, SectionHeading } from "./ui";

const STEPS: { n: string; title: string; items: [string, string][] }[] = [
  {
    n: "1",
    title: "Collect",
    items: [
      ["BTS On-Time Reporting", "January 2026: 544,410 flights with times, tail numbers, cancellations and delay causes."],
      ["NOAA hourly weather", "Local Climatological Data for the station at each of the 10 hubs: wind, visibility, present weather."],
      ["Runways", "Designator, length and surface for every runway at the 10 hubs."],
    ],
  },
  {
    n: "2",
    title: "Clean & load",
    items: [
      ["Every flight kept", "All 544,410 flights between 342 airports. Weather and runway data cover the 10 hubs."],
      ["Weather made comparable", "Wind converted from mph to knots. Weather codes grouped into conditions such as Snow, Fog and Freezing rain."],
      ["Loaded into MySQL", "LOAD DATA into states, airports, runways, airlines, routes, weather and flight tables."],
    ],
  },
  {
    n: "3",
    title: "Query & publish",
    items: [
      ["Six questions in SQL", "CTEs, window functions (ROW_NUMBER, LAG, RANK, NTILE), conditional aggregation and runway trigonometry."],
      ["Export", "Each query’s result grid is saved as a CSV in data/."],
      ["This site", "Next.js reads the CSVs at build time and redeploys on every push."],
    ],
  },
];

// 9-table schema (cs3200_aviation / create_tables.sql). Coordinates match the Figma diagram.
const BOXES: { name: string; x: number; y: number; a: string; b: string; hi?: boolean }[] = [
  { name: "states", x: 0, y: 0, a: "state_code PK", b: "region · faa_region" },
  { name: "airports", x: 300, y: 0, a: "airport_id PK · iata_code", b: "state_code FK · lat/long" },
  { name: "runways", x: 600, y: 0, a: "runway_id PK · designator", b: "airport_id FK · length_ft" },
  { name: "airlines", x: 900, y: 0, a: "carrier_code PK · carrier_name", b: "hub_airport_id FK (optional)" },
  { name: "weather_stations", x: 150, y: 150, a: "station_id PK", b: "airport_id FK" },
  { name: "flight_routes", x: 450, y: 150, a: "route_id PK", b: "origin / dest airport FK" },
  { name: "weather_metrics", x: 150, y: 300, a: "weather_id PK · station_id FK", b: "wind · visibility · condition" },
  { name: "flights", x: 450, y: 300, a: "flight_id PK · route_id FK", b: "carrier_code FK · tail_number", hi: true },
  { name: "flight_delays_breakdown", x: 750, y: 300, a: "flight_id PK/FK", b: "5 delay-cause columns (min)" },
];
const EDGES = [
  "M250,37 H300", "M550,37 H600",
  "M370,74 V112 H275 V150", "M480,74 V112 H575 V150",
  "M275,224 V300", "M575,224 V300", "M700,337 H750",
  "M1025,74 V262 H640 V300",
];

// What each person did, in words (the panels no longer carry Q-numbers).
const TEAM: [string, string][] = [
  ["Andrew Fang", "Airline resilience query: which airlines keep arrival delays steadiest on weather days"],
  ["Ashley Lopez", "Plane rotation query: how a weather-delayed first flight affects the plane’s later flights"],
  ["Ben Cohen", "Adverse-weather airports query, and the best-route query behind “Check my flight”"],
  ["Cevdet Batuhan Isik", "Plane rotation query (the comparison with normal mornings), and designed and built this dashboard"],
  ["Conner Gelinas", "Knock-on delays query: how late planes spread delays from state to state"],
  ["Daniel Wong", "Dashboard: connected the query results, wrote the takeaways, and expanded site from 10 hubs to 342 airports"],
  ["Ray Zheng", "Shared database and crosswind query, and connected the team’s queries to the database"],
];

export function HowWeBuilt() {
  return (
    <section className="flex flex-col gap-6">
      <SectionHeading id="how" eyebrow="How we built it" title="From two federal datasets to one database">
        We downloaded a month of flight and weather records, cleaned them, loaded them into a 9-table MySQL database and answered six questions with SQL.
        Each panel’s results are exported as CSV and shown here.
      </SectionHeading>
      <div className="grid gap-6 lg:grid-cols-3">
        {STEPS.map((s) => (
          <div key={s.n} className="card flex flex-col gap-3.5 p-[22px]">
            <div className="flex items-center gap-2.5">
              <span className="flex size-7 items-center justify-center rounded-full bg-s1 t-code text-inverse">{s.n}</span>
              <h3 className="t-h3 text-ink">{s.title}</h3>
            </div>
            {s.items.map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5">
                <span className="t-strong text-ink">{k}</span>
                <span className="t-small text-ink-2">{v}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="card flex flex-col gap-4 p-6 max-sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-w-[240px] flex-1 flex-col gap-1">
            <h3 className="t-h3 text-ink">The database: 9 tables in cs3200_aviation</h3>
            <p className="t-small text-ink-2">Lines are foreign keys, drawn from the “one” side to the “many” side. Drawn from create_tables.sql.</p>
          </div>
          <Badge state={SCHEMA_CONFIRMED ? "connected" : "missing"}>{SCHEMA_CONFIRMED ? "Schema confirmed" : "Schema not confirmed yet"}</Badge>
        </div>
        <div className="overflow-x-auto max-md:hidden">
          <svg viewBox="0 0 1150 376" className="min-w-[900px] w-full" role="img" aria-label="Diagram of the 9 database tables and their foreign keys">
            {EDGES.map((d) => (
              <path key={d} d={d} fill="none" stroke="var(--axis)" strokeWidth={1.5} />
            ))}
            {BOXES.map((b) => (
              <g key={b.name}>
                <rect x={b.x + 0.5} y={b.y + 0.5} width={249} height={73} rx={10} fill={b.hi ? "var(--wash)" : "var(--card)"} stroke={b.hi ? "var(--s1)" : "var(--axis)"} />
                <text x={b.x + 14} y={b.y + 26} style={{ fontSize: 13, fontWeight: 500, fill: "var(--ink)" }}>
                  {b.name}
                </text>
                <text x={b.x + 14} y={b.y + 45} style={{ fontSize: 12, fill: "var(--ink-2)" }}>
                  {b.a}
                </text>
                <text x={b.x + 14} y={b.y + 62} style={{ fontSize: 12, fill: "var(--muted)" }}>
                  {b.b}
                </text>
              </g>
            ))}
          </svg>
        </div>
        <ul className="grid gap-2 md:hidden">
          {BOXES.map((b) => (
            <li key={b.name} className={`rounded-[10px] border px-3.5 py-2.5 ${b.hi ? "border-s1 bg-wash" : "border-axis"}`}>
              <div className="t-code text-ink">{b.name}</div>
              <div className="t-mono text-ink-2">{b.a}</div>
              <div className="t-mono text-muted">{b.b}</div>
            </li>
          ))}
        </ul>
      </div>
      <div className="card flex flex-col gap-3 p-[22px]">
        <h3 className="t-h3 text-ink">SQL behind each panel</h3>
        <div className="grid gap-x-6 gap-y-3 md:grid-cols-2">
          {SLOTS.map((slot) => {
            const v = activeVariant(slot);
            return (
              <div key={slot} className="flex flex-wrap items-center gap-1.5">
                <Chip inverse>{slot.toUpperCase()}</Chip>
                {v.techniques.map((t) => (
                  <Chip key={t}>{t}</Chip>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card flex flex-col gap-3 p-[22px]">
          <h3 className="t-h3 text-ink">What this can’t tell you</h3>
          <ul className="flex flex-col gap-2">
            {[
              "One winter month only: January 2026.",
              "Weather and runway data only for the 10 hubs, so the weather and crosswind panels cover those airports.",
              "Times are local airport time, not UTC.",
              "Delay causes are what airlines reported to BTS.",
            ].map((l) => (
              <li key={l} className="flex gap-2.5 t-body text-ink-2">
                <span className="text-muted">–</span>
                {l}
              </li>
            ))}
          </ul>
        </div>
        <div className="card flex flex-col gap-3 p-[22px]">
          <h3 className="t-h3 text-ink">The team</h3>
          <ul className="flex flex-col gap-2">
            {TEAM.map(([n, r]) => (
              <li key={n} className="flex gap-3 max-sm:flex-col max-sm:gap-0">
                <span className="w-[170px] shrink-0 t-strong text-ink">{n}</span>
                <span className="t-small leading-[22px] text-ink-2">{r}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
