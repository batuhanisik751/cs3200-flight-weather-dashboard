// CSV parsing and validation against the data contract. Pure functions, no I/O,
// so they can be unit-tested and used at build time.
import type { Cell, ColumnType, DatasetResult, Row } from "./contract";

/** Split CSV text into rows of raw string cells. Handles quotes, "" escapes, CRLF and a BOM. */
export function parseCsvText(text: string): string[][] {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  // Drop blank lines (e.g. a trailing newline).
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ""));
}

const NULLISH = new Set(["", "null", "\\n"]);

/** Convert one raw cell to its contract type. Returns undefined when the value doesn't fit the type. */
export function convertCell(raw: string, type: ColumnType): Cell | undefined {
  const v = raw.trim();
  if (NULLISH.has(v.toLowerCase())) return null;
  switch (type) {
    case "text":
      return v;
    case "int":
    case "dec": {
      const n = Number(v.replace(/,/g, ""));
      if (!Number.isFinite(n)) return undefined;
      return type === "int" ? Math.round(n) : n;
    }
    case "date": {
      // Workbench exports DATE as YYYY-MM-DD; accept a trailing time too.
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
      if (m) return `${m[1]}-${m[2]}-${m[3]}`;
      // Also accept M/D/YYYY (Excel re-saves).
      const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(v);
      if (us) return `${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}`;
      return undefined;
    }
  }
}

/**
 * Parse CSV text and check it against the expected columns.
 * Column names are matched ignoring case and surrounding spaces; extra columns are ignored.
 */
export function parseDataset(text: string, columns: Record<string, ColumnType>, fileName: string): DatasetResult {
  const table = parseCsvText(text);
  if (table.length === 0) return { status: "error", message: `${fileName} is empty.` };
  const header = table[0].map((h) => h.trim().toLowerCase());
  const expected = Object.keys(columns);
  const missing = expected.filter((c) => !header.includes(c.toLowerCase()));
  if (missing.length > 0) {
    const list = missing.join(", ");
    return {
      status: "error",
      message: `${fileName} is missing the column${missing.length > 1 ? "s" : ""} ${list}.`,
    };
  }
  const index = Object.fromEntries(expected.map((c) => [c, header.indexOf(c.toLowerCase())]));
  const rows: Row[] = [];
  for (let r = 1; r < table.length; r++) {
    const raw = table[r];
    const row: Row = {};
    for (const c of expected) {
      const value = convertCell(raw[index[c]] ?? "", columns[c]);
      if (value === undefined) {
        return {
          status: "error",
          message: `${fileName}, line ${r + 1}: "${raw[index[c]]}" in column ${c} isn't a valid ${columns[c] === "date" ? "date" : "number"}.`,
        };
      }
      row[c] = value;
    }
    rows.push(row);
  }
  if (rows.length === 0) return { status: "error", message: `${fileName} has a header but no rows.` };
  return { status: "connected", rows };
}
