"use client";
// Small SVG chart kit that follows the Figma design: thin marks, 4px rounded data
// ends, 2px surface gaps, recessive grid, direct labels, hover tooltips.
// Charts render at the container's real pixel width, so text stays readable on phones.
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

// ---------- shared ----------

function useWidth(initial = 540, min = 260) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(initial);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (width: number) => setW(Math.max(min, Math.round(width)));
    // Measure now, before the browser paints, so a chart that appears (like the timeline's
    // "By hub" view) is drawn at its real width from the first frame. The observer only
    // reports after a paint, so on its own it showed the default width for one frame.
    measure(el.getBoundingClientRect().width);
    const ro = new ResizeObserver(([e]) => measure(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [min]);
  return [ref, w] as const;
}

interface Tip {
  x: number;
  y: number;
  lines: string[];
}

/** Wrapper that owns width measurement and the hover tooltip. Small multiples pass a lower
 *  minWidth so they shrink to their grid cell instead of spilling into the next one. */
function Frame({ height, children, label, minWidth }: { height: number; label: string; minWidth?: number; children: (w: number, hover: Hover) => ReactNode }) {
  const [ref, w] = useWidth(540, minWidth);
  const [tip, setTip] = useState<Tip | null>(null);
  const hover: Hover = (lines) => ({
    onMouseMove: (e) => {
      const box = ref.current?.getBoundingClientRect();
      if (box) setTip({ x: e.clientX - box.left, y: e.clientY - box.top, lines });
    },
    onMouseLeave: () => setTip(null),
  });
  return (
    <div ref={ref} className="relative w-full">
      <svg width={w} height={height} viewBox={`0 0 ${w} ${height}`} role="img" aria-label={label} className="block overflow-visible">
        {children(w, hover)}
      </svg>
      {tip ? (
        <div
          className="pointer-events-none absolute z-10 rounded-lg border border-border bg-card px-3 py-2 shadow-lg"
          style={{ left: Math.min(tip.x + 14, w - 190), top: tip.y + 14, width: 180 }}
        >
          {tip.lines.map((l, i) => (
            <div key={i} className={i === 0 ? "t-code text-ink" : "t-mono text-ink-2"}>
              {l}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

type Hover = (lines: string[]) => {
  onMouseMove: (e: React.MouseEvent) => void;
  onMouseLeave: () => void;
};

const TXT = { fontSize: 12, fill: "var(--muted)" } as const;
const TXT_INK = { fontSize: 12, fill: "var(--ink)" } as const;
const TXT_2 = { fontSize: 12, fill: "var(--ink-2)" } as const;

/** Rectangle with rounded corners on the data end only. */
function endRoundedRect(x: number, y: number, w: number, h: number, r: number, side: "right" | "top") {
  if (w <= 0 || h <= 0) return "";
  const rr = Math.min(r, side === "right" ? w : h, side === "right" ? h / 2 : w / 2);
  if (side === "right")
    return `M${x},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h - rr} Q${x + w},${y + h} ${x + w - rr},${y + h} H${x} Z`;
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  // Steps chosen so the axis divides cleanly into 3 or 4 ticks.
  for (const m of [1, 1.2, 1.5, 2, 2.4, 3, 4, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

// ---------- horizontal bars (one series) ----------

export interface HBarDatum {
  label: string;
  sublabel?: string;
  value: number;
  valueLabel: string;
  tip: string[];
}

export function HBarChart({ data, labelWidth = 78, label }: { data: HBarDatum[]; labelWidth?: number; label: string }) {
  const row = 26;
  const h = data.length * row + 6;
  const max = Math.max(...data.map((d) => d.value), 0) || 1;
  return (
    <Frame height={h} label={label}>
      {(w, hover) => {
        const x0 = labelWidth;
        const maxW = Math.max(40, w - x0 - 70);
        return (
          <>
            <rect x={x0} y={0} width={1} height={h - 4} fill="var(--axis)" />
            {data.map((d, i) => {
              const y = i * row + 4;
              const bw = Math.max(1, (maxW * Math.max(0, d.value)) / max);
              return (
                <g key={d.label + i} {...hover(d.tip)}>
                  <rect x={0} y={y - 3} width={w} height={row} fill="transparent" />
                  <text x={0} y={y + 13} style={TXT_INK}>
                    {d.label}
                  </text>
                  {d.sublabel ? (
                    <text x={34} y={y + 13} style={{ ...TXT_2, fontFamily: "var(--font-plex-sans)" }}>
                      {d.sublabel}
                    </text>
                  ) : null}
                  <path d={endRoundedRect(x0 + 1, y, bw, 18, 4, "right")} fill="var(--s1)" />
                  <text x={x0 + 1 + bw + 8} y={y + 13} style={TXT_2}>
                    {d.valueLabel}
                  </text>
                </g>
              );
            })}
          </>
        );
      }}
    </Frame>
  );
}

// ---------- dumbbell ----------

export interface DumbbellDatum {
  label: string;
  a: number; // baseline (gray)
  b: number; // comparison (blue)
  note: string;
  tip: string[];
}

export function DumbbellChart({ data, unit, label }: { data: DumbbellDatum[]; unit: string; label: string }) {
  const row = 21;
  const plotH = data.length * row + 2;
  const h = plotH + 24;
  const top = niceMax(Math.max(...data.flatMap((d) => [d.a, d.b]), 0) * 1.05);
  const ticks = [0, top / 3, (2 * top) / 3, top].map((t) => Math.round(t));
  return (
    <Frame height={h} label={label}>
      {(w, hover) => {
        const x0 = 56;
        const pw = Math.max(80, w - x0 - 54);
        const sx = (v: number) => x0 + (pw * Math.max(0, v)) / top;
        return (
          <>
            {ticks.map((t, i) => (
              <g key={i}>
                <rect x={sx(t)} y={0} width={1} height={plotH} fill={i === 0 ? "var(--axis)" : "var(--grid)"} />
                <text x={sx(t)} y={plotH + 17} textAnchor="middle" style={TXT}>
                  {i === ticks.length - 1 ? `${t} ${unit}` : t}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const cy = i * row + 10;
              return (
                <g key={d.label} {...hover(d.tip)}>
                  <rect x={0} y={cy - 10} width={w} height={row} fill="transparent" />
                  <text x={0} y={cy + 4} style={TXT_INK}>
                    {d.label}
                  </text>
                  <rect x={Math.min(sx(d.a), sx(d.b))} y={cy - 1} width={Math.abs(sx(d.b) - sx(d.a))} height={2} fill="var(--axis)" />
                  <circle cx={sx(d.a)} cy={cy} r={5} fill="var(--gray)" stroke="var(--card)" strokeWidth={2} />
                  <circle cx={sx(d.b)} cy={cy} r={5} fill="var(--s1)" stroke="var(--card)" strokeWidth={2} />
                  <text x={Math.max(sx(d.a), sx(d.b)) + 10} y={cy + 4} style={TXT_2}>
                    {d.note}
                  </text>
                </g>
              );
            })}
          </>
        );
      }}
    </Frame>
  );
}

// ---------- line chart (few series, few points) ----------

export interface LineSeries {
  name: string;
  color: string;
  endLabel: string;
  points: { x: number; y: number | null; tip: string[] }[];
}

export function LineChart({ series, xLabels, xTitle, label }: { series: LineSeries[]; xLabels: string[]; xTitle?: string; label: string }) {
  const PT = 8;
  const PH = 200;
  const h = PT + PH + (xTitle ? 40 : 26);
  const max = niceMax(Math.max(...series.flatMap((s) => s.points.map((p) => p.y ?? 0)), 1));
  const ticks = (Number.isInteger(max / 4) ? [0, 0.25, 0.5, 0.75, 1] : [0, 1 / 3, 2 / 3, 1]).map((f) => Math.round(max * f));
  return (
    <Frame height={h} label={label}>
      {(w, hover) => {
        const PL = 40;
        // On narrow screens the legend names the lines, so skip the end labels and use the width for the plot.
        const narrow = w < 480;
        const PW = narrow ? w - PL - 14 : Math.max(120, w - PL - 170);
        const n = Math.max(1, xLabels.length - 1);
        const sx = (i: number) => PL + (i * PW) / n;
        const sy = (v: number) => PT + PH - (PH * v) / max;
        // keep the two end labels from colliding
        const ends = series
          .map((s) => {
            const last = [...s.points].reverse().find((p) => p.y !== null);
            return { s, y: last ? sy(last.y as number) : PT + PH, i: last ? s.points.lastIndexOf(last) : 0 };
          })
          .sort((a, b) => a.y - b.y);
        for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 16) ends[k].y = ends[k - 1].y + 16;
        return (
          <>
            {ticks.map((t) => (
              <g key={t}>
                <rect x={PL} y={sy(t)} width={PW + 8} height={1} fill={t === 0 ? "var(--axis)" : "var(--grid)"} />
                <text x={PL - 8} y={sy(t) + 4} textAnchor="end" style={TXT}>
                  {t}
                </text>
              </g>
            ))}
            {xLabels.map((l, i) => (
              <text key={l} x={sx(i)} y={PT + PH + 18} textAnchor="middle" style={TXT}>
                {l}
              </text>
            ))}
            {xTitle ? (
              <text x={PL + PW / 2} y={PT + PH + 34} textAnchor="middle" style={TXT}>
                {xTitle}
              </text>
            ) : null}
            {series.map((s) => {
              const pts = s.points.map((p, i) => (p.y === null ? null : ([sx(i), sy(p.y)] as const)));
              let d = "";
              pts.forEach((p) => {
                if (!p) return;
                d += `${d ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)} `;
              });
              return (
                <g key={s.name}>
                  <path d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                  {s.points.map((p, i) =>
                    p.y === null ? null : (
                      <g key={i} {...hover(p.tip)}>
                        <circle cx={sx(i)} cy={sy(p.y)} r={12} fill="transparent" />
                        <circle cx={sx(i)} cy={sy(p.y)} r={4} fill={s.color} stroke="var(--card)" strokeWidth={2} />
                      </g>
                    ),
                  )}
                </g>
              );
            })}
            {(narrow ? [] : ends).map(({ s, y, i }) => (
              <text key={s.name} x={sx(i) + 12} y={y + 4} style={{ ...TXT_INK, fontFamily: "var(--font-plex-sans)", fontSize: 13 }}>
                {s.endLabel}
              </text>
            ))}
          </>
        );
      }}
    </Frame>
  );
}

// ---------- stacked horizontal bars (share or absolute) ----------

export interface StackSegment {
  key: string;
  value: number;
}
export interface StackRow {
  label: string;
  segments: StackSegment[];
  valueLabel: string;
  tip: string[];
}

export function StackedHBar({
  rows,
  colors,
  mode,
  labelWidth = 78,
  valueHeader,
  label,
}: {
  rows: StackRow[];
  colors: Record<string, string>;
  mode: "share" | "absolute";
  labelWidth?: number;
  valueHeader?: string;
  label: string;
}) {
  const head = valueHeader ? 22 : 0;
  const row = 29;
  const h = head + rows.length * row + 4;
  const max = mode === "share" ? 1 : Math.max(...rows.map((r) => r.segments.reduce((a, s) => a + s.value, 0)), 1);
  return (
    <Frame height={h} label={label}>
      {(w, hover) => {
        const x0 = labelWidth;
        const BW = Math.max(80, w - x0 - 56);
        return (
          <>
            {valueHeader ? (
              <text x={w} y={12} textAnchor="end" style={TXT}>
                {valueHeader}
              </text>
            ) : null}
            {rows.map((r, i) => {
              const y = head + i * row;
              const total = r.segments.reduce((a, s) => a + s.value, 0) || 1;
              const scale = mode === "share" ? BW / total : BW / max;
              const visible = r.segments.filter((s) => s.value > 0);
              let x = x0;
              return (
                <g key={r.label + i} {...hover(r.tip)}>
                  <rect x={0} y={y - 4} width={w} height={row} fill="transparent" />
                  <text x={0} y={y + 13} style={TXT_INK}>
                    {r.label}
                  </text>
                  {visible.map((s, j) => {
                    const full = s.value * scale;
                    const last = j === visible.length - 1;
                    const segW = Math.max(1, full - (last ? 0 : 2));
                    const el = last ? (
                      <path key={s.key} d={endRoundedRect(x, y, segW, 18, 4, "right")} fill={colors[s.key]} />
                    ) : (
                      <rect key={s.key} x={x} y={y} width={segW} height={18} fill={colors[s.key]} />
                    );
                    x += full;
                    return el;
                  })}
                  <text x={w} y={y + 13} textAnchor="end" style={TXT_2}>
                    {r.valueLabel}
                  </text>
                </g>
              );
            })}
          </>
        );
      }}
    </Frame>
  );
}

// ---------- stacked columns (timeline) ----------

export interface ColumnDatum {
  label: string; // x label (shown sparsely)
  segments: StackSegment[];
  tip: string[];
}

export function StackedColumns({
  data,
  colors,
  height = 290,
  showEvery = 5,
  annotation,
  compact = false,
  label,
}: {
  data: ColumnDatum[];
  colors: Record<string, string>;
  height?: number;
  showEvery?: number;
  annotation?: { index: number; text: string[] };
  compact?: boolean;
  label: string;
}) {
  const PB = compact ? 18 : 26;
  const PT = 10;
  const PH = height - PB - PT;
  const max = niceMax(Math.max(...data.map((d) => d.segments.reduce((a, s) => a + s.value, 0)), 1));
  const ticks = compact ? [0, max] : [0, max / 3, (2 * max) / 3, max];
  // Small multiples have a narrow axis, so 1,200 is written 1.2k there.
  const tickLabel = (t: number) => (compact && t >= 1000 ? `${Number((t / 1000).toFixed(1))}k` : String(Math.round(t)));
  return (
    <Frame height={height} label={label} minWidth={compact ? 100 : undefined}>
      {(w, hover) => {
        const PL = compact ? 36 : 44;
        const PW = w - PL - 6;
        // A narrow small multiple only has room for the first and last date.
        const every = compact && PW < 160 ? data.length : showEvery;
        // Skip a date label that would sit on top of the last one.
        const showLabel = (i: number) => i === data.length - 1 || (i % every === 0 && data.length - 1 - i >= Math.ceil(every / 2));
        const slot = PW / Math.max(1, data.length);
        const BW = Math.max(2, Math.min(22, slot * 0.62));
        const sy = (v: number) => (PH * v) / max;
        return (
          <>
            {ticks.map((t, i) => (
              <g key={i}>
                <rect x={PL} y={PT + PH - sy(t)} width={PW} height={1} fill={t === 0 ? "var(--axis)" : "var(--grid)"} />
                <text x={PL - 8} y={PT + PH - sy(t) + 4} textAnchor="end" style={TXT}>
                  {tickLabel(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const x = PL + i * slot + (slot - BW) / 2;
              let base = PT + PH;
              const visible = d.segments.filter((s) => sy(s.value) >= 1);
              return (
                <g key={i} {...hover(d.tip)}>
                  <rect x={PL + i * slot} y={PT} width={slot} height={PH} fill="transparent" />
                  {visible.map((s, j) => {
                    const hgt = sy(s.value);
                    const last = j === visible.length - 1;
                    const segH = Math.max(1, hgt - (last ? 0 : 2));
                    const y = base - hgt + (last ? 0 : 2);
                    base -= hgt;
                    return last ? (
                      <path key={s.key} d={endRoundedRect(x, y, BW, segH, BW >= 8 ? 4 : 1, "top")} fill={colors[s.key]} />
                    ) : (
                      <rect key={s.key} x={x} y={y} width={BW} height={segH} fill={colors[s.key]} />
                    );
                  })}
                  {showLabel(i) ? (
                    // In a small multiple, pin the first and last labels inside the chart's edges.
                    <text
                      x={compact && i === 0 ? x : compact && i === data.length - 1 ? x + BW : x + BW / 2}
                      y={PT + PH + (compact ? 14 : 20)}
                      textAnchor={compact && i === 0 ? "start" : compact && i === data.length - 1 ? "end" : "middle"}
                      style={TXT}
                    >
                      {d.label}
                    </text>
                  ) : null}
                </g>
              );
            })}
            {annotation && data[annotation.index] ? (
              (() => {
                const x = PL + annotation.index * slot + slot / 2 - BW / 2;
                const tx = x - 14;
                return (
                  <g>
                    <rect x={tx + 4} y={PT + 26} width={6} height={1} fill="var(--muted)" />
                    {annotation.text.map((t, k) => (
                      <text key={k} x={tx} y={PT + 22 + k * 16} textAnchor="end" style={{ ...TXT_2, fontFamily: "var(--font-plex-sans)", fontSize: 13 }}>
                        {t}
                      </text>
                    ))}
                  </g>
                );
              })()
            ) : null}
          </>
        );
      }}
    </Frame>
  );
}

// ---------- ranked route list (Q6 panel) ----------

export interface RouteDatum {
  routing: string;
  carrier: string;
  onTime: number;
  score: number;
  tip: string[];
}

export function RouteList({ data }: { data: RouteDatum[] }) {
  return (
    <div className="w-full">
      <div className="grid grid-cols-[28px_1fr_56px_150px_44px] gap-2 border-b border-grid pb-2 t-caps text-muted max-sm:grid-cols-[22px_1fr_40px_92px_36px]">
        <span>#</span>
        <span>Routing</span>
        <span>Airline</span>
        <span>On time</span>
        <span className="text-right">Score</span>
      </div>
      {data.map((d, i) => (
        <div
          key={d.routing + d.carrier}
          title={d.tip.join("\n")}
          className="grid grid-cols-[28px_1fr_56px_150px_44px] items-center gap-2 border-b border-grid py-2 last:border-b-0 max-sm:grid-cols-[22px_1fr_40px_92px_36px]"
        >
          <span className={`t-code ${i === 0 ? "text-s1" : "text-ink-2"}`}>{i + 1}</span>
          <span className="truncate t-code text-ink">{d.routing}</span>
          <span className="t-code text-ink">{d.carrier}</span>
          <span className="flex items-center gap-2">
            <span className="relative h-2 w-full max-w-[110px] rounded bg-sunken">
              <span className="absolute inset-y-0 left-0 rounded bg-s1" style={{ width: `${Math.max(0, Math.min(100, d.onTime))}%` }} />
            </span>
            <span className="t-mono text-ink-2">{Math.round(d.onTime)}%</span>
          </span>
          <span className="text-right t-code text-ink">{d.score}</span>
        </div>
      ))}
    </div>
  );
}
