import { DashboardOverviewView } from "@/components/dashboard-overview";
import { copy } from "@/lib/copy";
import { getDashboardOverview } from "@/lib/dashboard";

export const metadata = { title: copy.dashboard.title };
export const dynamic = "force-dynamic";

export default async function InicioPage() {
  const data = await getDashboardOverview();
  return <DashboardOverviewView data={data} />;
}
