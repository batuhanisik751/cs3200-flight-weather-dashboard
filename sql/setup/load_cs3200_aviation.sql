-- Load Ray's cs3200_aviation database from the team Drive's "Database Setup" folder.
--
-- Run it with scripts/build-database.sh, which creates the database, runs Ray's
-- create_tables.sql (the 9 empty tables) and then this file, from inside the
-- Database Setup folder so the file names below resolve.
--
-- Checked against the result screenshots in the team doc: Ray's Modified Queries
-- 2, 3, 4 and 5 give the same numbers on this rebuild. Query 1 is within about 1%
-- per weather condition, because the rule Ray used to group weather codes into
-- conditions isn't written down; the CASE in step 6 is the closest match found.
--
-- Raw files used (all in Database Setup):
--   states.csv, airports.csv, runways.csv     -> loaded as they are
--   T_ONTIME_REPORTING.csv  (BTS, Jan 2026)   -> flights between the 10 hubs
--   NOAA_StationNamesIncluded.csv (NOAA LCD)  -> weather stations and readings

-- 1. Raw files into staging tables --------------------------------------------

DROP TABLE IF EXISTS stg_bts, stg_hub, stg_noaa;

-- BTS on-time data: one row per scheduled flight, all U.S. airports (544,003 rows).
CREATE TABLE stg_bts (
    row_no              INT AUTO_INCREMENT PRIMARY KEY,   -- file order, becomes flight_id
    fl_date             VARCHAR(30),   -- e.g. 1/1/2026 12:00:00 AM
    carrier             VARCHAR(3),
    tail_num            VARCHAR(10),
    fl_num              VARCHAR(6),
    origin              CHAR(3),
    dest                CHAR(3),
    crs_dep_time        VARCHAR(4),    -- local clock time as hhmm, e.g. 0941
    dep_time            VARCHAR(4),
    taxi_out            VARCHAR(10),
    taxi_in             VARCHAR(10),
    crs_arr_time        VARCHAR(4),
    arr_time            VARCHAR(4),
    cancelled           VARCHAR(5),    -- 0.00 / 1.00
    cancellation_code   VARCHAR(1),    -- A carrier, B weather, C NAS, D security
    diverted            VARCHAR(5),
    actual_elapsed      VARCHAR(10),
    distance            VARCHAR(10),
    carrier_delay       VARCHAR(10),   -- blank unless the flight arrived 15+ min late
    weather_delay       VARCHAR(10),
    nas_delay           VARCHAR(10),
    security_delay      VARCHAR(10),
    late_aircraft_delay VARCHAR(10)
);

LOAD DATA LOCAL INFILE 'T_ONTIME_REPORTING.csv'
INTO TABLE stg_bts
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
LINES TERMINATED BY '\r\n'
IGNORE 1 LINES
(fl_date, carrier, tail_num, fl_num, @origin_airport_id, origin, @origin_city, @origin_state,
 @dest_airport_id, dest, @dest_city, @dest_state, crs_dep_time, dep_time, @dep_delay, taxi_out, taxi_in,
 crs_arr_time, arr_time, @arr_delay, cancelled, cancellation_code, diverted, @crs_elapsed, actual_elapsed,
 distance, carrier_delay, weather_delay, nas_delay, security_delay, late_aircraft_delay);

-- NOAA Local Climatological Data for the 10 hub stations (87 columns; only the
-- ones the schema needs are kept).
CREATE TABLE stg_noaa (
    row_no       INT AUTO_INCREMENT PRIMARY KEY,   -- file order, becomes weather_id
    station      VARCHAR(20),
    name         VARCHAR(100),
    latitude     VARCHAR(12),
    longitude    VARCHAR(12),
    elevation    VARCHAR(10),    -- metres
    obs_time     VARCHAR(25),    -- e.g. 2026-01-01T00:51:00 (local standard time)
    temp_f       VARCHAR(10),
    precip       VARCHAR(10),    -- inches, T = trace
    present_wx   VARCHAR(60),    -- e.g. |SN BR |
    sky          VARCHAR(80),    -- e.g. FEW:02 50 BKN:07 250
    visibility   VARCHAR(10),    -- miles
    wind_dir     VARCHAR(5),     -- degrees, VRB = variable
    wind_gust    VARCHAR(5),     -- mph
    wind_speed   VARCHAR(5)      -- mph
);

LOAD DATA LOCAL INFILE 'NOAA_StationNamesIncluded.csv'
INTO TABLE stg_noaa
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
LINES TERMINATED BY '\n'
IGNORE 1 LINES
(@c1,  @c2,  @c3,  @c4,  @c5,  @c6,  @c7,  @c8,  @c9,  @c10, @c11, @c12, @c13, @c14, @c15,
 @c16, @c17, @c18, @c19, @c20, @c21, @c22, @c23, @c24, @c25, @c26, @c27, @c28, @c29, @c30,
 @c31, @c32, @c33, @c34, @c35, @c36, @c37, @c38, @c39, @c40, @c41, @c42, @c43, @c44, @c45,
 @c46, @c47, @c48, @c49, @c50, @c51, @c52, @c53, @c54, @c55, @c56, @c57, @c58, @c59, @c60,
 @c61, @c62, @c63, @c64, @c65, @c66, @c67, @c68, @c69, @c70, @c71, @c72, @c73, @c74, @c75,
 @c76, @c77, @c78, @c79, @c80, @c81, @c82, @c83, @c84, @c85, @c86, @c87)
SET station    = @c1,  name       = @c2,  latitude  = @c3,  longitude = @c4,
    elevation  = @c5,  obs_time   = @c6,  temp_f    = @c37, precip    = @c38,
    present_wx = @c39, sky        = @c44, visibility = @c46,
    wind_dir   = @c48, wind_gust  = @c49, wind_speed = @c50;

-- 2. Reference tables, straight from their CSVs ---------------------------------

LOAD DATA LOCAL INFILE 'states.csv'
INTO TABLE states
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
LINES TERMINATED BY '\r\n'
IGNORE 1 LINES
(state_code, state_name, region, faa_region);

LOAD DATA LOCAL INFILE 'airports.csv'
INTO TABLE airports
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
LINES TERMINATED BY '\r\n'
IGNORE 1 LINES
(airport_id, iata_code, icao_code, city, airport_name, state_code, latitude, longitude, elevation_ft);

LOAD DATA LOCAL INFILE 'runways.csv'
INTO TABLE runways
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
LINES TERMINATED BY '\r\n'
IGNORE 1 LINES
(runway_id, airport_id, @iata_code, runway_designator, length_ft, width_ft, surface_type);

-- 3. Airlines -------------------------------------------------------------------
-- The BTS file has carrier codes only. Names are BTS's official carrier names, as
-- they appear in Ray's Query 2 results. No airline is assigned a hub.

INSERT INTO airlines (carrier_code, carrier_name, hub_airport_id) VALUES
    ('AA', 'American Airlines Inc.', NULL),
    ('AS', 'Alaska Airlines Inc.',   NULL),
    ('B6', 'JetBlue Airways',        NULL),
    ('DL', 'Delta Air Lines Inc.',   NULL),
    ('F9', 'Frontier Airlines Inc.', NULL),
    ('MQ', 'Envoy Air',              NULL),
    ('NK', 'Spirit Air Lines',       NULL),
    ('OH', 'PSA Airlines Inc.',      NULL),
    ('OO', 'SkyWest Airlines Inc.',  NULL),
    ('UA', 'United Air Lines Inc.',  NULL),
    ('WN', 'Southwest Airlines Co.', NULL),
    ('YX', 'Republic Airline',       NULL);

-- 4. Flights between the 10 hubs --------------------------------------------------
-- Joining to airports twice keeps only hub-to-hub flights (34,049 of 544,003).

CREATE TABLE stg_hub AS
SELECT b.*,
       o.airport_id AS origin_id,
       d.airport_id AS dest_id,
       DATE(STR_TO_DATE(b.fl_date, '%c/%e/%Y %r')) AS flight_date
FROM stg_bts b
JOIN airports o ON o.iata_code = b.origin
JOIN airports d ON d.iata_code = b.dest;

-- One route per origin -> destination pair (90). typical_air_time_min is the
-- average actual gate-to-gate time in January.
INSERT INTO flight_routes (route_id, origin_airport_id, dest_airport_id, distance_miles, typical_air_time_min)
SELECT ROW_NUMBER() OVER (ORDER BY origin_id, dest_id),
       origin_id,
       dest_id,
       ROUND(MAX(distance + 0)),
       ROUND(AVG(NULLIF(actual_elapsed, '')))
FROM stg_hub
GROUP BY origin_id, dest_id;

-- Times are "flight date + local clock time", as in Ray's build (the columns are
-- named _utc but hold local time). A time after midnight therefore lands on the
-- flight date, not the next day; the dashboard SQL corrects for this.
INSERT INTO flights (flight_id, flight_date, carrier_code, tail_number, flight_number, route_id,
                     scheduled_departure_utc, actual_departure_utc,
                     scheduled_arrival_utc, actual_arrival_utc,
                     taxi_out_minutes, taxi_in_minutes, cancelled_flag, cancellation_code, diverted_flag)
SELECT h.row_no,
       h.flight_date,
       h.carrier,
       NULLIF(h.tail_num, ''),
       h.fl_num,
       r.route_id,
       TIMESTAMP(h.flight_date) + INTERVAL (NULLIF(h.crs_dep_time, '') DIV 100) HOUR + INTERVAL (NULLIF(h.crs_dep_time, '') MOD 100) MINUTE,
       TIMESTAMP(h.flight_date) + INTERVAL (NULLIF(h.dep_time, '')     DIV 100) HOUR + INTERVAL (NULLIF(h.dep_time, '')     MOD 100) MINUTE,
       TIMESTAMP(h.flight_date) + INTERVAL (NULLIF(h.crs_arr_time, '') DIV 100) HOUR + INTERVAL (NULLIF(h.crs_arr_time, '') MOD 100) MINUTE,
       TIMESTAMP(h.flight_date) + INTERVAL (NULLIF(h.arr_time, '')     DIV 100) HOUR + INTERVAL (NULLIF(h.arr_time, '')     MOD 100) MINUTE,
       ROUND(NULLIF(h.taxi_out, '')),
       ROUND(NULLIF(h.taxi_in, '')),
       h.cancelled = 1,
       NULLIF(h.cancellation_code, ''),
       h.diverted = 1
FROM stg_hub h
JOIN flight_routes r
  ON r.origin_airport_id = h.origin_id
 AND r.dest_airport_id   = h.dest_id;

-- Every flight gets a row; BTS leaves the causes blank when a flight wasn't 15+
-- minutes late (or was cancelled), and those are stored as 0.
INSERT INTO flight_delays_breakdown (flight_id, carrier_delay_min, weather_delay_min, nas_delay_min,
                                     security_delay_min, late_aircraft_delay_min)
SELECT row_no,
       ROUND(COALESCE(NULLIF(carrier_delay, ''), 0)),
       ROUND(COALESCE(NULLIF(weather_delay, ''), 0)),
       ROUND(COALESCE(NULLIF(nas_delay, ''), 0)),
       ROUND(COALESCE(NULLIF(security_delay, ''), 0)),
       ROUND(COALESCE(NULLIF(late_aircraft_delay, ''), 0))
FROM stg_hub;

-- 5. Weather stations: each NOAA station belongs to the nearest hub airport ------

INSERT INTO weather_stations (station_id, airport_id, station_name, elevation_m)
SELECT s.station,
       (SELECT a.airport_id
        FROM airports a
        ORDER BY ST_Distance_Sphere(POINT(a.longitude, a.latitude), POINT(s.longitude, s.latitude))
        LIMIT 1),
       s.name,
       s.elevation
FROM (SELECT station,
             MAX(name)             AS name,
             MAX(elevation + 0)    AS elevation,
             MAX(latitude + 0)     AS latitude,
             MAX(longitude + 0)    AS longitude
      FROM stg_noaa
      GROUP BY station) s;

-- 6. Weather readings ---------------------------------------------------------------
-- Every report with a wind reading (hourly FM-15, special FM-16 and synoptic FM-12;
-- the daily and monthly summaries have none). Wind mph -> knots, temperature F -> C,
-- trace precipitation -> 0, variable wind direction (VRB) -> NULL.

INSERT INTO weather_metrics (weather_id, station_id, timestamp_utc, temperature_c,
                             wind_speed_knots, wind_gust_knots, wind_direction_deg,
                             visibility_miles, precipitation_inches, condition_category)
SELECT row_no,
       station,
       STR_TO_DATE(obs_time, '%Y-%m-%dT%H:%i:%s'),
       ROUND((NULLIF(temp_f, '') - 32) * 5 / 9, 1),
       ROUND(wind_speed * 0.868976, 2),
       ROUND(NULLIF(wind_gust, '') * 0.868976, 2),
       IF(wind_dir REGEXP '^[0-9]+$', wind_dir, NULL),
       NULLIF(visibility, ''),
       IF(precip = 'T', 0, NULLIF(precip, '')),
       CASE
           WHEN present_wx REGEXP 'FZ|PL'                          THEN 'Freezing Rain'  -- freezing rain/drizzle, ice pellets
           WHEN present_wx LIKE '%TS%'                             THEN 'Thunderstorm'
           WHEN present_wx LIKE '%SN%'                             THEN 'Snow'
           WHEN present_wx REGEXP 'RA|DZ'                          THEN 'Rain'           -- rain, drizzle
           WHEN present_wx REGEXP 'FG|BR|FU'
             OR NULLIF(visibility, '') < 3                         THEN 'Fog'            -- fog, mist, smoke, or under 3 miles
           WHEN sky REGEXP 'BKN|OVC'                               THEN 'Cloudy'         -- broken or overcast layer
           ELSE 'Clear'
       END
FROM stg_noaa
WHERE wind_speed <> '';

-- 7. Clean up ------------------------------------------------------------------------

DROP TABLE stg_bts, stg_hub, stg_noaa;

SELECT 'states' AS table_name, COUNT(*) AS row_count FROM states
UNION ALL SELECT 'airports', COUNT(*) FROM airports
UNION ALL SELECT 'runways', COUNT(*) FROM runways
UNION ALL SELECT 'airlines', COUNT(*) FROM airlines
UNION ALL SELECT 'flight_routes', COUNT(*) FROM flight_routes
UNION ALL SELECT 'weather_stations', COUNT(*) FROM weather_stations
UNION ALL SELECT 'weather_metrics', COUNT(*) FROM weather_metrics
UNION ALL SELECT 'flights', COUNT(*) FROM flights
UNION ALL SELECT 'flight_delays_breakdown', COUNT(*) FROM flight_delays_breakdown;
