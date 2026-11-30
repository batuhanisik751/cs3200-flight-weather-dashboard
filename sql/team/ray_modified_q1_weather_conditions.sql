-- Ray's Query 1: Weather condition impact on departure delays, taxi-out time and cancellations
-- Copied from Ray's "Modified Queries" tab / Database Setup/5_modified_queries.sql (2026-11-30).
-- Export the result grid as data/q2m_weather_conditions.csv

USE cs3200_aviation;
WITH flight_weather AS (
    SELECT
        f.flight_id,
        f.route_id,
        f.scheduled_departure_utc,
        f.actual_departure_utc,
        f.scheduled_arrival_utc,
        f.actual_arrival_utc,
        f.taxi_out_minutes,
        f.cancelled_flag,
        fr.origin_airport_id,
        wm.condition_category,
        wm.visibility_miles,
        wm.wind_speed_knots,
        ROW_NUMBER() OVER (
            PARTITION BY f.flight_id
            ORDER BY ABS(TIMESTAMPDIFF(MINUTE, wm.timestamp_utc, COALESCE(f.scheduled_departure_utc, f.actual_departure_utc))) ASC
        ) AS rn
    FROM flights f
    JOIN flight_routes fr
        ON f.route_id = fr.route_id
    JOIN weather_stations ws
        ON fr.origin_airport_id = ws.airport_id
    JOIN weather_metrics wm
        ON ws.station_id = wm.station_id
       AND wm.timestamp_utc BETWEEN DATE_SUB(COALESCE(f.scheduled_departure_utc, f.actual_departure_utc), INTERVAL 90 MINUTE)
                                AND DATE_ADD(COALESCE(f.scheduled_departure_utc, f.actual_departure_utc), INTERVAL 90 MINUTE)
)
SELECT
    COALESCE(fw.condition_category, 'Unmatched') AS condition_category,
    COUNT(*) AS total_flights,
    ROUND(AVG(CASE WHEN fw.cancelled_flag THEN 1.0 ELSE 0.0 END) * 100, 2) AS cancellation_rate_pct,
    ROUND(AVG(fw.taxi_out_minutes), 1) AS avg_taxi_out_min,
    ROUND(AVG(
        CASE
            WHEN fw.actual_departure_utc IS NOT NULL AND fw.scheduled_departure_utc IS NOT NULL
            THEN GREATEST(0, TIMESTAMPDIFF(MINUTE, fw.scheduled_departure_utc, fw.actual_departure_utc))
        END
    ), 1) AS avg_dep_delay_min,
    ROUND(AVG(fdb.weather_delay_min), 2) AS avg_weather_delay_min,
    ROUND(AVG(fdb.nas_delay_min), 2) AS avg_nas_delay_min,
    ROUND(AVG(
        fdb.carrier_delay_min + fdb.weather_delay_min + fdb.nas_delay_min +
        fdb.security_delay_min + fdb.late_aircraft_delay_min
    ), 2) AS avg_total_breakdown_delay_min
FROM flight_weather fw
LEFT JOIN flight_delays_breakdown fdb
    ON fw.flight_id = fdb.flight_id
WHERE fw.rn = 1
GROUP BY COALESCE(fw.condition_category, 'Unmatched')
ORDER BY avg_weather_delay_min DESC, total_flights DESC;

