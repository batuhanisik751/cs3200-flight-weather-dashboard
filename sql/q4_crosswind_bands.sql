-- Dashboard add-on to Ray's Query 4: crosswind bands per runway
-- Uses the same runway-heading and crosswind math as Ray's Query 4
-- (heading = first two digits of the designator x 10,
--  crosswind = wind speed x |sin(wind direction - runway heading)|),
-- then counts weather observations in each band: 0-10, 10-15, 15-20, 20+ knots.
-- Observations with variable or missing wind direction are left out.
-- Database: cs3200_aviation
-- Export the result grid as data/q4_crosswind_bands.csv

USE cs3200_aviation;

WITH runway_headings AS (
    SELECT
        r.airport_id,
        r.runway_designator,
        CAST(SUBSTRING(REGEXP_REPLACE(TRIM(r.runway_designator), '[^0-9]', ''), 1, 2) AS SIGNED) * 10 AS rwy_deg
    FROM runways r
),
crosswind AS (
    SELECT
        a.iata_code,
        rh.runway_designator,
        wm.wind_speed_knots * ABS(SIN(RADIANS(CAST(wm.wind_direction_deg AS SIGNED) - rh.rwy_deg))) AS crosswind_knots
    FROM runway_headings rh
    JOIN airports a          ON rh.airport_id = a.airport_id
    JOIN weather_stations ws ON a.airport_id = ws.airport_id
    JOIN weather_metrics wm  ON ws.station_id = wm.station_id
    WHERE rh.rwy_deg BETWEEN 10 AND 360
      AND wm.wind_speed_knots IS NOT NULL
      AND wm.wind_direction_deg IS NOT NULL
)
SELECT
    iata_code,
    runway_designator,
    CASE
        WHEN crosswind_knots < 10 THEN '0-10'
        WHEN crosswind_knots < 15 THEN '10-15'
        WHEN crosswind_knots < 20 THEN '15-20'
        ELSE '20+'
    END        AS crosswind_band,
    COUNT(*)   AS observations
FROM crosswind
GROUP BY iata_code, runway_designator, crosswind_band
ORDER BY iata_code, runway_designator, crosswind_band;
