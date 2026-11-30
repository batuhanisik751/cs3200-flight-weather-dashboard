-- Dashboard: headline numbers (and the data behind the filter bar)
-- One row per day, route and airline, so the dashboard can total any
-- date range, airline or airport the viewer picks.
-- Database: cs3200_aviation (Ray's shared schema, hub-to-hub flights only).
-- Export the result grid as data/headline_daily.csv

USE cs3200_aviation;

WITH flight_delay AS (
    SELECT
        f.flight_id,
        f.flight_date,
        f.carrier_code,
        f.route_id,
        f.cancelled_flag,
        f.cancellation_code,
        -- Actual times were loaded as "flight date + clock time", so a flight that
        -- left after midnight looks almost a day early. No flight leaves 3+ hours
        -- early, so anything that early gets the missing day added back.
        CASE
            WHEN f.actual_departure_utc IS NULL THEN NULL
            WHEN TIMESTAMPDIFF(MINUTE, f.scheduled_departure_utc, f.actual_departure_utc) < -180
                THEN TIMESTAMPDIFF(MINUTE, f.scheduled_departure_utc, f.actual_departure_utc) + 1440
            ELSE TIMESTAMPDIFF(MINUTE, f.scheduled_departure_utc, f.actual_departure_utc)
        END AS dep_delay_min
    FROM flights f
)
SELECT
    fd.flight_date,
    orig.iata_code                                                AS origin_iata,
    dest.iata_code                                                AS dest_iata,
    fd.carrier_code,
    COUNT(*)                                                      AS flights,
    SUM(fd.cancelled_flag)                                        AS cancelled,
    SUM(CASE WHEN fd.cancellation_code = 'B' THEN 1 ELSE 0 END)   AS weather_cancelled,
    SUM(fd.dep_delay_min IS NOT NULL)                             AS departed,
    SUM(CASE WHEN fd.dep_delay_min >= 15 THEN 1 ELSE 0 END)       AS departed_15_plus_late,
    COALESCE(SUM(GREATEST(0, fd.dep_delay_min)), 0)               AS total_dep_delay_min,   -- early = 0
    SUM(COALESCE(fdb.weather_delay_min, 0))                       AS weather_delay_min,
    SUM(COALESCE(fdb.carrier_delay_min, 0) + COALESCE(fdb.weather_delay_min, 0)
        + COALESCE(fdb.nas_delay_min, 0) + COALESCE(fdb.security_delay_min, 0)
        + COALESCE(fdb.late_aircraft_delay_min, 0))               AS all_causes_delay_min
FROM flight_delay fd
JOIN flight_routes fr               ON fd.route_id = fr.route_id
JOIN airports orig                  ON fr.origin_airport_id = orig.airport_id
JOIN airports dest                  ON fr.dest_airport_id = dest.airport_id
LEFT JOIN flight_delays_breakdown fdb ON fd.flight_id = fdb.flight_id
GROUP BY fd.flight_date, orig.iata_code, dest.iata_code, fd.carrier_code
ORDER BY fd.flight_date, orig.iata_code, dest.iata_code, fd.carrier_code;
