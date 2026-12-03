import { Dashboard } from "@/components/Dashboard";
import { loadAll } from "@/lib/load-data";
import { packDatasets } from "@/lib/pack";

export default async function Page() {
  const { datasets, sql } = await loadAll();
  return <Dashboard datasets={packDatasets(datasets)} sql={sql} />;
}
