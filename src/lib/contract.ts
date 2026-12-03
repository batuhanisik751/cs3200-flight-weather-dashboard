// The data contract: every CSV the dashboard can read, its exact columns, and
// the SQL file that produces it. Keep this in sync with docs/data-contract.md.

export type ColumnType = "int" | "dec" | "text" | "date";

export interface DatasetSpec {
  /** File name inside data/ */
  file: string;
  /** SQL file (relative to the repo root) that produces the CSV */
  sql: string;
  /** Database the SQL runs on */
  database: string;
  columns: Record<string, ColumnType>;
}

export const DATASETS = {
  headline_daily: {
    file: "headline_daily.csv",
    sql: "sql/headline_numbers.sql",
    database: "cs3200_aviation",
    columns: {
      flight_date: "date",
      airport_iata: "text",
      side: "text", // "dep" = flights leaving this airport, "arr" = flights flying to it
      carrier_code: "text",
      flights: "int",
      cancelled: "int",
      weather_cancelled: "int",
      departed: "int",
      departed_15_plus_late: "int",
      total_dep_delay_min: "int",
      weather_delay_min: "int",
      all_causes_delay_min: "int",
    },
  },
  timeline_cancellations: {
    file: "timeline_cancellations.csv",
    sql: "sql/timeline_cancellations.sql",
    database: "cs3200_aviation",
    columns: {
      flight_date: "date",
      origin_iata: "text",
      carrier_code: "text",
      flights: "int",
      cancelled: "int",
      cancelled_carrier: "int",
      cancelled_weather: "int",
      cancelled_nas: "int",
      cancelled_security: "int",
    },
  },
  lookup_airports: {
    file: "lookup_airports.csv",
    sql: "sql/lookup_airports.sql",
    database: "cs3200_aviation",
    columns: {
      iata_code: "text",
      airport_name: "text",
      city: "text",
      state_code: "text",
      latitude: "dec",
      longitude: "dec",
    },
  },
  lookup_airlines: {
    file: "lookup_airlines.csv",
    sql: "sql/lookup_airlines.sql",
    database: "cs3200_aviation",
    columns: { carrier_code: "text", carrier_name: "text" },
  },
  q1_interstate_shock: {
    file: "q1_interstate_shock.csv",
    sql: "sql/team/q1_conner_interstate_shock.sql",
    database: "flight_wx",
    columns: {
      origin_state: "text",
      destination_state: "text",
      calm_arrivals: "int",
      knockon_flights: "int",
      pct_knockon: "dec",
      avg_knockon_delay_min: "dec",
      total_impact_hours: "dec",
    },
  },
  q1m_hub_routes: {
    file: "q1m_hub_routes.csv",
    sql: "sql/team/ray_modified_q3_hub_routes.sql",
    database: "cs3200_aviation",
    columns: {
      origin_iata: "text",
      origin_state: "text",
      dest_iata: "text",
      dest_state: "text",
      distance_miles: "int",
      typical_air_time_min: "int",
      total_flights: "int",
      cancellation_rate_pct: "dec",
      avg_taxi_out_min: "dec",
      avg_dep_delay_min: "dec",
      avg_total_breakdown_delay_min: "dec",
    },
  },
  q2_airports_adverse_weather: {
    file: "q2_airports_adverse_weather.csv",
    sql: "sql/team/q2_ben_airports_adverse_weather.sql",
    database: "flight_weather",
    columns: {
      iata_code: "text",
      airport_name: "text",
      adverse_flights: "int",
      fair_avg_delay_min: "dec",
      adverse_avg_delay_min: "dec",
      delay_increase_min: "dec",
      fair_cancel_pct: "dec",
      adverse_cancel_pct: "dec",
      cancel_increase_pct_pts: "dec",
      delay_rank: "int",
      cancel_rank: "int",
      overall_impact_score: "int",
    },
  },
  q2m_weather_conditions: {
    file: "q2m_weather_conditions.csv",
    sql: "sql/team/ray_modified_q1_weather_conditions.sql",
    database: "cs3200_aviation",
    columns: {
      condition_category: "text",
      total_flights: "int",
      cancellation_rate_pct: "dec",
      avg_taxi_out_min: "dec",
      avg_dep_delay_min: "dec",
      avg_weather_delay_min: "dec",
      avg_nas_delay_min: "dec",
      avg_total_breakdown_delay_min: "dec",
    },
  },
  q3_tail_rotation: {
    file: "q3_tail_rotation.csv",
    sql: "sql/team/q3_tail_rotation.sql",
    database: "cs3200_aviation",
    columns: {
      day_type: "text",
      leg_of_day: "int",
      planes: "int",
      avg_dep_delay_min: "dec",
      worst_dep_delay_min: "int",
    },
  },
  q3m_turnaround: {
    file: "q3m_turnaround.csv",
    sql: "sql/team/ray_modified_q5_turnaround.sql",
    database: "cs3200_aviation",
    columns: {
      carrier_code: "text",
      hub_iata: "text",
      connected_legs: "int",
      avg_turnaround_min: "dec",
      tight_or_negative_buffer_pct: "dec",
      avg_curr_dep_delay_min: "dec",
      avg_late_aircraft_delay_min: "dec",
      avg_dep_delay_tight_turn_min: "dec",
      avg_dep_delay_ample_turn_min: "dec",
    },
  },
  q4m_runway_crosswind: {
    file: "q4m_runway_crosswind.csv",
    sql: "sql/team/ray_modified_q4_runway_crosswind.sql",
    database: "cs3200_aviation",
    columns: {
      iata_code: "text",
      airport_name: "text",
      runway_designator: "text",
      length_ft: "int",
      surface_type: "text",
      observed_wind_hours: "int",
      avg_wind_knots: "dec",
      peak_wind_or_gust_knots: "dec",
      avg_crosswind_knots: "dec",
      max_crosswind_knots: "dec",
      hours_crosswind_ge_15kt: "int",
    },
  },
  q4_crosswind_bands: {
    file: "q4_crosswind_bands.csv",
    sql: "sql/q4_crosswind_bands.sql",
    database: "cs3200_aviation",
    columns: {
      iata_code: "text",
      runway_designator: "text",
      crosswind_band: "text",
      observations: "int",
    },
  },
  q5_carrier_resilience: {
    file: "q5_carrier_resilience.csv",
    sql: "sql/team/q5_andrew_carrier_resilience.sql",
    database: "airline_weather",
    columns: {
      carrier: "text",
      region: "text",
      volume_quartile: "int",
      flight_count: "int",
      avg_delay_min: "dec",
      delay_volatility_score: "dec",
      resilience_rank: "int",
    },
  },
  q5m_airline_delay_causes: {
    file: "q5m_airline_delay_causes.csv",
    sql: "sql/team/ray_modified_q2_airline_delay_causes.sql",
    database: "cs3200_aviation",
    columns: {
      carrier_code: "text",
      carrier_name: "text",
      primary_hub_iata: "text",
      total_flights: "int",
      cancellation_rate_pct: "dec",
      avg_dep_delay_min: "dec",
      avg_carrier_delay_min: "dec",
      avg_weather_delay_min: "dec",
      avg_nas_delay_min: "dec",
      avg_late_aircraft_delay_min: "dec",
      avg_security_delay_min: "dec",
      avg_total_breakdown_delay_min: "dec",
    },
  },
  q6_routes_all_pairs: {
    file: "q6_routes_all_pairs.csv",
    sql: "sql/q6_routes_all_pairs.sql",
    database: "cs3200_aviation",
    columns: {
      origin_iata: "text",
      dest_iata: "text",
      route_type: "text",
      routing: "text",
      carrier_code: "text",
      fewest_leg_flights: "int",
      flying_time_min: "int",
      total_avg_dep_delay_min: "dec",
      trip_cancel_pct: "dec",
      trip_on_time_pct: "dec",
      delay_rank: "int",
      cancel_rank: "int",
      recommendation_score: "int",
    },
  },
} satisfies Record<string, DatasetSpec>;

export type DatasetKey = keyof typeof DATASETS;
export const DATASET_KEYS = Object.keys(DATASETS) as DatasetKey[];

export type Cell = string | number | null;
export type Row = Record<string, Cell>;

export type DatasetResult =
  | { status: "connected"; rows: Row[] }
  | { status: "missing" }
  | { status: "error"; message: string };

/**
 * Set to true once the team confirms create_tables.sql (the 9-table
 * cs3200_aviation schema) is final. Drives the "Schema diagram" status.
 */
export const SCHEMA_CONFIRMED = true;

/** The 10 hub airports (the ones with NOAA weather and runway data). Listed first in the
 *  airport pickers, and used as the airport list when lookup_airports.csv isn't connected. */
export const HUBS: { iata: string; city: string }[] = [
  { iata: "ATL", city: "Atlanta" },
  { iata: "BOS", city: "Boston" },
  { iata: "DEN", city: "Denver" },
  { iata: "DFW", city: "Dallas/Fort Worth" },
  { iata: "JFK", city: "New York" },
  { iata: "LAX", city: "Los Angeles" },
  { iata: "MIA", city: "Miami" },
  { iata: "ORD", city: "Chicago" },
  { iata: "SEA", city: "Seattle" },
  { iata: "SFO", city: "San Francisco" },
];

/** Airline names, used when lookup_airlines.csv isn't connected yet, or when it only has an
 *  airline's code as its name (the database loaded Endeavor and Horizon as "9E" and "QX"). */
export const AIRLINE_NAMES: Record<string, string> = {
  "9E": "Endeavor Air",
  AA: "American",
  AS: "Alaska",
  B6: "JetBlue",
  DL: "Delta",
  F9: "Frontier",
  G4: "Allegiant Air",
  MQ: "Envoy",
  NK: "Spirit",
  OH: "PSA",
  OO: "SkyWest",
  QX: "Horizon Air",
  UA: "United",
  WN: "Southwest",
  YX: "Republic",
};

/** Airline code → display name: lookup_airlines.csv names (without "Inc." and the like),
 *  falling back to AIRLINE_NAMES where the lookup has no real name. */
export function airlineNames(lookupRows: Row[]): Record<string, string> {
  const names: Record<string, string> = { ...AIRLINE_NAMES };
  for (const r of lookupRows) {
    const code = String(r.carrier_code ?? "");
    const name = String(r.carrier_name ?? "").replace(/\s+(Inc\.|Co\.|Corp\.)$/, "").trim();
    if (code && name && name !== code) names[code] = name;
  }
  return names;
}
