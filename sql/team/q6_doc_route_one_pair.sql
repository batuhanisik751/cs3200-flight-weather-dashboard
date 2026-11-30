-- Query 6: Best routing between two city pairs (Tab 1 of the project doc, unsigned)
-- Copied from the doc on 2026-11-30 for reference. The dashboard uses
-- sql/q6_routes_all_pairs.sql instead, which ranks every hub pair at once.
-- This version answers one pair at a time and expects a `flight_delays` build with
-- flight_routes.origin_iata / dest_iata and flights.dep_delay_min / scheduled_elapsed_min.

-- Route Recommendation (flight_delays database)
-- Ranks every nonstop and one-stop option between two airports by its
-- January 2026 record on departure delays and cancellations.
-- Any airport can be the origin, destination, or connection point.
-- Routings whose scheduled flying time is more than @max_time_ratio times
-- the fastest option are dropped (layover time is not known, so not counted).
-- Edit the settings below, then run the whole file.

USE flight_delays;

SET @origin = 'BOS';
SET @dest = 'MIA';
SET @max_time_ratio = 1.5;  -- 1.5 = drop routings 50%+ slower than the fastest

WITH LegStats AS (
    -- Track record of every airline on every leg (min. 20 scheduled flights)
    SELECT
        fr.origin_iata,
        fr.dest_iata,
        f.carrier_code,
        COUNT(*)                                               AS flights,
        AVG(CASE WHEN f.cancelled_flag = TRUE THEN 1.0 ELSE 0 END) AS cancel_rate,
        AVG(f.dep_delay_min)                                   AS avg_delay,   -- cancelled = NULL, skipped
        AVG(f.scheduled_elapsed_min)                           AS avg_sched_time
    FROM flights f
    JOIN flight_routes fr ON f.route_id = fr.route_id
    WHERE fr.origin_iata = @origin OR fr.dest_iata = @dest    -- only legs that can be part of a trip
    GROUP BY fr.origin_iata, fr.dest_iata, f.carrier_code
    HAVING COUNT(*) >= 20
),
RouteOptions AS (
    -- Nonstop
    SELECT
        'Nonstop'                                  AS route_type,
        CONCAT(origin_iata, ' -> ', dest_iata)     AS routing,
        carrier_code,
        flights                                    AS fewest_leg_flights,
        avg_delay                                  AS total_avg_delay,
        cancel_rate                                AS trip_cancel_rate,
        avg_sched_time                             AS total_sched_time
    FROM LegStats
    WHERE origin_iata = @origin AND dest_iata = @dest
    UNION ALL
    -- One stop, same airline on both legs
    SELECT
        'One stop',
        CONCAT(l1.origin_iata, ' -> ', l1.dest_iata, ' -> ', l2.dest_iata),
        l1.carrier_code,
        LEAST(l1.flights, l2.flights),
        l1.avg_delay + l2.avg_delay,
        1 - (1 - l1.cancel_rate) * (1 - l2.cancel_rate),     -- trip fails if either leg is cancelled
        l1.avg_sched_time + l2.avg_sched_time
    FROM LegStats l1
    JOIN LegStats l2
      ON l2.origin_iata = l1.dest_iata
     AND l2.carrier_code = l1.carrier_code
    WHERE l1.origin_iata = @origin
      AND l2.dest_iata = @dest
      AND l1.dest_iata <> @dest
),
TimeFiltered AS (
    -- Drop routings that take far longer than the fastest option
    SELECT *
    FROM (
        SELECT ro.*, MIN(total_sched_time) OVER () AS fastest_time
        FROM RouteOptions ro
    ) t
    WHERE total_sched_time <= fastest_time * @max_time_ratio
),
Ranked AS (
    SELECT
        tf.*,
        RANK() OVER (ORDER BY total_avg_delay ASC)  AS delay_rank,
        RANK() OVER (ORDER BY trip_cancel_rate ASC) AS cancel_rank
    FROM TimeFiltered tf
)
SELECT
    route_type,
    routing,
    carrier_code,
    fewest_leg_flights,
    ROUND(total_sched_time)          AS sched_flying_time_min,
    ROUND(total_avg_delay, 1)        AS total_avg_dep_delay_min,
    ROUND(trip_cancel_rate * 100, 1) AS trip_cancel_pct,
    delay_rank,
    cancel_rank,
    delay_rank + cancel_rank         AS recommendation_score   -- lower = better
FROM Ranked
ORDER BY (route_type = 'Nonstop') DESC,    -- nonstops first
         recommendation_score ASC,
         total_avg_delay ASC;              -- tiebreaker
