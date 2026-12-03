"use client";
import type { ReactNode, SelectHTMLAttributes } from "react";
import { HUBS } from "@/lib/contract";

export interface Airport {
  iata: string;
  city: string;
}

const HUB_CODES = new Set(HUBS.map((h) => h.iata));
const byCity = (a: Airport, b: Airport) => a.city.localeCompare(b.city) || a.iata.localeCompare(b.iata);

/** The <option>s for an airport picker: the 10 hubs first, then every other airport, each by city. */
export function AirportOptions({ airports }: { airports: Airport[] }) {
  const hubs = airports.filter((a) => HUB_CODES.has(a.iata)).sort(byCity);
  const others = airports.filter((a) => !HUB_CODES.has(a.iata)).sort(byCity);
  const option = (a: Airport) => (
    <option key={a.iata} value={a.iata}>
      {a.city} ({a.iata})
    </option>
  );
  if (!hubs.length || !others.length) return <>{[...hubs, ...others].map(option)}</>;
  return (
    <>
      <optgroup label="Hub airports">{hubs.map(option)}</optgroup>
      <optgroup label="Other airports">{others.map(option)}</optgroup>
    </>
  );
}

export type BadgeState = "connected" | "sample" | "missing" | "error";

const BADGE: Record<BadgeState, { dot: string; label: string }> = {
  connected: { dot: "bg-good", label: "Connected" },
  sample: { dot: "bg-warning", label: "Sample data" },
  missing: { dot: "bg-muted", label: "Not connected" },
  error: { dot: "bg-critical", label: "Column error" },
};

export function Badge({ state, children }: { state: BadgeState; children?: ReactNode }) {
  const b = BADGE[state];
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-sunken px-2.5 py-1 t-mono text-ink-2">
      <span className={`size-2 rounded-full ${b.dot}`} aria-hidden />
      {children ?? b.label}
    </span>
  );
}

export function Chip({ children, inverse = false }: { children: ReactNode; inverse?: boolean }) {
  return (
    <span className={`inline-flex rounded-md px-2 py-[3px] t-code ${inverse ? "bg-ink text-inverse" : "bg-sunken text-ink"}`}>
      {children}
    </span>
  );
}

export function Select({
  label,
  children,
  className = "",
  ...props
}: { label: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="t-caps text-ink-2">{label}</span>
      <span className="relative">
        <select
          {...props}
          className="w-full appearance-none rounded-lg border border-axis bg-card py-[9px] pl-3 pr-9 t-body text-ink outline-none focus-visible:ring-2 focus-visible:ring-s1"
        >
          {children}
        </select>
        <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
          <path d="M4 6l4 4 4-4" stroke="var(--ink-2)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </label>
  );
}

export function StatTile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    // h-full: every tile in a row matches the tallest, even when one subtitle wraps.
    <div className="card flex h-full min-w-0 flex-col gap-1.5 px-5 py-[18px]">
      <span className="t-caps text-ink-2">{label}</span>
      <span className="t-tile text-ink">{value}</span>
      <span className="t-small text-ink-2">{sub}</span>
    </div>
  );
}

export function SectionHeading({ eyebrow, title, children, id }: { eyebrow: string; title: string; children?: ReactNode; id?: string }) {
  return (
    <div id={id} className="flex scroll-mt-28 flex-col gap-2">
      <span className="t-caps text-s1">{eyebrow}</span>
      <h2 className="t-h2 text-ink">{title}</h2>
      {children ? <p className="max-w-[780px] t-body text-ink-2">{children}</p> : null}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; shape?: "dot" | "square" }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
      {items.map((it) => (
        <span key={it.label} className="inline-flex items-center gap-1.5 t-small text-ink-2">
          <span className={`size-2.5 ${it.shape === "dot" ? "rounded-full" : "rounded-[3px]"}`} style={{ background: it.color }} aria-hidden />
          {it.label}
        </span>
      ))}
    </div>
  );
}

export function InlineSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="relative inline-flex items-center gap-1.5 rounded-[7px] border border-axis bg-card px-2.5 py-[5px] t-mono text-ink">
      <span>{label}:</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="appearance-none bg-transparent pr-4 outline-none">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-2.5 text-ink-2" aria-hidden>
        ▾
      </span>
    </label>
  );
}
