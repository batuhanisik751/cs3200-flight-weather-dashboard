#!/usr/bin/env bash
# Run the dashboard queries against your MySQL server and write their results to data/*.csv.
#
# Usage:  ./scripts/export-results.sh [-h host] [-P port] [-u user] [only-this.csv ...]
#   ./scripts/export-results.sh                         # every query, root@127.0.0.1:3306
#   ./scripts/export-results.sh -P 3408 q3_tail_rotation.csv
#
# It asks for your MySQL password once. The password is kept only in a temporary
# option file (readable by you alone) that is deleted when the script ends; it never
# appears on the command line or in the repo.
# Queries whose database you don't have loaded are skipped with a warning.
set -euo pipefail

HOST=127.0.0.1
PORT=3306
USER_NAME=root
while getopts "h:P:u:" opt; do
  case $opt in
    h) HOST=$OPTARG ;;
    P) PORT=$OPTARG ;;
    u) USER_NAME=$OPTARG ;;
    *) echo "usage: $0 [-h host] [-P port] [-u user] [file.csv ...]" >&2; exit 1 ;;
  esac
done
shift $((OPTIND - 1))

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MYSQL="$(command -v mysql || true)"
[ -z "$MYSQL" ] && [ -x /usr/local/mysql/bin/mysql ] && MYSQL=/usr/local/mysql/bin/mysql
if [ -z "$MYSQL" ]; then
  echo "Can't find the mysql client. Install it or add /usr/local/mysql/bin to your PATH." >&2
  exit 1
fi

# csv name | sql file  (keep in sync with src/lib/contract.ts)
JOBS="
headline_daily.csv|sql/headline_numbers.sql
timeline_cancellations.csv|sql/timeline_cancellations.sql
lookup_airports.csv|sql/lookup_airports.sql
lookup_airlines.csv|sql/lookup_airlines.sql
q4_crosswind_bands.csv|sql/q4_crosswind_bands.sql
q6_routes_all_pairs.csv|sql/q6_routes_all_pairs.sql
q1_interstate_shock.csv|sql/team/q1_conner_interstate_shock.sql
q2_airports_adverse_weather.csv|sql/team/q2_ben_airports_adverse_weather.sql
q3_tail_rotation.csv|sql/team/q3_tail_rotation.sql
q5_carrier_resilience.csv|sql/team/q5_andrew_carrier_resilience.sql
q2m_weather_conditions.csv|sql/team/ray_modified_q1_weather_conditions.sql
q5m_airline_delay_causes.csv|sql/team/ray_modified_q2_airline_delay_causes.sql
q1m_hub_routes.csv|sql/team/ray_modified_q3_hub_routes.sql
q4m_runway_crosswind.csv|sql/team/ray_modified_q4_runway_crosswind.sql
q3m_turnaround.csv|sql/team/ray_modified_q5_turnaround.sql
"

read -r -s -p "MySQL password for ${USER_NAME}@${HOST}:${PORT} (empty for none): " PASS
echo
OPTFILE="$(mktemp)"
chmod 600 "$OPTFILE"
trap 'rm -f "$OPTFILE"' EXIT
{
  echo "[client]"
  echo "host=$HOST"
  echo "port=$PORT"
  echo "user=$USER_NAME"
  [ -n "$PASS" ] && printf 'password="%s"\n' "${PASS//\"/\\\"}"
} > "$OPTFILE"
unset PASS

mkdir -p "$ROOT/data"
ok=0
skipped=0
while IFS='|' read -r CSV SQL; do
  [ -z "$CSV" ] && continue
  if [ "$#" -gt 0 ] && ! printf '%s\n' "$@" | grep -qx "$CSV"; then continue; fi
  OUT="$ROOT/data/$CSV"
  TMP="$(mktemp)"
  if "$MYSQL" --defaults-extra-file="$OPTFILE" --local-infile=0 --batch --raw < "$ROOT/$SQL" > "$TMP" 2> "$TMP.err"; then
    # mysql --batch prints tab-separated rows with NULL for missing values; convert to CSV.
    python3 -I -c '
import csv, sys
w = csv.writer(open(sys.argv[2], "w", newline=""))
for line in open(sys.argv[1], encoding="utf-8"):
    w.writerow(["" if c == "NULL" else c for c in line.rstrip("\n").split("\t")])
' "$TMP" "$OUT"
    rows=$(($(wc -l < "$OUT") - 1))
    echo "  wrote data/$CSV ($rows rows)"
    ok=$((ok + 1))
  else
    echo "  skipped data/$CSV: $(head -1 "$TMP.err")"
    skipped=$((skipped + 1))
  fi
  rm -f "$TMP" "$TMP.err"
done <<< "$JOBS"

echo "Done: $ok written, $skipped skipped. Check the files, then git add data/ && git commit && git push."
