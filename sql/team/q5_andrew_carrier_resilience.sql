-- Query 5: Carrier Weather Resilience Ranking by Flight Volume Quartile (Andrew, Tab 1 of the project doc)
-- Copied from the doc on 2026-11-30. Runs on Andrew's `airline_weather` database
-- (one flights table loaded from BTS_Jan2026_Query5_cleaned.csv; his import script is in the doc).
-- Export the result grid as data/q5_carrier_resilience.csv
--
-- Question: When normalized by regional operations during winter weather advisories,
-- which carriers maintain the lowest arrival delay variance?

USE airline_weather;

WITH WeatherDays AS (
    SELECT DISTINCT FlightDate, Dest
    FROM flights
    WHERE WeatherDelay > 0
),
CarrierPerformance AS (
    SELECT
        f.Reporting_Airline        AS carrier,
        f.DestState                AS region,
        COUNT(*)                   AS flight_count,
        AVG(f.ArrDelay)            AS avg_delay,
        STDDEV_SAMP(f.ArrDelay)    AS delay_volatility
    FROM flights f
    JOIN WeatherDays w
      ON f.FlightDate = w.FlightDate
     AND f.Dest = w.Dest
    WHERE f.Cancelled = 0
      AND f.Diverted = 0
      AND f.ArrDelay IS NOT NULL
    GROUP BY f.Reporting_Airline, f.DestState
    HAVING COUNT(*) >= 30
),
Quartiles AS (
    SELECT *,
           NTILE(4) OVER (
               PARTITION BY region
               ORDER BY flight_count
           ) AS volume_quartile
    FROM CarrierPerformance
)
SELECT
    carrier,
    region,
    volume_quartile,
    flight_count,
    ROUND(avg_delay, 1)          AS avg_delay_min,
    ROUND(delay_volatility, 2)   AS delay_volatility_score,
    DENSE_RANK() OVER (
        PARTITION BY region, volume_quartile
        ORDER BY delay_volatility
    ) AS resilience_rank
FROM Quartiles
ORDER BY region, volume_quartile, resilience_rank;
