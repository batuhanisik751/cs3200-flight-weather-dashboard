-- Query 3: Multi-Leg Tail Rotation Delay Accumulation (window function)
-- Question: When a plane's first flight of the day (scheduled before 10 a.m.)
-- is held up 45+ minutes by weather, how late do its later flights leave,
-- compared with days when its first flight had no weather delay?
-- ROW_NUMBER numbers each plane's flights in order of scheduled departure.
-- Weather delay = minutes the airline attributed to weather (BTS WeatherDelay).
-- Data: BTS On-Time Performance, January 2026. Times are local airport time.
-- Same query as Query 5 in the team's 6_final_queries.sql. Runs on cs3200_aviation with all
-- January flights loaded (add_missing_flights.sql, then fill_dep_delay.sql).
-- Export the result grid as data/q3_tail_rotation.csv

USE cs3200_aviation;

WITH TailFlightSequence AS (
    SELECT
        f.tail_number,
        f.flight_date,
        f.scheduled_departure_utc,
        TIMESTAMPDIFF(MINUTE, f.scheduled_departure_utc, f.actual_departure_utc) AS dep_delay_min,
        fdb.weather_delay_min,
        ROW_NUMBER() OVER (
            PARTITION BY f.tail_number, f.flight_date
            ORDER BY f.scheduled_departure_utc, f.actual_departure_utc
        ) AS leg_of_day
    FROM flights f
    JOIN flight_delays_breakdown fdb ON f.flight_id = fdb.flight_id
    WHERE f.cancelled_flag = FALSE AND f.tail_number IS NOT NULL
),
MorningFirstFlights AS (
    SELECT
        tail_number,
        flight_date,
        CASE
            WHEN weather_delay_min >= 45 THEN 'Weather delay 45+ min on 1st flight'
            WHEN weather_delay_min IS NULL OR weather_delay_min = 0 THEN 'No weather delay on 1st flight'
        END AS day_type                          -- 1-44 min weather delays fit neither group
    FROM TailFlightSequence
    WHERE leg_of_day = 1
      AND HOUR(scheduled_departure_utc) < 10     -- first flight scheduled before 10am
)
SELECT
    w.day_type,
    t.leg_of_day,
    COUNT(*)                     AS planes,
    ROUND(AVG(t.dep_delay_min), 1) AS avg_dep_delay_min,
    MAX(t.dep_delay_min)         AS worst_dep_delay_min
FROM MorningFirstFlights w
JOIN TailFlightSequence t
  ON t.tail_number = w.tail_number
 AND t.flight_date = w.flight_date
WHERE t.leg_of_day <= 6                          -- first 6 flights of the day
  AND w.day_type IS NOT NULL
GROUP BY w.day_type, t.leg_of_day
ORDER BY w.day_type DESC, t.leg_of_day;          -- weather days first, then normal days
