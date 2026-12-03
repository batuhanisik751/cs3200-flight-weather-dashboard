-- Dashboard: airport list for the filter bar and "Check my flight"
-- Database: cs3200_aviation (every airport with a January 2026 flight)
-- Export the result grid as data/lookup_airports.csv

USE cs3200_aviation;

SELECT
    a.iata_code,
    a.airport_name,
    a.city,
    a.state_code,
    a.latitude,
    a.longitude
FROM airports a
ORDER BY a.iata_code;
