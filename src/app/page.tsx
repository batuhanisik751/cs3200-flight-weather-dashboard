import { Dashboard } from "@/components/Dashboard";
import { loadAll } from "@/lib/load-data";

export default async function Page() {
  const { datasets, sql } = await loadAll();
  return <Dashboard datasets={datasets} sql={sql} />;
}
