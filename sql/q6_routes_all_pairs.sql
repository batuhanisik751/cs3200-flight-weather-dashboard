-- Dashboard version of Query 6 (best routing between two cities), for "Check my flight"
-- Same idea as the Query 6 in the team doc, but it answers every hub pair at
-- once (no @origin / @dest settings), so the dashboard can look any pair up.
-- Differences from the doc's version:
--   * Runs on cs3200_aviation (hub-to-hub flights), so connections go through hubs.
--   * Flying time = the route's typical_air_time_min (no scheduled elapsed time
--     is stored in this schema). Layover time is still not counted.
--   * Adds trip_on_time_pct: share of departures less than 15 min late
--     (for one-stop trips, both legs).
-- Database: cs3200_aviation
-- Export the result grid as data/q6_routes_all_pairs.csv

USE cs3200_aviation;

SET @max_time_ratio = 1.5;  -- drop routings 50%+ slower than the fastest option

WITH flight_delay AS (
    SELECT
        f.route_id,
        f.carrier_code,
        f.cancelled_flag,
        -- same after-midnight fix as headline_numbers.sql
        CASE
            WHEN f.actual_departure_utc IS NULL THEN NULL
            WHEN TIMESTAMPDIFF(MINUTE, f.scheduled_departure_utc, f.actual_departure_utc) < -180
                THEN TIMESTAMPDIFF(MINUTE, f.scheduled_departure_utc, f.actual_departure_utc) + 1440
            ELSE TIMESTAMPDIFF(MINUTE, f.scheduled_departure_utc, f.actual_departure_utc)
        END AS dep_delay_min
    FROM flights f
),
LegStats AS (
    -- Track record of every airline on every leg (min. 20 scheduled flights)
    SELECT
        fr.origin_airport_id,
        fr.dest_airport_id,
        fd.carrier_code,
        COUNT(*)                                                     AS flights,
        AVG(CASE WHEN fd.cancelled_flag THEN 1.0 ELSE 0 END)         AS cancel_rate,
        AVG(fd.dep_delay_min)                                        AS avg_delay,      -- cancelled = NULL, skipped
        AVG(CASE WHEN fd.dep_delay_min < 15 THEN 1.0
                 WHEN fd.dep_delay_min >= 15 THEN 0 END)             AS on_time_rate,
        MAX(fr.typical_air_time_min)                                 AS air_time_min
    FROM flight_delay fd
    JOIN flight_routes fr ON fd.route_id = fr.route_id
    GROUP BY fr.origin_airport_id, fr.dest_airport_id, fd.carrier_code
    HAVING COUNT(*) >= 20
),
RouteOptions AS (
    -- Nonstop
    SELECT
        l.origin_airport_id                  AS origin_id,
        l.dest_airport_id                    AS dest_id,
        'Nonstop'                            AS route_type,
        CONCAT(o.iata_code, ' -> ', d.iata_code) AS routing,
        l.carrier_code,
        l.flights                            AS fewest_leg_flights,
        l.avg_delay                          AS total_avg_delay,
        l.cancel_rate                        AS trip_cancel_rate,
        l.on_time_rate                       AS trip_on_time_rate,
        l.air_time_min                       AS total_air_time
    FROM LegStats l
    JOIN airports o ON l.origin_airport_id = o.airport_id
    JOIN airports d ON l.dest_airport_id = d.airport_id
    UNION ALL
    -- One stop, same airline on both legs
    SELECT
        l1.origin_airport_id,
        l2.dest_airport_id,
        'One stop',
        CONCAT(o.iata_code, ' -> ', m.iata_code, ' -> ', d.iata_code),
        l1.carrier_code,
        LEAST(l1.flights, l2.flights),
        l1.avg_delay + l2.avg_delay,
        1 - (1 - l1.cancel_rate) * (1 - l2.cancel_rate),   -- trip fails if either leg is cancelled
        l1.on_time_rate * l2.on_time_rate,
        l1.air_time_min + l2.air_time_min
    FROM LegStats l1
    JOIN LegStats l2
      ON l2.origin_airport_id = l1.dest_airport_id
     AND l2.carrier_code = l1.carrier_code
     AND l2.dest_airport_id <> l1.origin_airport_id
    JOIN airports o ON l1.origin_airport_id = o.airport_id
    JOIN airports m ON l1.dest_airport_id = m.airport_id
    JOIN airports d ON l2.dest_airport_id = d.airport_id
),
TimeFiltered AS (
    SELECT *
    FROM (
        SELECT ro.*, MIN(total_air_time) OVER (PARTITION BY origin_id, dest_id) AS fastest_time
        FROM RouteOptions ro
    ) t
    WHERE total_air_time <= fastest_time * @max_time_ratio
),
Ranked AS (
    SELECT
        tf.*,
        RANK() OVER (PARTITION BY origin_id, dest_id ORDER BY total_avg_delay ASC)  AS delay_rank,
        RANK() OVER (PARTITION BY origin_id, dest_id ORDER BY trip_cancel_rate ASC) AS cancel_rank
    FROM TimeFiltered tf
)
SELECT
    o.iata_code                          AS origin_iata,
    d.iata_code                          AS dest_iata,
    r.route_type,
    r.routing,
    r.carrier_code,
    r.fewest_leg_flights,
    ROUND(r.total_air_time)              AS flying_time_min,
    ROUND(r.total_avg_delay, 1)          AS total_avg_dep_delay_min,
    ROUND(r.trip_cancel_rate * 100, 1)   AS trip_cancel_pct,
    ROUND(r.trip_on_time_rate * 100, 1)  AS trip_on_time_pct,
    r.delay_rank,
    r.cancel_rank,
    r.delay_rank + r.cancel_rank         AS recommendation_score   -- lower = better
FROM Ranked r
JOIN airports o ON r.origin_id = o.airport_id
JOIN airports d ON r.dest_id = d.airport_id
ORDER BY o.iata_code, d.iata_code,
         recommendation_score ASC,              -- best score first, nonstop or not
         trip_on_time_pct DESC,                 -- ties: higher on-time rate,
         trip_cancel_pct ASC,                   --       then fewer cancellations,
         (r.route_type = 'Nonstop') DESC,       --       then nonstop first,
         r.total_avg_delay ASC;                 --       then lower delay
