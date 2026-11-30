-- Query 1: Interstate Weather Shock Propagation (Conner, Tab 1 of the project doc)
-- Copied from the doc on 2026-11-30. This is Step 6 ("The answer") only.
-- Steps 0-5 in the doc build Conner's own `flight_wx` database first:
-- BTS flights for all US airports, an airport/time-zone lookup, and IEM ASOS
-- weather converted to UTC, summarised per station and UTC hour (wx_hourly).
-- Export the result grid as data/q1_interstate_shock.csv
--
-- calm arrival = every report at the destination during the UTC hour the flight
--                was scheduled to land had visibility > 8 mi AND wind < 15 kt
-- knock-on     = more than 15 minutes of LateAircraftDelay

USE flight_wx;

WITH calm_interstate AS (
    SELECT f.origin_state_name,
           f.dest_state_name,
           COALESCE(f.late_aircraft_min, 0) AS late_ac_min   -- NULL = no late-aircraft minutes
    FROM flights f
    JOIN airports a   ON a.iata = f.dest
    JOIN wx_hourly w  ON w.station = a.wx_station
                     AND w.hour_utc = f.arr_hour_utc
    WHERE f.cancelled = 0
      AND f.diverted = 0
      AND f.origin_state <> f.dest_state      -- interstate corridors only
      AND w.min_vsby_mi > 8                   -- calm: visibility above 8 miles
      AND w.max_wind_kt < 15                  -- calm: wind below 15 knots
)
SELECT origin_state_name                                                      AS origin_state,
       dest_state_name                                                        AS destination_state,
       COUNT(*)                                                               AS calm_arrivals,
       SUM(late_ac_min > 15)                                                  AS knockon_flights,
       ROUND(100 * AVG(late_ac_min > 15), 1)                                  AS pct_knockon,
       ROUND(AVG(CASE WHEN late_ac_min > 15 THEN late_ac_min END), 1)         AS avg_knockon_delay_min,
       ROUND(SUM(CASE WHEN late_ac_min > 15 THEN late_ac_min ELSE 0 END) / 60, 1) AS total_impact_hours
FROM calm_interstate
GROUP BY origin_state_name, dest_state_name
HAVING knockon_flights >= 25                  -- same minimum as the original query
ORDER BY avg_knockon_delay_min DESC           -- or: ORDER BY total_impact_hours DESC
LIMIT 10;
