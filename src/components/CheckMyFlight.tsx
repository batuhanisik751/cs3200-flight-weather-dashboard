"use client";
import { useMemo, useState } from "react";
import type { DatasetResult } from "@/lib/contract";
import { DATASETS } from "@/lib/contract";
import { num } from "@/lib/filters";
import { fmtDuration } from "@/lib/format";
import { firstPlace, routeOptions, tiedOnScore } from "@/lib/route-options";
import type { Ctx } from "@/queries/registry";
import { EmptyState, ErrorState, badgeFor } from "./Panel";
import { Badge, Select } from "./ui";

export function CheckMyFlight({
  result,
  demo,
  airports,
  ctx,
}: {
  result: DatasetResult;
  demo: boolean;
  airports: { iata: string; city: string }[];
  ctx: Ctx;
}) {
  const spec = DATASETS.q6_routes_all_pairs;
  const [from, setFrom] = useState("BOS");
  const [to, setTo] = useState("MIA");
  const [airline, setAirline] = useState("");
  const [query, setQuery] = useState({ from: "BOS", to: "MIA", airline: "" });
  const rows = useMemo(() => (result.status === "connected" ? result.rows : []), [result]);
  const airlines = useMemo(() => [...new Set(rows.map((r) => String(r.carrier_code)))].sort((a, b) => ctx.airlineName(a).localeCompare(ctx.airlineName(b))), [rows, ctx]);
  const options = routeOptions(rows, query.from, query.to, query.airline);
  const best = options[0];
  const place = firstPlace(options);
  const rankNote =
    place === "clear"
      ? `ranked #1 of ${options.length}`
      : place === "on-time"
        ? `tied #1 of ${options.length} on score · best on-time rate`
        : `tied #1 of ${options.length} (${tiedOnScore(options)} options)`;
  const label = (iata: string) => {
    const a = airports.find((x) => x.iata === iata);
    return a ? `${a.city} (${iata})` : iata;
  };
  return (
    <section id="check" className="flex scroll-mt-28 flex-col gap-5 rounded-[18px] bg-wash p-8 max-sm:p-4" aria-labelledby="check-title">
      <div className="flex flex-col gap-2">
        <span className="t-caps text-s1">Check my flight · powered by Q6</span>
        <h2 id="check-title" className="t-h2 text-ink">
          Which way should I fly?
        </h2>
        <p className="max-w-[720px] t-body text-ink-2">
          Pick two of the ten hub cities. We rank every nonstop and one-stop option by its January 2026 record on delays and cancellations.
        </p>
      </div>
      <form
        className="flex flex-wrap items-end gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery({ from, to, airline });
        }}
      >
        <Select label="From" value={from} onChange={(e) => setFrom(e.target.value)} className="w-[250px] max-sm:w-full">
          {airports.map((a) => (
            <option key={a.iata} value={a.iata}>
              {label(a.iata)}
            </option>
          ))}
        </Select>
        <button
          type="button"
          aria-label="Swap origin and destination"
          onClick={() => {
            setFrom(to);
            setTo(from);
          }}
          className="h-[42px] rounded-lg border border-axis bg-card px-2.5 t-strong text-ink-2 max-sm:hidden"
        >
          ⇄
        </button>
        <Select label="To" value={to} onChange={(e) => setTo(e.target.value)} className="w-[250px] max-sm:w-full">
          {airports.map((a) => (
            <option key={a.iata} value={a.iata}>
              {label(a.iata)}
            </option>
          ))}
        </Select>
        <Select label="Airline (optional)" value={airline} onChange={(e) => setAirline(e.target.value)} className="w-[220px] max-sm:w-full">
          <option value="">Any airline</option>
          {airlines.map((c) => (
            <option key={c} value={c}>
              {ctx.airlineName(c)}
            </option>
          ))}
        </Select>
        <button type="submit" className="h-[42px] rounded-lg bg-s1 px-[18px] t-strong text-inverse hover:opacity-90 max-sm:w-full">
          Check options
        </button>
      </form>
      {result.status === "missing" ? (
        <div className="rounded-[14px] bg-card">
          <EmptyState file={spec.file} sql={spec.sql} />
        </div>
      ) : result.status === "error" ? (
        <div className="rounded-[14px] bg-card">
          <ErrorState message={result.message} />
        </div>
      ) : query.from === query.to ? (
        <p className="card p-5 t-body text-ink-2">Pick two different cities.</p>
      ) : !best ? (
        <p className="card p-5 t-body text-ink-2">
          No {query.airline ? `${ctx.airlineName(query.airline)} ` : ""}option between {query.from} and {query.to} had at least 20 scheduled flights in January.
        </p>
      ) : (
        <div className="flex gap-5 max-lg:flex-col">
          <div className="card flex w-[380px] shrink-0 flex-col gap-2.5 p-[22px] max-lg:w-full">
            <span className="t-caps text-s1">
              Best bet · {rankNote}
            </span>
            <span className="t-h2 text-ink">
              {ctx.airlineName(String(best.carrier_code))} {String(best.route_type).toLowerCase()}
            </span>
            <span className="t-code text-ink-2">{String(best.routing).replace(/->/g, "→")}</span>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-3.5">
              {[
                ["On time", `${Math.round(num(best.trip_on_time_pct))}%`],
                ["Avg. delay", `${Math.round(num(best.total_avg_dep_delay_min))} min`],
                ["Cancelled", `${num(best.trip_cancel_pct).toFixed(1)}%`],
                ["Flying time", fmtDuration(num(best.flying_time_min))],
              ].map(([k, v]) => (
                <div key={k} className="flex flex-col gap-0.5">
                  <dt className="t-caps text-ink-2">{k}</dt>
                  <dd className="t-tile text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="card min-w-0 flex-1 overflow-x-auto px-[22px] py-2.5">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <thead>
                <tr className="t-caps text-muted">
                  {["#", "Routing", "Airline", "On time", "Avg. delay", "Cancelled", "Score"].map((h) => (
                    <th key={h} className={`py-2.5 font-medium ${h === "Score" ? "text-right" : ""} ${h === "#" ? "w-9" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {options.map((r, i) => (
                  <tr key={`${r.routing}-${r.carrier_code}`} className="border-t border-border">
                    <td className={`py-3 t-code ${i === 0 ? "text-s1" : "text-ink"}`}>{i + 1}</td>
                    <td className="py-3 t-code text-ink">{String(r.routing).replace(/->/g, "→")}</td>
                    <td className="py-3 t-code text-ink" title={ctx.airlineName(String(r.carrier_code))}>
                      {String(r.carrier_code)}
                    </td>
                    <td className="py-3 t-mono text-ink">{Math.round(num(r.trip_on_time_pct))}%</td>
                    <td className="py-3 t-mono text-ink">{Math.round(num(r.total_avg_dep_delay_min))} min</td>
                    <td className="py-3 t-mono text-ink">{num(r.trip_cancel_pct).toFixed(1)}%</td>
                    <td className="py-3 text-right t-mono text-ink">{num(r.recommendation_score)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Badge state={badgeFor(result, demo)} />
        <p className="min-w-0 flex-1 t-small text-ink-2">
          Historical January 2026 data for flights between the 10 hubs, not a live prediction. Layover time isn’t counted. Score = delay rank + cancellation rank; lower is better. Ties go to the higher on-time rate.
        </p>
      </div>
    </section>
  );
}
