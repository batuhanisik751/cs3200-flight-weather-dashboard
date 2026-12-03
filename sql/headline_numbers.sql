-- Dashboard: headline numbers (and the data behind the filter bar)
-- Each flight is counted at both ends: once for the airport it left from
-- (side = 'dep') and once for the airport it flew to (side = 'arr'), one row per
-- day, airport, side and airline. The dashboard adds up the 'dep' rows for all
-- airports, or both sides of the airport the viewer picks, so any date range,
-- airline or airport totals correctly without counting a flight twice.
-- Database: cs3200_aviation (every January 2026 flight).
-- Export the result grid as data/headline_daily.csv

USE cs3200_aviation;

WITH flight_stats AS (
    SELECT
        f.flight_date,
        f.carrier_code,
        fr.origin_iata,
        fr.dest_iata,
        f.cancelled_flag,
        f.cancellation_code,
        f.dep_delay_min,                                          -- NULL when the flight didn't leave
        COALESCE(fdb.weather_delay_min, 0)                        AS weather_delay_min,
        COALESCE(fdb.carrier_delay_min, 0) + COALESCE(fdb.weather_delay_min, 0)
            + COALESCE(fdb.nas_delay_min, 0) + COALESCE(fdb.security_delay_min, 0)
            + COALESCE(fdb.late_aircraft_delay_min, 0)            AS all_causes_delay_min
    FROM flights f
    JOIN flight_routes fr                 ON f.route_id = fr.route_id
    LEFT JOIN flight_delays_breakdown fdb ON f.flight_id = fdb.flight_id
),
by_airport AS (
    SELECT flight_date, origin_iata AS airport_iata, 'dep' AS side, carrier_code,
           cancelled_flag, cancellation_code, dep_delay_min, weather_delay_min, all_causes_delay_min
    FROM flight_stats
    UNION ALL
    SELECT flight_date, dest_iata, 'arr', carrier_code,
           cancelled_flag, cancellation_code, dep_delay_min, weather_delay_min, all_causes_delay_min
    FROM flight_stats
)
SELECT
    flight_date,
    airport_iata,
    side,
    carrier_code,
    COUNT(*)                                                      AS flights,
    SUM(cancelled_flag)                                           AS cancelled,
    SUM(CASE WHEN cancellation_code = 'B' THEN 1 ELSE 0 END)      AS weather_cancelled,
    SUM(dep_delay_min IS NOT NULL)                                AS departed,
    SUM(CASE WHEN dep_delay_min >= 15 THEN 1 ELSE 0 END)          AS departed_15_plus_late,
    COALESCE(SUM(GREATEST(0, dep_delay_min)), 0)                  AS total_dep_delay_min,   -- early = 0
    SUM(weather_delay_min)                                        AS weather_delay_min,
    SUM(all_causes_delay_min)                                     AS all_causes_delay_min
FROM by_airport
GROUP BY flight_date, airport_iata, side, carrier_code
ORDER BY flight_date, airport_iata, side, carrier_code;
