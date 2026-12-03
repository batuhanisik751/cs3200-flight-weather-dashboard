"use client";
import { useMemo, useState } from "react";
import type { DatasetResult, Row } from "@/lib/contract";
import { DATASETS, HUBS } from "@/lib/contract";
import { applyFilters, num, type Filters } from "@/lib/filters";
import { fmtDay } from "@/lib/format";
import { StackedColumns } from "./charts";
import { EmptyState, ErrorState, SqlToggle, badgeFor } from "./Panel";
import { Badge, Legend } from "./ui";

const CAUSES = [
  { key: "cancelled_weather", label: "Weather", color: "var(--s1)" },
  { key: "cancelled_carrier", label: "Carrier", color: "var(--s2)" },
  { key: "cancelled_nas", label: "Air traffic system (NAS)", color: "var(--s3)" },
  { key: "cancelled_security", label: "Security", color: "var(--s4)" },
];
const COLORS = Object.fromEntries(CAUSES.map((c) => [c.key, c.color]));
const FILTER_COLS = { date: "flight_date", airline: "carrier_code", airport: ["origin_iata"] };

function daysBetween(from: string, to: string) {
  const out: string[] = [];
  for (let d = 1; d <= 31; d++) {
    const iso = `2026-01-${String(d).padStart(2, "0")}`;
    if (iso >= from && iso <= to) out.push(iso);
  }
  return out;
}

function byDay(rows: Row[], days: string[]) {
  const acc = new Map(days.map((d) => [d, Object.fromEntries(CAUSES.map((c) => [c.key, 0])) as Record<string, number>]));
  for (const r of rows) {
    const e = acc.get(String(r.flight_date));
    if (!e) continue;
    for (const c of CAUSES) e[c.key] += num(r[c.key]);
  }
  return days.map((d) => {
    const e = acc.get(d)!;
    const total = CAUSES.reduce((a, c) => a + e[c.key], 0);
    return {
      label: fmtDay(d),
      segments: CAUSES.map((c) => ({ key: c.key, value: e[c.key] })),
      tip: [fmtDay(d), `${total.toLocaleString()} cancellations`, ...CAUSES.filter((c) => e[c.key] > 0).map((c) => `${c.label}: ${e[c.key].toLocaleString()}`)],
      weather: e.cancelled_weather,
    };
  });
}

export function Timeline({ result, demo, filters, sqlText, takeaway }: { result: DatasetResult; demo: boolean; filters: Filters; sqlText?: string; takeaway: string | null }) {
  const spec = DATASETS.timeline_cancellations;
  const [mode, setMode] = useState<"all" | "airport">("all");
  const days = daysBetween(filters.from, filters.to);
  const rows = useMemo(() => (result.status === "connected" ? applyFilters(result.rows, FILTER_COLS, filters) : []), [result, filters]);
  const data = useMemo(() => byDay(rows, days), [rows, days]);
  // Annotate the worst weather stretch when it stands out.
  const peak = data.reduce((b, d, i) => (d.weather > (data[b]?.weather ?? -1) ? i : b), 0);
  const windowStart = Math.max(0, peak - 1);
  const windowEnd = Math.min(data.length - 1, peak + 1);
  const stormTotal = data.slice(windowStart, windowEnd + 1).reduce((a, d) => a + d.weather, 0);
  const totalWeather = data.reduce((a, d) => a + d.weather, 0);
  const annotate = data.length > 7 && data[peak]?.weather > 0 && stormTotal > totalWeather * 0.3;
  const airports = filters.airport ? [filters.airport] : HUBS.map((h) => h.iata);
  return (
    <section className="card flex flex-col gap-4 p-6 max-sm:p-4" aria-labelledby="timeline-title">
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-[240px] flex-1 flex-col gap-1">
          <h3 id="timeline-title" className="t-h3 text-ink">
            January cancellations, day by day
          </h3>
          <p className="t-small text-ink-2">All flights, stacked by the reason the airline gave for cancelling.</p>
        </div>
        <div className="flex rounded-lg bg-sunken p-[3px]" role="group" aria-label="Timeline view">
          {(["all", "airport"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={`rounded-md px-3 py-1.5 t-small ${mode === m ? "border border-border bg-card text-ink" : "text-ink-2"}`}
            >
              {m === "all" ? "All airports" : filters.airport ? "By airport" : "By hub"}
            </button>
          ))}
        </div>
        <Badge state={badgeFor(result, demo)} />
      </div>
      {result.status === "missing" ? (
        <EmptyState file={spec.file} sql={spec.sql} />
      ) : result.status === "error" ? (
        <ErrorState message={result.message} />
      ) : (
        <>
          <Legend items={CAUSES.map((c) => ({ label: c.label, color: c.color }))} />
          {mode === "all" ? (
            <StackedColumns
              label="Cancellations per day by cause"
              data={data}
              colors={COLORS}
              showEvery={data.length > 20 ? 5 : data.length > 10 ? 2 : 1}
              annotation={
                annotate
                  ? {
                      index: peak,
                      text: [`${fmtDay(days[windowStart])}–${fmtDay(days[windowEnd]).split(" ")[1]} storm:`, `${stormTotal.toLocaleString()} weather cancellations`],
                    }
                  : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-3 lg:grid-cols-5">
              {airports.map((ap) => {
                const d = byDay(
                  rows.filter((r) => r.origin_iata === ap),
                  days,
                );
                return (
                  <div key={ap} className="flex flex-col gap-1">
                    <span className="t-code text-ink">{ap}</span>
                    <StackedColumns label={`Cancellations per day at ${ap}`} data={d} colors={COLORS} height={110} compact showEvery={d.length > 20 ? 15 : 5} />
                  </div>
                );
              })}
            </div>
          )}
          {takeaway ? (
            <p className="flex gap-2 t-strong text-ink">
              <span className="text-s1" aria-hidden>
                →
              </span>
              <span>{takeaway}</span>
            </p>
          ) : null}
        </>
      )}
      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <SqlToggle sqlPath={spec.sql} sqlText={sqlText} file={spec.file} />
        <span className="t-mono text-ink-2">Filters: date · airline · airport (departure airport)</span>
      </div>
    </section>
  );
}
