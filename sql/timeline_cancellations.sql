-- Dashboard: January timeline of cancellations
-- One row per day, departure airport and airline, split by BTS cancellation
-- code (A = carrier, B = weather, C = national air system, D = security).
-- Database: cs3200_aviation (every January 2026 flight).
-- Export the result grid as data/timeline_cancellations.csv

USE cs3200_aviation;

SELECT
    f.flight_date,
    orig.iata_code                                              AS origin_iata,
    f.carrier_code,
    COUNT(*)                                                    AS flights,
    SUM(f.cancelled_flag)                                       AS cancelled,
    SUM(CASE WHEN f.cancellation_code = 'A' THEN 1 ELSE 0 END)  AS cancelled_carrier,
    SUM(CASE WHEN f.cancellation_code = 'B' THEN 1 ELSE 0 END)  AS cancelled_weather,
    SUM(CASE WHEN f.cancellation_code = 'C' THEN 1 ELSE 0 END)  AS cancelled_nas,
    SUM(CASE WHEN f.cancellation_code = 'D' THEN 1 ELSE 0 END)  AS cancelled_security
FROM flights f
JOIN flight_routes fr ON f.route_id = fr.route_id
JOIN airports orig    ON fr.origin_airport_id = orig.airport_id
GROUP BY f.flight_date, orig.iata_code, f.carrier_code
ORDER BY f.flight_date, orig.iata_code, f.carrier_code;
