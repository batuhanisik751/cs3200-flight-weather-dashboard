-- Ray's Query 3: Interstate hub route performance, taxi-out time and delay severity
-- Copied from Ray's "Modified Queries" tab / Database Setup/5_modified_queries.sql (2026-11-30).
-- Export the result grid as data/q1m_hub_routes.csv

USE cs3200_aviation;
SELECT
    orig.iata_code AS origin_iata,
    orig_st.state_code AS origin_state,
    dest.iata_code AS dest_iata,
    dest_st.state_code AS dest_state,
    fr.distance_miles,
    fr.typical_air_time_min,
    COUNT(*) AS total_flights,
    ROUND(AVG(CASE WHEN f.cancelled_flag THEN 1.0 ELSE 0.0 END) * 100, 2) AS cancellation_rate_pct,
    ROUND(AVG(f.taxi_out_minutes), 1) AS avg_taxi_out_min,
    ROUND(AVG(
        CASE
            WHEN f.actual_departure_utc IS NOT NULL AND f.scheduled_departure_utc IS NOT NULL
            THEN GREATEST(0, TIMESTAMPDIFF(MINUTE, f.scheduled_departure_utc, f.actual_departure_utc))
        END
    ), 1) AS avg_dep_delay_min,
    ROUND(AVG(
        fdb.carrier_delay_min + fdb.weather_delay_min + fdb.nas_delay_min +
        fdb.late_aircraft_delay_min + fdb.security_delay_min
    ), 2) AS avg_total_breakdown_delay_min
FROM flights f
JOIN flight_routes fr
    ON f.route_id = fr.route_id
JOIN airports orig
    ON fr.origin_airport_id = orig.airport_id
JOIN states orig_st
    ON orig.state_code = orig_st.state_code
JOIN airports dest
    ON fr.dest_airport_id = dest.airport_id
JOIN states dest_st
    ON dest.state_code = dest_st.state_code
LEFT JOIN flight_delays_breakdown fdb
    ON f.flight_id = fdb.flight_id
WHERE orig.state_code <> dest.state_code
GROUP BY
    fr.route_id,
    orig.iata_code,
    orig_st.state_code,
    dest.iata_code,
    dest_st.state_code,
    fr.distance_miles,
    fr.typical_air_time_min
ORDER BY total_flights DESC, avg_total_breakdown_delay_min DESC;

