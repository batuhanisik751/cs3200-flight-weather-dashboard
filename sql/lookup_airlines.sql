-- Dashboard: airline list for the filter bar and "Check my flight"
-- Only airlines that actually flew a hub-to-hub flight in January.
-- Database: cs3200_aviation
-- Export the result grid as data/lookup_airlines.csv

USE cs3200_aviation;

SELECT
    al.carrier_code,
    al.carrier_name
FROM airlines al
WHERE EXISTS (SELECT 1 FROM flights f WHERE f.carrier_code = al.carrier_code)
ORDER BY al.carrier_name;
