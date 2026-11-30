-- Query 2: Airports Most Affected by Adverse Weather (Ben, Tab 1 of the project doc)
-- Copied from the doc on 2026-11-30. Runs on Ben's `flight_weather` database
-- (his "DB Builder" script: flights departing the 10 hubs, times converted to UTC).
-- Export the result grid as data/q2_airports_adverse_weather.csv
--
-- Question: Which airports see the largest increase in departure delays and
-- cancellation rates during adverse weather compared to their own fair-weather baseline?

USE flight_weather;

-- Step 1: each weather reading's validity window.
-- A reading is "in effect" from its timestamp until the next reading at that
-- station, capped at 2 hours so stale readings are not used.
DROP TABLE IF EXISTS weather_intervals;
CREATE TABLE weather_intervals (
    station_id         VARCHAR(20) NOT NULL,
    valid_from         DATETIME    NOT NULL,
    valid_to           DATETIME    NOT NULL,
    condition_category VARCHAR(30) NOT NULL,
    visibility_miles   DECIMAL(4,2),
    PRIMARY KEY (station_id, valid_from)
);

INSERT INTO weather_intervals
SELECT
    station_id,
    timestamp_utc,
    LEAST(
        COALESCE(LEAD(timestamp_utc) OVER (PARTITION BY station_id ORDER BY timestamp_utc),
                 timestamp_utc + INTERVAL 2 HOUR),
        timestamp_utc + INTERVAL 2 HOUR
    ),
    condition_category,
    visibility_miles
FROM weather_metrics;

-- Step 2: the query
WITH FlightWeather AS (
    SELECT
        f.flight_id,
        fr.origin_iata,
        f.cancelled_flag,
        -- Delay only exists for flights that actually departed
        CASE
            WHEN f.cancelled_flag = FALSE
                THEN TIMESTAMPDIFF(MINUTE, f.scheduled_departure_utc, f.actual_departure_utc)
        END AS dep_delay_min,
        CASE
            WHEN wm.condition_category IN ('Snow', 'Freezing Rain', 'Thunderstorm', 'Fog')
                 OR wm.visibility_miles < 3.0
                THEN 'Adverse'
            ELSE 'Fair'
        END AS weather_type
    FROM flights f
    JOIN flight_routes fr    ON f.route_id = fr.route_id
    JOIN weather_stations ws ON fr.origin_iata = ws.airport_iata
    -- Weather reading in effect at scheduled departure
    JOIN weather_intervals wm
      ON wm.station_id = ws.station_id
     AND wm.valid_from <= f.scheduled_departure_utc
     AND wm.valid_from > f.scheduled_departure_utc - INTERVAL 2 HOUR
     AND wm.valid_to > f.scheduled_departure_utc
),
AirportImpact AS (
    SELECT
        origin_iata,
        COUNT(CASE WHEN weather_type = 'Fair' THEN 1 END)               AS fair_flights,
        COUNT(CASE WHEN weather_type = 'Adverse' THEN 1 END)            AS adverse_flights,
        AVG(CASE WHEN weather_type = 'Fair' THEN dep_delay_min END)     AS fair_avg_delay,
        AVG(CASE WHEN weather_type = 'Adverse' THEN dep_delay_min END)  AS adverse_avg_delay,
        AVG(CASE WHEN weather_type = 'Fair'
                 THEN CASE WHEN cancelled_flag = TRUE THEN 100.0 ELSE 0 END END) AS fair_cancel_pct,
        AVG(CASE WHEN weather_type = 'Adverse'
                 THEN CASE WHEN cancelled_flag = TRUE THEN 100.0 ELSE 0 END END) AS adverse_cancel_pct
    FROM FlightWeather
    GROUP BY origin_iata
    HAVING COUNT(CASE WHEN weather_type = 'Adverse' THEN 1 END) >= 30
),
Ranked AS (
    SELECT
        ai.*,
        adverse_avg_delay - fair_avg_delay   AS delay_increase_min,
        adverse_cancel_pct - fair_cancel_pct AS cancel_increase_pts,
        RANK() OVER (ORDER BY adverse_avg_delay - fair_avg_delay DESC)   AS delay_rank,
        RANK() OVER (ORDER BY adverse_cancel_pct - fair_cancel_pct DESC) AS cancel_rank
    FROM AirportImpact ai
)
SELECT
    a.iata_code,
    a.airport_name,
    r.adverse_flights,
    ROUND(r.fair_avg_delay, 1)       AS fair_avg_delay_min,
    ROUND(r.adverse_avg_delay, 1)    AS adverse_avg_delay_min,
    ROUND(r.delay_increase_min, 1)   AS delay_increase_min,
    ROUND(r.fair_cancel_pct, 2)      AS fair_cancel_pct,
    ROUND(r.adverse_cancel_pct, 2)   AS adverse_cancel_pct,
    ROUND(r.cancel_increase_pts, 2)  AS cancel_increase_pct_pts,
    r.delay_rank,
    r.cancel_rank,
    r.delay_rank + r.cancel_rank     AS overall_impact_score   -- lower = worse affected
FROM Ranked r
JOIN airports a ON r.origin_iata = a.iata_code
ORDER BY overall_impact_score ASC, cancel_increase_pct_pts DESC;
