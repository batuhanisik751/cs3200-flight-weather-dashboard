# Weather vs. the Schedule — CS 3200 flight-weather dashboard

The website for our CS 3200 (Databases) team project, **"Historical Analysis of Weather Impacts on Flight Operations."** It shows how January 2026 weather disrupted U.S. flights, using the team's SQL queries on all 544,410 January flights in the team's database, with NOAA weather and runway data for ten hub airports (BOS, JFK, ORD, ATL, DFW, DEN, MIA, LAX, SFO, SEA).

- **Due:** Mon Dec 7, 2026 · **Project Fair:** Dec 8 and Dec 11
- **Live site:** https://cs3200-flight-weather-dashboard.vercel.app · sample-data preview: https://cs3200-flight-weather-dashboard.vercel.app/?demo=1
- **Design (Figma):** https://www.figma.com/design/9VRuaBbvMpYCBGhqTZaXed · design screenshots in [docs/design/](docs/design/)
- **Live site screenshots:** [docs/screenshots/](docs/screenshots/) (desktop and phone with sample data, plus the site as it is today)
- **Data contract** (exact CSV file names and columns): [docs/data-contract.md](docs/data-contract.md)

![The live site with sample data](docs/screenshots/site-desktop-sample-data.png)

---

## Data connection status

Tick a box when its CSV is in `data/` and the panel shows a green **Connected** badge on the live site. All 10 are connected.

- [x] Headline numbers (`data/headline_daily.csv`)
- [x] Q1 (`data/q1_interstate_shock.csv`, or `data/q1m_hub_routes.csv` for Ray's version)
- [x] Q2 (`data/q2_airports_adverse_weather.csv`, or `data/q2m_weather_conditions.csv`)
- [x] Q3 (`data/q3_tail_rotation.csv`, or `data/q3m_turnaround.csv`)
- [x] Q4 crosswind bands (`data/q4_crosswind_bands.csv`, or `data/q4m_runway_crosswind.csv`)
- [x] Q5 (`data/q5_carrier_resilience.csv`, or `data/q5m_airline_delay_causes.csv`)
- [x] Q6 / Check my flight, every city pair (`data/q6_routes_all_pairs.csv`)
- [x] January cancellations timeline (`data/timeline_cancellations.csv`)
- [x] Filter lists: airlines and airports (`data/lookup_airlines.csv`, `data/lookup_airports.csv`)
- [x] Schema diagram (set `SCHEMA_CONFIRMED = true` in `src/lib/contract.ts` once the team confirms `create_tables.sql` is final)

The site counts these itself: the top bar and footer say "N of 10 data sources connected".

---

## What's on the page

| Section | What it shows | Data it reads |
|---|---|---|
| Headline numbers | Flights, % cancelled, average minutes late, share of delay caused by weather, worst weather day | `headline_daily.csv` |
| Filter bar | Date range, airline, airport. Each filter applies only to views whose CSV has that column; other panels say "doesn't apply" | — |
| January timeline | Cancellations per day, stacked by cause. "By hub" switches to one small chart per hub (or the airport picked in the filter bar) | `timeline_cancellations.csv` |
| Q1–Q6 panels | Same layout for every query: question, key number, chart, one-line takeaway, "Who uses this" (travelers and industry), "Show the SQL" | one CSV per panel |
| Check my flight | Pick any two airports (and optionally an airline); ranks every nonstop and one-stop option by its January record | `q6_routes_all_pairs.csv` |
| How we built it | Data sources, cleaning steps, the 9-table schema, limitations, team | — |

Every panel shows one of four states:

| Badge | Meaning |
|---|---|
| Connected (green) | The CSV is in `data/` and matches the contract |
| Not connected (gray) | The CSV isn't in `data/` yet. The panel says which file it's waiting for |
| Column error (red) | The CSV is there but a required column is missing or a value isn't a number/date. The panel names the column |
| Sample data (yellow) | Demo mode only (`?demo=1`). Made-up numbers for layout review |

---

## How data gets onto the site

The team's database is a local MySQL server that Vercel can't reach, so the site never queries MySQL live. Instead:

1. Someone runs a query in MySQL Workbench.
2. They export the result grid as a CSV with the agreed file name.
3. They put the CSV in `data/` and push to GitHub.
4. Vercel rebuilds the site automatically (about a minute) and the panel switches to **Connected**.

The CSVs are read and checked at build time (`src/lib/load-data.ts` → `src/lib/csv.ts`). Raw datasets (the BTS and NOAA files) are never committed — only the small result CSVs.

### Load the database on your computer

Every dashboard query runs on the shared `cs3200_aviation` database. Download the team's final dump from the Drive's **FINAL SUBMISSION FOLDER** and load it:

```bash
mysql -u root -p < ~/Downloads/"CS3200 Aviation Project"/"FINAL SUBMISSION FOLDER"/cs3200_aviation_group8_dump_final.sql
```

That creates `cs3200_aviation` with all 544,410 January flights (about 10 seconds; it replaces the tables if the database already exists). Then `./scripts/export-results.sh` writes every dashboard CSV into `data/`. The CSVs in `data/` now come from this dump, and the final queries' results match it.

`scripts/build-database.sh` builds the earlier hub-to-hub version of the database from the Drive's **Database Setup** folder (34,049 flights). The site no longer uses it.

### Step by step: connect one query's results

1. **Find the file name and SQL.** Open [docs/data-contract.md](docs/data-contract.md) and find the panel. It lists the SQL file, the CSV name (for example `data/q2_airports_adverse_weather.csv`) and the exact columns.
2. **Run the query in MySQL Workbench.** Open the SQL file from `sql/` (or `sql/team/`) in Workbench, make sure the `USE <database>;` line matches the database you loaded, and run it. The result grid appears at the bottom.
3. **Export the result grid.** In the result grid toolbar, click the **Export recordset to an external file** button (the disk icon). Choose **CSV**, keep the default comma separator, and save it with the exact file name from step 1.
4. **Check the header row.** Open the CSV in a text editor. The first line must contain every column from the contract, spelled the same way (order doesn't matter, extra columns are ignored). Don't open and re-save it in Excel; Excel can change dates and numbers.
5. **Add it to the repo.** Copy the CSV into the `data/` folder of this repo.
6. **Check it locally (optional but quick).** Run `npm run dev` and open http://localhost:3000. The panel should show **Connected**. If it shows **Column error**, the message names the column to fix.
7. **Commit and push.**
   ```bash
   git add data/q2_airports_adverse_weather.csv
   git commit -m "Connect Q2 results"
   git push
   ```
8. **Wait for Vercel** to finish the deploy (GitHub shows a check on the commit), then reload the live site.
9. **Tick the box** for that data source in the checklist above.
10. **Write the takeaway.** In `src/queries/registry.tsx`, set that query's `takeaway` to one sentence about what the real results show (until then the panel says "Takeaway to be written once the results are final").

### Export all results at once (optional)

If the `mysql` command-line client can reach your server, `scripts/export-results.sh` runs the dashboard queries and writes the CSVs into `data/` for you. It asks for your MySQL password once and keeps it only in a temporary file (readable by you alone) that's deleted when the script ends. Queries whose database you don't have loaded are skipped with a warning.

```bash
./scripts/export-results.sh                                # every query, root@127.0.0.1:3306
./scripts/export-results.sh -P 3408 q3_tail_rotation.csv   # one file, another port
```

Note: Ben's Q2 file rebuilds its `weather_intervals` helper table each time it runs (that's part of his query).

---

## Which query versions the site shows

The team has two versions of most queries: the ones each person wrote in **Tab 1** of the project doc, and Ray's rewrites in the **Modified Queries** tab (they run on Ray's shared `cs3200_aviation` database). Ray renumbered his: his 1 rewrites the original Q2, 2 → Q5, 3 → Q1, 4 → Q4, 5 → Q3. The team chose the Modified Queries (Nov 30), since the individual queries each need their author's own database. The site supports both.

| Slot | Shown now (`ACTIVE`) | Alternative |
|---|---|---|
| Q1 | `q1-modified` — Ray's 3: interstate route performance | `q1-tab1` — Conner: knock-on delays on interstate routes (`flight_wx`) |
| Q2 | `q2-modified` — Ray's 1: impact of each weather condition | `q2-tab1` — Ben: airports most affected by adverse weather (`flight_weather`) |
| Q3 | `q3-tab1` — Batuhan & Ashley: tail rotation delays (Query 5 in the final queries, all flights in `cs3200_aviation`) | `q3-modified` — Ray's 5: turnaround carry-over |
| Q4 | `q4-bands` — Ray's 4 math, grouped into crosswind bands | `q4-modified` — Ray's 4 as written |
| Q5 | `q5-modified` — Ray's 2: delay causes by airline | `q5-tab1` — Andrew: airline resilience (`airline_weather`) |
| Q6 | `q6-allpairs` — every city pair at once (powers Check my flight) | — |

**To switch a slot:** edit one line in `ACTIVE` at the top of `src/queries/registry.tsx` (for example `q2: "q2-modified"`), add that version's CSV to `data/`, and push. The panel layout stays the same.

---

## Run it locally

Requirements: Node.js 20 or newer (22 recommended) and npm.

```bash
git clone https://github.com/batuhanisik751/cs3200-flight-weather-dashboard.git
cd cs3200-flight-weather-dashboard
npm install
npm run dev
```

Then open:

- http://localhost:3000 — the real site (panels without a CSV say "Not connected")
- http://localhost:3000/?demo=1 — the same page with made-up sample data

Other commands:

| Command | What it does |
|---|---|
| `npm run build` | Production build, the same one Vercel runs. Fails if the code has type errors |
| `npm start` | Serves the production build |
| `npm test` | Runs the tests (CSV parsing and contract checks, filters) |
| `npm run lint` | ESLint |

Demo mode can also be forced for a whole deployment with the environment variable `NEXT_PUBLIC_DEMO=1` (don't set it on the real site).

---

## Deploys

- The repo is private on GitHub: `batuhanisik751/cs3200-flight-weather-dashboard`.
- Vercel is linked to the repo. **Every push to `main` deploys the live site**; pushes to other branches get their own preview URL.
- Vercel runs `npm run build`. If the build fails (for example a type error), the live site keeps the last good version and GitHub shows a red check on the commit.
- CSVs in `data/` are read during the build, so a new CSV shows up as soon as its deploy finishes.

---

## The SQL

| File | What it is |
|---|---|
| `sql/headline_numbers.sql` | Headline numbers and the filter data: one row per day × airport × side (leaving or flying to) × airline |
| `sql/timeline_cancellations.sql` | Cancellations per day × departure airport × airline, split by cause code |
| `sql/lookup_airports.sql`, `sql/lookup_airlines.sql` | Lists for the filter bar and Check my flight |
| `sql/q4_crosswind_bands.sql` | Ray's Q4 crosswind math, grouped into 0–10 / 10–15 / 15–20 / 20+ knot bands |
| `sql/q6_routes_all_pairs.sql` | Q6 rewritten to rank every city pair at once (the final Q6 answers one pair at a time) |
| `sql/team/` | Copies of each teammate's query from the project doc, shown under "Show the SQL" |
| `sql/setup/load_cs3200_aviation.sql` | Loads the Drive's Database Setup CSVs into the 9 tables (the earlier hub-to-hub build, run by `scripts/build-database.sh`) |

The files in `sql/` (not `sql/team/`) run on Ray's `cs3200_aviation` database and were tested on the team's final dump (544,410 flights; Check my flight covers 41,232 city pairs from 324 airports). For BOS → MIA, Check my flight lists the same options, delays, cancellation rates and scores as the final Query 6.

**Time fix:** in `cs3200_aviation`, actual times are stored as "flight date + clock time", so a flight that left after midnight looks almost a day early. The final dump's `flights.dep_delay_min` column has the missing day added back, and `headline_numbers.sql` and `q6_routes_all_pairs.sql` use it. Queries that work the delay out from the timestamps don't, so their delay averages run slightly low.

---

## Project structure

```
data/                  CSV results (one per panel)
docs/data-contract.md  File names, columns and types for every CSV
docs/design/           Figma screenshots
scripts/               export-results.sh (bulk export), build-database.sh (earlier hub-to-hub build)
sql/                   Dashboard SQL (runs on cs3200_aviation)
sql/setup/             Load script for the earlier hub-to-hub build
sql/team/              Teammates' queries, copied from the project doc
src/app/               Next.js page, layout, global styles and design tokens
src/components/        Panels, charts, timeline, Check my flight, How we built it
src/demo/              Sample data for ?demo=1
src/lib/               Data contract, CSV parser, build-time loader, filters, formatting
src/queries/registry.tsx  Every query version: titles, blurbs, charts, and which version is ACTIVE
```

Tech: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, IBM Plex Sans/Mono, hand-written SVG charts (so the charts match the Figma design exactly, including 4px rounded bar ends and direct labels), Vitest.

---

## Known limitations (also shown on the site)

- One winter month only: January 2026.
- Weather and runway data only for the 10 hubs, so the weather and crosswind panels cover those airports.
- Times are local airport time, even where columns are named `_utc`.
- Delay causes are what airlines reported to BTS.

## Open questions

- Team roles in "How we built it" are a draft (`src/components/HowWeBuilt.tsx`). Confirm before the fair.

## Team

Andrew Fang · Ashley Lopez · Ben Cohen · Cevdet Batuhan Isik · Conner Gelinas · Daniel Wong · Ray Zheng
