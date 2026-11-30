-- Ray's Query 2: Airline delay attribution and hub reliability
-- Copied from Ray's "Modified Queries" tab / Database Setup/5_modified_queries.sql (2026-11-30).
-- Export the result grid as data/q5m_airline_delay_causes.csv

USE cs3200_aviation;
SELECT
    al.carrier_code,
    al.carrier_name,
    COALESCE(hub.iata_code, 'Multi/Unassigned') AS primary_hub_iata,
    COUNT(*) AS total_flights,
    ROUND(AVG(CASE WHEN f.cancelled_flag THEN 1.0 ELSE 0.0 END) * 100, 2) AS cancellation_rate_pct,
    ROUND(AVG(
        CASE
            WHEN f.actual_departure_utc IS NOT NULL AND f.scheduled_departure_utc IS NOT NULL
            THEN GREATEST(0, TIMESTAMPDIFF(MINUTE, f.scheduled_departure_utc, f.actual_departure_utc))
        END
    ), 1) AS avg_dep_delay_min,
    ROUND(AVG(fdb.carrier_delay_min), 2) AS avg_carrier_delay_min,
    ROUND(AVG(fdb.weather_delay_min), 2) AS avg_weather_delay_min,
    ROUND(AVG(fdb.nas_delay_min), 2) AS avg_nas_delay_min,
    ROUND(AVG(fdb.late_aircraft_delay_min), 2) AS avg_late_aircraft_delay_min,
    ROUND(AVG(fdb.security_delay_min), 2) AS avg_security_delay_min,
    ROUND(AVG(
        fdb.carrier_delay_min + fdb.weather_delay_min + fdb.nas_delay_min +
        fdb.late_aircraft_delay_min + fdb.security_delay_min
    ), 2) AS avg_total_breakdown_delay_min
FROM flights f
JOIN airlines al
    ON f.carrier_code = al.carrier_code
LEFT JOIN airports hub
    ON al.hub_airport_id = hub.airport_id
LEFT JOIN flight_delays_breakdown fdb
    ON f.flight_id = fdb.flight_id
GROUP BY
    al.carrier_code,
    al.carrier_name,
    COALESCE(hub.iata_code, 'Multi/Unassigned')
ORDER BY avg_total_breakdown_delay_min DESC, total_flights DESC;

