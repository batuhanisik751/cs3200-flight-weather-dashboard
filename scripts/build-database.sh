#!/usr/bin/env bash
# Build Ray's cs3200_aviation database on your MySQL server from the team Drive's
# "Database Setup" folder (create_tables.sql + the raw CSVs).
#
# Usage:  ./scripts/build-database.sh [-h host] [-P port] [-u user] [-r] "<path to Database Setup>"
#   ./scripts/build-database.sh ~/Downloads/"CS3200 Aviation Project"/"Database Setup"
#   -r  replace: drop an existing cs3200_aviation first (otherwise the script stops if it exists)
#
# It asks for your MySQL password once and keeps it only in a temporary option file
# (readable by you alone) that is deleted when the script ends.
# LOAD DATA LOCAL needs the server's local_infile setting on; if it's off, the script
# turns it on for the build and turns it back off afterwards.
set -euo pipefail

HOST=127.0.0.1
PORT=3306
USER_NAME=root
REPLACE=0
while getopts "h:P:u:r" opt; do
  case $opt in
    h) HOST=$OPTARG ;;
    P) PORT=$OPTARG ;;
    u) USER_NAME=$OPTARG ;;
    r) REPLACE=1 ;;
    *) echo "usage: $0 [-h host] [-P port] [-u user] [-r] \"<path to Database Setup>\"" >&2; exit 1 ;;
  esac
done
shift $((OPTIND - 1))
if [ "$#" -ne 1 ]; then
  echo "usage: $0 [-h host] [-P port] [-u user] [-r] \"<path to Database Setup>\"" >&2
  exit 1
fi
SETUP="$(cd "$1" && pwd)"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOAD_SQL="$ROOT/sql/setup/load_cs3200_aviation.sql"
MYSQL="$(command -v mysql || true)"
[ -z "$MYSQL" ] && [ -x /usr/local/mysql/bin/mysql ] && MYSQL=/usr/local/mysql/bin/mysql
if [ -z "$MYSQL" ]; then
  echo "Can't find the mysql client. Install it or add /usr/local/mysql/bin to your PATH." >&2
  exit 1
fi

missing=0
for f in create_tables.sql states.csv airports.csv runways.csv T_ONTIME_REPORTING.csv NOAA_StationNamesIncluded.csv; do
  if [ ! -f "$SETUP/$f" ]; then echo "Missing $f in $SETUP" >&2; missing=1; fi
done
[ "$missing" -eq 1 ] && exit 1

read -r -s -p "MySQL password for ${USER_NAME}@${HOST}:${PORT} (empty for none): " PASS
echo
OPTFILE="$(mktemp)"
chmod 600 "$OPTFILE"
RESTORE_INFILE=0
cleanup() {
  if [ "$RESTORE_INFILE" -eq 1 ]; then
    "$MYSQL" --defaults-extra-file="$OPTFILE" -e "SET GLOBAL local_infile = 0" || true
  fi
  rm -f "$OPTFILE"
}
trap cleanup EXIT
{
  echo "[client]"
  echo "host=$HOST"
  echo "port=$PORT"
  echo "user=$USER_NAME"
  [ -n "$PASS" ] && printf 'password="%s"\n' "${PASS//\"/\\\"}"
} > "$OPTFILE"
unset PASS
sql() { "$MYSQL" --defaults-extra-file="$OPTFILE" "$@"; }

EXISTS="$(sql -N -B -e "SHOW DATABASES LIKE 'cs3200_aviation'")"
if [ -n "$EXISTS" ] && [ "$REPLACE" -ne 1 ]; then
  echo "cs3200_aviation already exists on ${HOST}:${PORT}. Nothing was changed." >&2
  echo "To drop it and build it again from the CSVs, rerun with -r." >&2
  exit 1
fi

if [ "$(sql -N -B -e "SELECT @@GLOBAL.local_infile")" != "1" ]; then
  echo "Turning on local_infile for the build..."
  sql -e "SET GLOBAL local_infile = 1"
  RESTORE_INFILE=1
fi

echo "Creating cs3200_aviation and its 9 tables (create_tables.sql)..."
sql -e "DROP DATABASE IF EXISTS cs3200_aviation; CREATE DATABASE cs3200_aviation;"
cd "$SETUP"
sql cs3200_aviation < create_tables.sql
echo "Loading the CSVs (takes about 10 seconds)..."
sql --local-infile=1 --table cs3200_aviation < "$LOAD_SQL"
echo "Done. Next: ./scripts/export-results.sh to write the dashboard CSVs into data/."
