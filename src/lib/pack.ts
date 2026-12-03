// Compact form of the datasets for the trip from the server to the browser: the column
// names once, then one array of values per row, instead of repeating every column name
// on every row. With every January flight in the data, this keeps the page several times
// smaller. Pure functions, used by app/page.tsx (pack) and Dashboard (unpack).
import type { Cell, DatasetKey, DatasetResult, Row } from "./contract";

export type PackedResult =
  | { status: "connected"; columns: string[]; data: Cell[][] }
  | { status: "missing" }
  | { status: "error"; message: string };

export type PackedDatasets = Record<DatasetKey, PackedResult>;

export function packResult(result: DatasetResult): PackedResult {
  if (result.status !== "connected") return result;
  const columns = result.rows.length ? Object.keys(result.rows[0]) : [];
  return { status: "connected", columns, data: result.rows.map((row) => columns.map((c) => row[c] ?? null)) };
}

export function unpackResult(packed: PackedResult): DatasetResult {
  if (packed.status !== "connected") return packed;
  const { columns, data } = packed;
  return {
    status: "connected",
    rows: data.map((values) => {
      const row: Row = {};
      for (let i = 0; i < columns.length; i++) row[columns[i]] = values[i] ?? null;
      return row;
    }),
  };
}

export function packDatasets(datasets: Record<DatasetKey, DatasetResult>): PackedDatasets {
  return Object.fromEntries(Object.entries(datasets).map(([k, v]) => [k, packResult(v)])) as PackedDatasets;
}

export function unpackDatasets(packed: PackedDatasets): Record<DatasetKey, DatasetResult> {
  return Object.fromEntries(Object.entries(packed).map(([k, v]) => [k, unpackResult(v)])) as Record<DatasetKey, DatasetResult>;
}
