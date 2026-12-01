"use client";
import { useState } from "react";
import type { DatasetResult, Row } from "@/lib/contract";
import { DATASETS } from "@/lib/contract";
import { applyFilters, describeSupport, filterScope, unsupportedFilters, type Filters } from "@/lib/filters";
import type { Ctx, Variant } from "@/queries/registry";
import { Badge, Chip, Legend, type BadgeState } from "./ui";

export function badgeFor(result: DatasetResult, demo: boolean): BadgeState {
  if (demo) return "sample";
  return result.status === "connected" ? "connected" : result.status === "missing" ? "missing" : "error";
}

export function EmptyState({ file, sql }: { file: string; sql: string }) {
  return (
    <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-axis px-5 py-6 text-center">
      <span className="t-strong text-ink">Data not connected yet</span>
      <span className="t-mono break-all text-ink-2">Waiting for data/{file}</span>
      <span className="max-w-[360px] t-small text-muted">
        Run {sql} in MySQL Workbench, export the result grid as CSV, and add it to data/. Steps are in the README.
      </span>
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 rounded-[10px] border border-critical px-5 py-6 text-center">
      <span className="t-strong text-critical">Can’t draw this chart</span>
      <span className="t-mono break-all text-ink-2">{message}</span>
      <span className="max-w-[360px] t-small text-muted">Check the column names against the data contract in docs/data-contract.md.</span>
    </div>
  );
}

export function SqlToggle({ sqlPath, sqlText, file }: { sqlPath: string; sqlText?: string; file: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
        <button type="button" onClick={() => setOpen((o) => !o)} className="t-strong text-s1 hover:underline" aria-expanded={open}>
          {open ? "Hide the SQL  ▾" : "Show the SQL  ▸"}
        </button>
        <span className="t-mono break-all text-muted">
          {sqlPath} → data/{file}
        </span>
      </div>
      {open ? (
        <pre className="max-h-[420px] overflow-auto rounded-[10px] bg-sunken p-4 t-mono whitespace-pre text-ink">{sqlText ?? "SQL file not found."}</pre>
      ) : null}
    </div>
  );
}

export function Panel({
  variant: v,
  result,
  demo,
  sqlText,
  filters,
  ctx,
}: {
  variant: Variant;
  result: DatasetResult;
  demo: boolean;
  sqlText?: string;
  filters: Filters;
  ctx: Ctx;
}) {
  const spec = DATASETS[v.dataset];
  const rows: Row[] | null = result.status === "connected" ? applyFilters(result.rows, v.filters, filters) : null;
  const scope = filterScope(filters, v.filters);
  const headline = rows && rows.length ? v.headline(rows, ctx, scope) : null;
  const unsupported = unsupportedFilters(filters, v.filters);
  // The takeaway is written for the whole dataset, so say so when this view is filtered.
  const filtered = Object.keys(scope).length > 0;
  const takeaway = demo ? v.demoTakeaway : v.takeaway;
  return (
    <article className="card flex min-w-0 flex-col gap-4 p-6 max-sm:p-4" aria-labelledby={`${v.slot}-title`}>
      <div className="flex items-center gap-2.5">
        <Chip inverse>{v.slot.toUpperCase()}</Chip>
        <span className="min-w-0 flex-1 truncate t-small text-ink-2">
          {v.owner} · {v.version}
        </span>
        <Badge state={badgeFor(result, demo)} />
      </div>
      <h3 id={`${v.slot}-title`} className="t-h3 text-ink">
        {v.title}
      </h3>
      {headline ? (
        <div className="flex items-center gap-3.5 max-sm:flex-col max-sm:items-start max-sm:gap-0.5">
          <span className="shrink-0 t-hero text-ink">{headline.value}</span>
          <span className="t-small text-ink-2">{headline.label}</span>
        </div>
      ) : null}
      {v.legend && rows ? <Legend items={v.legend} /> : null}
      {result.status === "missing" ? (
        <EmptyState file={spec.file} sql={spec.sql} />
      ) : result.status === "error" ? (
        <ErrorState message={result.message} />
      ) : rows && rows.length === 0 ? (
        <div className="flex min-h-[120px] items-center justify-center rounded-[10px] bg-sunken t-small text-ink-2">No rows match the current filters.</div>
      ) : rows ? (
        <v.Chart rows={rows} ctx={ctx} />
      ) : null}
      {unsupported.length ? (
        <p className="t-small text-muted">
          The {unsupported.join(" and ")} filter{unsupported.length > 1 ? "s don’t" : " doesn’t"} apply to this view.
        </p>
      ) : null}
      {v.caption && rows && rows.length ? <p className="t-small text-muted">{v.caption(rows)}</p> : null}
      {v.link ? (
        <a href={v.link.href} className="t-strong text-s1 hover:underline">
          {v.link.text}
        </a>
      ) : null}
      {takeaway && filtered ? (
        <p className="t-small text-muted">Takeaway below is for all 10 hubs and all of January. The view above is filtered.</p>
      ) : null}
      {takeaway ? (
        <p className="flex gap-2 t-strong text-ink">
          <span className="text-s1" aria-hidden>
            →
          </span>
          <span>{takeaway}</span>
        </p>
      ) : result.status === "connected" ? (
        <p className="t-small italic text-muted">Takeaway to be written once the results are final.</p>
      ) : null}
      <div className="flex flex-col gap-2.5 rounded-[10px] bg-sunken px-4 py-3.5">
        <span className="t-caps text-ink-2">Who uses this</span>
        {[
          ["Travelers", v.traveler],
          ["Airlines & airports", v.industry],
        ].map(([k, text]) => (
          <div key={k} className="flex gap-3 max-sm:flex-col max-sm:gap-0.5">
            <span className="w-[140px] shrink-0 t-strong text-ink">{k}</span>
            <span className="t-small text-ink-2">{text}</span>
          </div>
        ))}
      </div>
      <div className="mt-auto flex flex-col gap-2 border-t border-border pt-3">
        <SqlToggle sqlPath={spec.sql} sqlText={sqlText} file={spec.file} />
        <span className="t-mono text-ink-2">
          {describeSupport(v.filters)} · runs on {spec.database}
        </span>
      </div>
    </article>
  );
}
