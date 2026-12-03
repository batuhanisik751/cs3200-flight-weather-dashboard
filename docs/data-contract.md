# Data contract

Every chart on the dashboard reads one CSV file from `data/`. A CSV is the result grid of one SQL query, exported from MySQL Workbench.

**Rules for every file**
- The file name must match the table below exactly.
- The header row must contain every required column, spelled exactly as listed. Column order doesn't matter, and extra columns are ignored.
- Dates are `YYYY-MM-DD`. Numbers have no thousands separators. An empty cell or `NULL` means "no value".
- If a file is missing, its panel shows "Data not connected yet". If a required column is missing or renamed, the panel shows which column it expected instead of drawing a broken chart.

**Which query set?** The team has two versions of most queries: the ones each person wrote in **Tab 1** of the project doc, and Ray's rewrites in the **Modified Queries** tab. The dashboard supports both. `src/queries/registry.ts` picks one version per slot, so swapping a version means changing one line. Ray's versions are matched to the Tab 1 slots by topic, using his own renumbering (his 1 rewrites the original Q2, 2 → Q5, 3 → Q1, 4 → Q4, 5 → Q3).

Types: `int` = whole number, `dec` = decimal, `text`, `date`.

---

## Dashboard-wide files (new SQL in `sql/`, run on `cs3200_aviation`)

### Headline numbers + filter bar: `data/headline_daily.csv`
SQL: `sql/headline_numbers.sql`. Grain: one row per day × airport × side × airline. Each flight is counted at both ends: `dep` at the airport it left, `arr` at the airport it flew to. The dashboard adds up the `dep` rows for all airports, or both sides of the airport picked in the filter bar, so a flight is never counted twice.

| column | type | meaning |
|---|---|---|
| flight_date | date | local flight date |
| airport_iata | text | airport |
| side | text | `dep` (flights leaving this airport) or `arr` (flights flying to it) |
| carrier_code | text | airline code |
| flights | int | scheduled flights |
| cancelled | int | cancelled flights |
| weather_cancelled | int | cancelled with code B (weather) |
| departed | int | flights with an actual departure time |
| departed_15_plus_late | int | departures 15+ min late |
| total_dep_delay_min | int | sum of minutes late (early = 0) |
| weather_delay_min | int | sum of BTS weather-delay minutes |
| all_causes_delay_min | int | sum of all five BTS delay-cause minutes |

Filters: date ✓, airline ✓, airport ✓ (flights leaving or flying to it).
Headline cards: total flights, % cancelled, average minutes late, % of delay minutes caused by weather, and worst weather day (the day with the most weather cancellations).

### January cancellations timeline: `data/timeline_cancellations.csv`
SQL: `sql/timeline_cancellations.sql`. Grain: one row per day × departure airport × airline.

| column | type |
|---|---|
| flight_date | date |
| origin_iata | text |
| carrier_code | text |
| flights | int |
| cancelled | int |
| cancelled_carrier | int |
| cancelled_weather | int |
| cancelled_nas | int |
| cancelled_security | int |

Filters: date ✓, airline ✓, airport ✓ (departure airport).

### Filter lists: `data/lookup_airports.csv`, `data/lookup_airlines.csv`
SQL: `sql/lookup_airports.sql` returns `iata_code, airport_name, city, state_code, latitude, longitude`. `sql/lookup_airlines.sql` returns `carrier_code, carrier_name`.

### Note on the time fix
In `cs3200_aviation`, actual times are stored as "flight date + clock time". So a flight that left after midnight looks almost a day early. The final dump's `flights.dep_delay_min` column has the missing day added back, and `headline_numbers.sql` and `q6_routes_all_pairs.sql` use it. Queries that work the delay out from the timestamps don't, so their delay averages run slightly low.

---

## Query panels

### Q1: Interstate weather knock-on delays

**Tab 1 version (Conner): `data/q1_interstate_shock.csv`.** Runs on Conner's `flight_wx` (all US flights + IEM ASOS weather). Top 10 corridors.

| column | type |
|---|---|
| origin_state | text |
| destination_state | text |
| calm_arrivals | int |
| knockon_flights | int |
| pct_knockon | dec |
| avg_knockon_delay_min | dec |
| total_impact_hours | dec |

Filters: none apply (state-level).

**Modified version (Ray's 3): `data/q1m_hub_routes.csv`.** Runs on `cs3200_aviation`.

| column | type |
|---|---|
| origin_iata | text |
| origin_state | text |
| dest_iata | text |
| dest_state | text |
| distance_miles | int |
| typical_air_time_min | int |
| total_flights | int |
| cancellation_rate_pct | dec |
| avg_taxi_out_min | dec |
| avg_dep_delay_min | dec |
| avg_total_breakdown_delay_min | dec |

Filters: airport ✓. Airline would need `carrier_code` in the output. Date would need `flight_date`. The panel ranks routes with 200+ flights, so a route with a handful of flights can't top the list.

### Q2: Weather and delays at each airport

**Tab 1 version (Ben): `data/q2_airports_adverse_weather.csv`.** Runs on Ben's `flight_weather` (departures from the 10 hubs).

| column | type |
|---|---|
| iata_code | text |
| airport_name | text |
| adverse_flights | int |
| fair_avg_delay_min | dec |
| adverse_avg_delay_min | dec |
| delay_increase_min | dec |
| fair_cancel_pct | dec |
| adverse_cancel_pct | dec |
| cancel_increase_pct_pts | dec |
| delay_rank | int |
| cancel_rank | int |
| overall_impact_score | int |

Filters: airport ✓. Airline and date would need `carrier_code` / `flight_date` in the output.

**Modified version (Ray's 1): `data/q2m_weather_conditions.csv`.** Runs on `cs3200_aviation`.

| column | type |
|---|---|
| condition_category | text |
| total_flights | int |
| cancellation_rate_pct | dec |
| avg_taxi_out_min | dec |
| avg_dep_delay_min | dec |
| avg_weather_delay_min | dec |
| avg_nas_delay_min | dec |
| avg_total_breakdown_delay_min | dec |

Filters: none. All three would need extra grouping columns.

### Q3: Does a weather-delayed morning follow the plane all day?

**Tab 1 version (Batuhan + Ashley, "Query 3" tab): `data/q3_tail_rotation.csv`.** Runs on `cs3200_aviation` (Query 5 in the final queries). It returns 12 rows.

| column | type |
|---|---|
| day_type | text (`Weather delay 45+ min on 1st flight` / `No weather delay on 1st flight`) |
| leg_of_day | int (1–6) |
| planes | int |
| avg_dep_delay_min | dec |
| worst_dep_delay_min | int |

Filters: none. The panel handles missing legs.

**Modified version (Ray's 5): `data/q3m_turnaround.csv`.** Runs on `cs3200_aviation`.

| column | type |
|---|---|
| carrier_code | text |
| hub_iata | text |
| connected_legs | int |
| avg_turnaround_min | dec |
| tight_or_negative_buffer_pct | dec |
| avg_curr_dep_delay_min | dec |
| avg_late_aircraft_delay_min | dec |
| avg_dep_delay_tight_turn_min | dec |
| avg_dep_delay_ample_turn_min | dec |

Filters: airline ✓, airport ✓.

### Q4: Runway crosswinds

The Tab 1 Q4 is the original outline draft and was never run. Ray's rewrite is the only working version.

**Modified version (Ray's 4): `data/q4m_runway_crosswind.csv`.**

| column | type |
|---|---|
| iata_code | text |
| airport_name | text |
| runway_designator | text |
| length_ft | int |
| surface_type | text |
| observed_wind_hours | int |
| avg_wind_knots | dec |
| peak_wind_or_gust_knots | dec |
| avg_crosswind_knots | dec |
| max_crosswind_knots | dec |
| hours_crosswind_ge_15kt | int |

**Crosswind bands add-on: `data/q4_crosswind_bands.csv`.** SQL: `sql/q4_crosswind_bands.sql`, which uses Ray's math.

| column | type |
|---|---|
| iata_code | text |
| runway_designator | text |
| crosswind_band | text (`0-10`, `10-15`, `15-20`, `20+`) |
| observations | int |

Filters: airport ✓.

### Q5: Airline resilience

**Tab 1 version (Andrew): `data/q5_carrier_resilience.csv`.** Runs on Andrew's `airline_weather` (all US flights).

| column | type |
|---|---|
| carrier | text |
| region | text (state) |
| volume_quartile | int |
| flight_count | int |
| avg_delay_min | dec |
| delay_volatility_score | dec |
| resilience_rank | int |

Filters: airline ✓.

**Modified version (Ray's 2): `data/q5m_airline_delay_causes.csv`.** Runs on `cs3200_aviation`.

| column | type |
|---|---|
| carrier_code | text |
| carrier_name | text |
| primary_hub_iata | text |
| total_flights | int |
| cancellation_rate_pct | dec |
| avg_dep_delay_min | dec |
| avg_carrier_delay_min | dec |
| avg_weather_delay_min | dec |
| avg_nas_delay_min | dec |
| avg_late_aircraft_delay_min | dec |
| avg_security_delay_min | dec |
| avg_total_breakdown_delay_min | dec |

Filters: airline ✓.

### Q6: Best routing between two cities ("Check my flight")

The final Q6 answers one pair at a time (`@origin`, `@dest`), so it can't power a lookup.

**All-pairs version: `data/q6_routes_all_pairs.csv`.** SQL: `sql/q6_routes_all_pairs.sql`. Runs on `cs3200_aviation`, uses the same ranking as the final Q6, and covers every city pair with an option (41,232 pairs from 324 airports; connections can be at any airport).

| column | type |
|---|---|
| origin_iata | text |
| dest_iata | text |
| route_type | text (`Nonstop` / `One stop`) |
| routing | text (e.g. `BOS -> ATL -> MIA`) |
| carrier_code | text |
| fewest_leg_flights | int |
| flying_time_min | int |
| total_avg_dep_delay_min | dec |
| trip_cancel_pct | dec |
| trip_on_time_pct | dec |
| delay_rank | int |
| cancel_rank | int |
| recommendation_score | int (lower = better) |

Filters: airport ✓ (origin/destination pickers), airline ✓.

---

## Not a CSV
- **Schema diagram:** drawn from `create_tables.sql` (the 9-table `cs3200_aviation` schema). It's marked connected once the team confirms that schema is final.
