
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import Dashboard from "@/components/Dashboard";

export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await getSession();
  if (!session) redirect("/login");

  const org = await prisma.organization.findUnique({
    where: { id: session.orgId },
  });

  if (!org) redirect("/login");

  // Fetch ALL available records for this organization.
  // The Dashboard component handles 7d, 14d, 30d and 90d filtering.
  const rows = await prisma.dailyStat.findMany({
    where: {
      store: {
        organizationId: org.id,
      },
    },
    include: {
      store: true,
    },
    orderBy: {
      date: "asc",
    },
  });

  const stats = rows.map((r) => ({
    store: r.store.name,
    date: r.date.toISOString().slice(0, 10),
    sales: Number(r.sales),
    target: Number(r.salesTarget),
    activations: r.activations,
    upgrades: r.upgrades,
    accessories: Number(r.accessoryRevenue),
    laborHours: Number(r.laborHours),
  }));

  return <Dashboard orgName={org.name} stats={stats} />;
}
