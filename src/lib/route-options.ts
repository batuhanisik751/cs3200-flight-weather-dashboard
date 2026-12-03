// Q6 / Check my flight: order the routing options for one city pair (pure).
import type { Row } from "./contract";
import { num } from "./filters";

/**
 * Best first: lowest score (delay rank + cancellation rank), then highest on-time
 * rate, then fewest cancellations, then nonstop before one-stop, then lowest delay.
 */
export function compareOptions(a: Row, b: Row): number {
  return (
    num(a.recommendation_score) - num(b.recommendation_score) ||
    num(b.trip_on_time_pct) - num(a.trip_on_time_pct) ||
    num(a.trip_cancel_pct) - num(b.trip_cancel_pct) ||
    Number(b.route_type === "Nonstop") - Number(a.route_type === "Nonstop") ||
    num(a.total_avg_dep_delay_min) - num(b.total_avg_dep_delay_min)
  );
}

/** The options between two airports (optionally one airline), best first. */
export function routeOptions(rows: Row[], origin: string, dest: string, airline = ""): Row[] {
  return rows
    .filter((r) => r.origin_iata === origin && r.dest_iata === dest && (!airline || r.carrier_code === airline))
    .sort(compareOptions);
}

/** How many options share the best score. Expects options sorted by routeOptions. */
export function tiedOnScore(options: Row[]): number {
  if (!options.length) return 0;
  const best = num(options[0].recommendation_score);
  return options.filter((r) => num(r.recommendation_score) === best).length;
}

/**
 * How the first option earned its place:
 * "clear" = best score on its own; "on-time" = tied on score, ahead on on-time rate;
 * "tie" = tied on score and on-time rate too.
 */
export function firstPlace(options: Row[]): "clear" | "on-time" | "tie" {
  if (tiedOnScore(options) < 2) return "clear";
  return num(options[0].trip_on_time_pct) !== num(options[1].trip_on_time_pct) ? "on-time" : "tie";
}

/** Short wording for the first option's rank, for labels. */
export function firstPlaceLabel(options: Row[]): string {
  const tied = tiedOnScore(options);
  switch (firstPlace(options)) {
    case "clear":
      return "ranked #1 on delays plus cancellations";
    case "on-time":
      return `tied #1 on delays plus cancellations with ${tied - 1} other${tied > 2 ? "s" : ""}, and the best on-time rate of them`;
    default:
      return `tied #1 on delays, cancellations and on-time rate with ${tied - 1} other${tied > 2 ? "s" : ""}`;
  }
}
