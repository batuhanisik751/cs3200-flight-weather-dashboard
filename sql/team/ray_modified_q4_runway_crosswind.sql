-- Ray's Query 4: Runway wind and crosswind exposure across hub airports
-- Copied from Ray's "Modified Queries" tab / Database Setup/5_modified_queries.sql (2026-11-30).
-- Export the result grid as data/q4m_runway_crosswind.csv

USE cs3200_aviation;
WITH runway_headings AS (
    SELECT
        r.runway_id,
        r.airport_id,
        r.runway_designator,
        r.length_ft,
        r.width_ft,
        r.surface_type,
        CASE
            WHEN CAST(SUBSTRING(REGEXP_REPLACE(TRIM(r.runway_designator), '[^0-9]', ''), 1, 2) AS UNSIGNED) BETWEEN 1 AND 36
            THEN CAST(SUBSTRING(REGEXP_REPLACE(TRIM(r.runway_designator), '[^0-9]', ''), 1, 2) AS UNSIGNED) * 10
            ELSE NULL
        END AS rwy_deg
    FROM runways r
),
wind_exposure AS (
    SELECT
        a.iata_code,
        a.airport_name,
        rh.runway_designator,
        rh.length_ft,
        rh.surface_type,
        wm.wind_speed_knots,
        wm.wind_gust_knots,
        wm.wind_direction_deg,
        rh.rwy_deg,
        CASE
            WHEN rh.rwy_deg IS NOT NULL AND wm.wind_direction_deg IS NOT NULL AND wm.wind_speed_knots IS NOT NULL
            THEN ROUND(
                wm.wind_speed_knots * ABS(SIN(RADIANS(
                    CASE
                        WHEN ABS(CAST(wm.wind_direction_deg AS SIGNED) - CAST(rh.rwy_deg AS SIGNED)) > 180
                        THEN 360 - ABS(CAST(wm.wind_direction_deg AS SIGNED) - CAST(rh.rwy_deg AS SIGNED))
                        ELSE ABS(CAST(wm.wind_direction_deg AS SIGNED) - CAST(rh.rwy_deg AS SIGNED))
                    END
                ))),
                2
            )
        END AS crosswind_knots
    FROM runway_headings rh
    JOIN airports a
        ON rh.airport_id = a.airport_id
    JOIN weather_stations ws
        ON a.airport_id = ws.airport_id
    JOIN weather_metrics wm
        ON ws.station_id = wm.station_id
    WHERE wm.wind_speed_knots IS NOT NULL
)
SELECT
    iata_code,
    airport_name,
    runway_designator,
    length_ft,
    surface_type,
    COUNT(*) AS observed_wind_hours,
    ROUND(AVG(wind_speed_knots), 2) AS avg_wind_knots,
    ROUND(MAX(COALESCE(wind_gust_knots, wind_speed_knots)), 2) AS peak_wind_or_gust_knots,
    ROUND(AVG(crosswind_knots), 2) AS avg_crosswind_knots,
    ROUND(MAX(crosswind_knots), 2) AS max_crosswind_knots,
    SUM(CASE WHEN crosswind_knots >= 15 THEN 1 ELSE 0 END) AS hours_crosswind_ge_15kt
FROM wind_exposure
GROUP BY
    iata_code,
    airport_name,
    runway_designator,
    length_ft,
    surface_type
ORDER BY max_crosswind_knots DESC, avg_crosswind_knots DESC;

