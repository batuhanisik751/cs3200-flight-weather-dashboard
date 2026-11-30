"use client";
import { useEffect, useMemo, useState } from "react";
import { demoData } from "@/demo/demo-data";
import { AIRLINE_NAMES, DATASETS, DATASET_KEYS, HUBS, SCHEMA_CONFIRMED, type DatasetKey, type DatasetResult } from "@/lib/contract";
import { applyFilters, DEFAULT_FILTERS, num, sum, type Filters } from "@/lib/filters";
import { fmtDay, fmtInt, fmtPct } from "@/lib/format";
import { activeVariant, SLOTS, type Ctx } from "@/queries/registry";
import { CheckMyFlight } from "./CheckMyFlight";
import { HowWeBuilt } from "./HowWeBuilt";
import { badgeFor, Panel } from "./Panel";
import { Timeline } from "./Timeline";
import { Badge, Chip, SectionHeading, Select, StatTile } from "./ui";

const DATE_PRESETS: { label: string; from: string; to: string }[] = [
  { label: "Jan 1 – Jan 31, 2026", from: "2026-01-01", to: "2026-01-31" },
  { label: "Jan 1 – Jan 15", from: "2026-01-01", to: "2026-01-15" },
  { label: "Jan 16 – Jan 31", from: "2026-01-16", to: "2026-01-31" },
  { label: "Week 1 · Jan 1 – 7", from: "2026-01-01", to: "2026-01-07" },
  { label: "Week 2 · Jan 8 – 14", from: "2026-01-08", to: "2026-01-14" },
  { label: "Week 3 · Jan 15 – 21", from: "2026-01-15", to: "2026-01-21" },
  { label: "Week 4 · Jan 22 – 28", from: "2026-01-22", to: "2026-01-28" },
  { label: "Jan 29 – 31", from: "2026-01-29", to: "2026-01-31" },
];

const HEADLINE_COLS = { date: "flight_date", airline: "carrier_code", airport: ["origin_iata", "dest_iata"] };
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

function Logo() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
      <rect x="1" y="1" width="20" height="20" rx="6" fill="var(--s1)" />
      <path d="M5 13.5h4l2.2-5 2.4 8 1.6-3H17" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Dashboard({ datasets, sql }: { datasets: Record<DatasetKey, DatasetResult>; sql: Record<string, string> }) {
  const [demo, setDemo] = useState(process.env.NEXT_PUBLIC_DEMO === "1");
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    // Demo mode is a viewer setting read from the URL after load, so the page itself stays static.
    if (new URLSearchParams(window.location.search).get("demo") === "1") setDemo(true); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  const data = useMemo<Record<DatasetKey, DatasetResult>>(() => {
    if (!demo) return datasets;
    const d = demoData();
    return Object.fromEntries(DATASET_KEYS.map((k) => [k, { status: "connected", rows: d[k] }])) as Record<DatasetKey, DatasetResult>;
  }, [demo, datasets]);

  const ctx = useMemo<Ctx>(() => {
    const lk = data.lookup_airlines;
    const names: Record<string, string> = { ...AIRLINE_NAMES };
    if (lk.status === "connected") for (const r of lk.rows) names[String(r.carrier_code)] = String(r.carrier_name).replace(/\s+(Inc\.|Co\.|Corp\.)$/, "");
    return { airlineName: (c: string) => names[c] ?? c };
  }, [data]);

  const airports = useMemo(() => {
    const lk = data.lookup_airports;
    if (!demo && lk.status === "connected") return lk.rows.map((r) => ({ iata: String(r.iata_code), city: titleCase(String(r.city ?? r.iata_code)) }));
    return HUBS;
  }, [data, demo]);

  const airlineOptions = useMemo(() => {
    const lk = data.lookup_airlines;
    const codes = lk.status === "connected" ? lk.rows.map((r) => String(r.carrier_code)) : Object.keys(AIRLINE_NAMES);
    return [...new Set(codes)].sort((a, b) => ctx.airlineName(a).localeCompare(ctx.airlineName(b)));
  }, [data, ctx]);

  // Connection status uses the real CSVs only (never demo data).
  const statusItems: boolean[] = [
    datasets.headline_daily.status === "connected",
    ...SLOTS.map((s) => datasets[activeVariant(s).dataset].status === "connected"),
    datasets.timeline_cancellations.status === "connected",
    datasets.lookup_airports.status === "connected" && datasets.lookup_airlines.status === "connected",
    SCHEMA_CONFIRMED,
  ];
  const connected = statusItems.filter(Boolean).length;
  const statusLabel = `${connected} of ${statusItems.length} data sources connected`;
  const allConnected = connected === statusItems.length;

  const headline = data.headline_daily;
  const hRows = headline.status === "connected" ? applyFilters(headline.rows, HEADLINE_COLS, filters) : [];
  const tiles = (() => {
    if (headline.status !== "connected" || hRows.length === 0) {
      const sub = headline.status === "connected" ? "no flights match the filters" : headline.status === "missing" ? "waiting for data/headline_daily.csv" : "headline_daily.csv has an error";
      return ["Flights", "Cancelled", "Avg. minutes late", "Delay from weather", "Worst weather day"].map((l) => ({ label: l, value: "—", sub }));
    }
    const flights = sum(hRows, "flights");
    const cancelled = sum(hRows, "cancelled");
    const departed = sum(hRows, "departed");
    const byDay = new Map<string, number>();
    for (const r of hRows) byDay.set(String(r.flight_date), (byDay.get(String(r.flight_date)) ?? 0) + num(r.weather_cancelled));
    const worst = [...byDay.entries()].sort((a, b) => b[1] - a[1])[0];
    const causes = sum(hRows, "all_causes_delay_min");
    return [
      { label: "Flights", value: fmtInt(flights), sub: filters.airport || filters.airline ? "matching the filters" : "hub-to-hub, in the date range" },
      { label: "Cancelled", value: flights ? fmtPct((100 * cancelled) / flights) : "—", sub: `${fmtInt(cancelled)} flights` },
      { label: "Avg. minutes late", value: departed ? `${Math.round(sum(hRows, "total_dep_delay_min") / departed)} min` : "—", sub: "per departed flight; early counts as 0" },
      { label: "Delay from weather", value: causes ? fmtPct((100 * sum(hRows, "weather_delay_min")) / causes, 0) : "—", sub: "of delay minutes with a BTS cause" },
      worst && worst[1] > 0
        ? { label: "Worst weather day", value: fmtDay(worst[0]), sub: `${fmtInt(worst[1])} weather cancellations` }
        : { label: "Worst weather day", value: "—", sub: "no weather cancellations" },
    ];
  })();

  const datePreset = DATE_PRESETS.findIndex((p) => p.from === filters.from && p.to === filters.to);
  const anyFilter = filters.airline || filters.airport || datePreset !== 0;

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top bar */}
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-[1232px] items-center gap-8 px-4 py-3.5">
          <a href="#top" className="flex items-center gap-2.5 t-strong text-ink">
            <Logo />
            Weather vs. the Schedule
          </a>
          <nav className="flex gap-6 t-body text-ink-2 max-lg:hidden">
            <a href="#overview" className="hover:text-ink">Overview</a>
            <a href="#questions" className="hover:text-ink">The six questions</a>
            <a href="#check" className="hover:text-ink">Check my flight</a>
            <a href="#how" className="hover:text-ink">How we built it</a>
          </nav>
          <span className="flex-1" />
          <span className="max-sm:hidden">
            <Badge state={allConnected ? "connected" : "missing"}>{statusLabel}</Badge>
          </span>
          <button type="button" className="lg:hidden" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
              <path d="M4 7h14M4 11h14M4 15h14" stroke="var(--ink)" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {menuOpen ? (
          <nav className="flex flex-col gap-3 border-t border-border px-4 py-3 t-body text-ink lg:hidden" onClick={() => setMenuOpen(false)}>
            <a href="#overview">Overview</a>
            <a href="#questions">The six questions</a>
            <a href="#check">Check my flight</a>
            <a href="#how">How we built it</a>
          </nav>
        ) : null}
      </header>

      {demo ? (
        <div className="bg-banner">
          <div className="mx-auto flex w-full max-w-[1232px] flex-wrap items-center gap-x-3 gap-y-0.5 px-4 py-2.5 text-banner-ink">
            <span className="t-caps">Sample data</span>
            <span className="t-small">Every number on this page is a placeholder for design review. Real results appear as each query’s CSV is added to data/.</span>
            <a href="./" className="t-small underline">
              Exit sample data
            </a>
          </div>
        </div>
      ) : null}

      <main id="top" className="mx-auto flex w-full max-w-[1232px] flex-col px-4">
        {/* Hero */}
        <section className="flex flex-col gap-3.5 pb-7 pt-14 max-sm:pt-8">
          <span className="t-caps text-s1">CS 3200 · Databases · Fall 2026 · Team project</span>
          <h1 className="t-h1 text-ink">Weather vs. the schedule</h1>
          <p className="max-w-[780px] t-lead text-ink-2 max-sm:t-body">
            How January 2026 weather disrupted flights between ten U.S. hub airports. Built from BTS on-time flight records and NOAA hourly weather observations,
            joined in one MySQL database.
          </p>
          <div className="flex flex-wrap gap-2 pt-1.5">
            {HUBS.map((h) => h.iata)
              .sort((a, b) => ["BOS", "JFK", "ORD", "ATL", "DFW", "DEN", "MIA", "LAX", "SFO", "SEA"].indexOf(a) - ["BOS", "JFK", "ORD", "ATL", "DFW", "DEN", "MIA", "LAX", "SFO", "SEA"].indexOf(b))
              .map((h) => (
                <Chip key={h}>{h}</Chip>
              ))}
          </div>
          {!demo && connected < statusItems.length ? (
            <p className="t-small text-ink-2">
              {connected === 0 ? "No query results are connected yet." : `${statusLabel}.`}{" "}
              <a href="?demo=1" className="text-s1 underline">
                Preview the page with sample data
              </a>
            </p>
          ) : null}
        </section>

        {/* Filter bar */}
        <div id="overview" className="z-20 -mx-4 scroll-mt-0 bg-page px-4 pb-4 pt-3 md:sticky md:top-0">
          <div className="card flex flex-wrap items-end gap-4 px-5 py-4 max-sm:gap-3 max-sm:p-3">
            <Select
              label="Date range"
              value={String(Math.max(0, datePreset))}
              onChange={(e) => {
                const p = DATE_PRESETS[Number(e.target.value)];
                setFilters((f) => ({ ...f, from: p.from, to: p.to }));
              }}
              className="w-[260px] max-sm:w-full"
            >
              {DATE_PRESETS.map((p, i) => (
                <option key={p.label} value={i}>
                  {p.label}
                </option>
              ))}
            </Select>
            <Select label="Airline" value={filters.airline} onChange={(e) => setFilters((f) => ({ ...f, airline: e.target.value }))} className="w-[220px] max-sm:w-[calc(50%-6px)]">
              <option value="">All airlines</option>
              {airlineOptions.map((c) => (
                <option key={c} value={c}>
                  {ctx.airlineName(c)}
                </option>
              ))}
            </Select>
            <Select label="Airport" value={filters.airport} onChange={(e) => setFilters((f) => ({ ...f, airport: e.target.value }))} className="w-[220px] max-sm:w-[calc(50%-6px)]">
              <option value="">All 10 hubs</option>
              {airports.map((a) => (
                <option key={a.iata} value={a.iata}>
                  {a.city} ({a.iata})
                </option>
              ))}
            </Select>
            <button type="button" disabled={!anyFilter} onClick={() => setFilters(DEFAULT_FILTERS)} className="px-1 py-2.5 t-strong text-s1 disabled:text-muted">
              Reset filters
            </button>
            <span className="flex-1 max-lg:hidden" />
            <p className="w-[250px] pb-2.5 t-small text-muted max-lg:hidden">Filters apply to views that have date, airline or airport data.</p>
          </div>
        </div>

        {/* Headline numbers */}
        <section className="flex flex-col gap-3.5 pb-7 pt-3" aria-labelledby="glance-title">
          <div className="flex items-center gap-3">
            <h2 id="glance-title" className="t-h3 text-ink">
              January at a glance
            </h2>
            <Badge state={badgeFor(headline, demo)} />
          </div>
          <div className="grid grid-cols-5 gap-5 max-lg:grid-cols-3 max-md:grid-cols-2 max-sm:gap-2.5">
            {tiles.map((t, i) => (
              <div key={t.label} className={i === 4 ? "max-md:col-span-2 max-lg:col-span-1" : ""}>
                <StatTile label={t.label} value={t.value} sub={t.sub} />
              </div>
            ))}
          </div>
        </section>

        <div className="pb-14">
          <Timeline
            result={data.timeline_cancellations}
            demo={demo}
            filters={filters}
            sqlText={sql[DATASETS.timeline_cancellations.sql]}
            takeaway={demo ? "Three days of winter storm cancelled more flights for weather than the rest of January combined." : null}
          />
        </div>

        {/* The six questions */}
        <section className="flex flex-col gap-6 pb-14">
          <SectionHeading id="questions" eyebrow="The six questions" title="One panel per team query">
            Every panel has the same layout: the question, the key number, the chart, what it means, and who would use it. Open “Show the SQL” to see the query behind it.
          </SectionHeading>
          <div className="grid gap-6 lg:grid-cols-2">
            {SLOTS.map((slot) => {
              const v = activeVariant(slot);
              return <Panel key={slot} variant={v} result={data[v.dataset]} demo={demo} sqlText={sql[DATASETS[v.dataset].sql]} filters={filters} ctx={ctx} />;
            })}
          </div>
        </section>

        <div className="pb-14">
          <CheckMyFlight result={data[activeVariant("q6").dataset]} demo={demo} airports={airports} ctx={ctx} />
        </div>

        <div className="pb-16">
          <HowWeBuilt />
        </div>
      </main>

      <footer className="mt-auto border-t border-border bg-card">
        <div className="mx-auto flex w-full max-w-[1232px] flex-wrap items-center gap-4 px-4 py-7">
          <div className="flex min-w-[260px] flex-1 flex-col gap-1">
            <span className="t-strong text-ink">Weather vs. the Schedule · CS 3200, Northeastern University, Fall 2026</span>
            <span className="t-small text-ink-2">Data: BTS TranStats On-Time Reporting · NOAA NCEI Local Climatological Data · FAA runway records</span>
          </div>
          <Badge state={allConnected ? "connected" : "missing"}>Data connection status: {statusLabel.replace(" data sources", "")}</Badge>
        </div>
      </footer>
    </div>
  );
}
