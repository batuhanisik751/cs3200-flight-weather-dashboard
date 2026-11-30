-- Ray's Query 5: Multi-leg aircraft rotation and turnaround delay carry-over
-- Copied from Ray's "Modified Queries" tab / Database Setup/5_modified_queries.sql (2026-11-30).
-- Export the result grid as data/q3m_turnaround.csv

USE cs3200_aviation;
WITH ordered_legs AS (
    SELECT
        f.flight_id,
        f.tail_number,
        f.carrier_code,
        f.flight_number,
        f.flight_date,
        orig.iata_code AS origin_iata,
        dest.iata_code AS dest_iata,
        f.scheduled_departure_utc,
        f.actual_departure_utc,
        f.scheduled_arrival_utc,
        f.actual_arrival_utc,
        f.cancelled_flag,
        fdb.late_aircraft_delay_min,
        LAG(f.flight_id) OVER (
            PARTITION BY f.tail_number
            ORDER BY COALESCE(f.scheduled_departure_utc, f.actual_departure_utc), f.flight_id
        ) AS prev_flight_id,
        LAG(orig.iata_code) OVER (
            PARTITION BY f.tail_number
            ORDER BY COALESCE(f.scheduled_departure_utc, f.actual_departure_utc), f.flight_id
        ) AS prev_origin_iata,
        LAG(dest.iata_code) OVER (
            PARTITION BY f.tail_number
            ORDER BY COALESCE(f.scheduled_departure_utc, f.actual_departure_utc), f.flight_id
        ) AS prev_dest_iata,
        LAG(f.actual_arrival_utc) OVER (
            PARTITION BY f.tail_number
            ORDER BY COALESCE(f.scheduled_departure_utc, f.actual_departure_utc), f.flight_id
        ) AS prev_actual_arrival_utc,
        LAG(f.scheduled_arrival_utc) OVER (
            PARTITION BY f.tail_number
            ORDER BY COALESCE(f.scheduled_departure_utc, f.actual_departure_utc), f.flight_id
        ) AS prev_scheduled_arrival_utc
    FROM flights f
    JOIN flight_routes fr
        ON f.route_id = fr.route_id
    JOIN airports orig
        ON fr.origin_airport_id = orig.airport_id
    JOIN airports dest
        ON fr.dest_airport_id = dest.airport_id
    LEFT JOIN flight_delays_breakdown fdb
        ON f.flight_id = fdb.flight_id
    WHERE f.tail_number IS NOT NULL
      AND f.tail_number <> ''
),
turnaround_legs AS (
    SELECT
        *,
        CASE
            WHEN prev_actual_arrival_utc IS NOT NULL AND scheduled_departure_utc IS NOT NULL
            THEN TIMESTAMPDIFF(MINUTE, prev_actual_arrival_utc, scheduled_departure_utc)
        END AS buffer_min_actual_prev_to_sched_curr,
        CASE
            WHEN prev_actual_arrival_utc IS NOT NULL AND actual_departure_utc IS NOT NULL
            THEN TIMESTAMPDIFF(MINUTE, prev_actual_arrival_utc, actual_departure_utc)
        END AS actual_turnaround_min,
        CASE
            WHEN actual_departure_utc IS NOT NULL AND scheduled_departure_utc IS NOT NULL
            THEN GREATEST(0, TIMESTAMPDIFF(MINUTE, scheduled_departure_utc, actual_departure_utc))
        END AS curr_dep_delay_min
    FROM ordered_legs
    WHERE prev_flight_id IS NOT NULL
)
SELECT
    carrier_code,
    origin_iata AS hub_iata,
    COUNT(*) AS connected_legs,
    ROUND(AVG(actual_turnaround_min), 1) AS avg_turnaround_min,
    ROUND(AVG(CASE WHEN buffer_min_actual_prev_to_sched_curr < 0 THEN 1.0 ELSE 0.0 END) * 100, 2) AS tight_or_negative_buffer_pct,
    ROUND(AVG(curr_dep_delay_min), 1) AS avg_curr_dep_delay_min,
    ROUND(AVG(late_aircraft_delay_min), 2) AS avg_late_aircraft_delay_min,
    ROUND(AVG(
        CASE
            WHEN buffer_min_actual_prev_to_sched_curr < 15 THEN curr_dep_delay_min
        END
    ), 1) AS avg_dep_delay_tight_turn_min,
    ROUND(AVG(
        CASE
            WHEN buffer_min_actual_prev_to_sched_curr >= 45 THEN curr_dep_delay_min
        END
    ), 1) AS avg_dep_delay_ample_turn_min
FROM turnaround_legs
WHERE actual_turnaround_min BETWEEN 10 AND 720
GROUP BY
    carrier_code,
    origin_iata
HAVING connected_legs >= 25
ORDER BY avg_late_aircraft_delay_min DESC, avg_curr_dep_delay_min DESC;