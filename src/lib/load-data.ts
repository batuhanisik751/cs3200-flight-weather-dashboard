// Build-time loader: reads every CSV in data/ and every SQL file the dashboard shows.
// Server only. Results are cached for the life of the deployment; a push to the repo
// (new CSV) triggers a new build on Vercel.
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife } from "next/cache";
import { DATASETS, DATASET_KEYS, type DatasetKey, type DatasetResult } from "./contract";
import { parseDataset } from "./csv";

const ROOT = process.cwd();

async function readText(rel: string): Promise<string | null> {
  try {
    // data/ and sql/ are listed in outputFileTracingIncludes (next.config.ts), so skip whole-project tracing here.
    return await readFile(path.join(/*turbopackIgnore: true*/ ROOT, rel), "utf8");
  } catch {
    return null;
  }
}

export interface LoadedData {
  datasets: Record<DatasetKey, DatasetResult>;
  sql: Record<string, string>;
}

export async function loadAll(): Promise<LoadedData> {
  "use cache";
  cacheLife("max");
  const datasets = {} as Record<DatasetKey, DatasetResult>;
  const sql: Record<string, string> = {};
  await Promise.all(
    DATASET_KEYS.map(async (key) => {
      const spec = DATASETS[key];
      const text = await readText(path.join("data", spec.file));
      datasets[key] = text === null ? { status: "missing" } : parseDataset(text, spec.columns, `data/${spec.file}`);
      const q = await readText(spec.sql);
      if (q !== null) sql[spec.sql] = q;
    }),
  );
  return { datasets, sql };
}
