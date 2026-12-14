import { Package, ShoppingBag, Store, UserCheck, Users, UserX } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { adminGet } from "@/lib/admin-api";
import { Distribution, RegistrationCharts, type Trends } from "./charts";

const metrics = [
  { key: "totalUsers", label: "Registered users", icon: Users, color: "bg-indigo-100 text-indigo-700" },
  { key: "totalCustomers", label: "Customers", icon: ShoppingBag, color: "bg-sky-100 text-sky-700" },
  { key: "totalVendors", label: "Vendors", icon: Store, color: "bg-violet-100 text-violet-700" },
  { key: "totalProducts", label: "Products", icon: Package, color: "bg-amber-100 text-amber-800" },
  { key: "activeUsers", label: "Active users", icon: UserCheck, color: "bg-emerald-100 text-emerald-700" },
  { key: "inactiveUsers", label: "Inactive users", icon: UserX, color: "bg-rose-100 text-rose-700" },
] as const;

type Stats = { totalAdmins: number } & Record<(typeof metrics)[number]["key"], number>;

function SummaryCards({ stats }: { stats: Stats }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
      {metrics.map(({ key, label, icon: Icon, color }) => (
        <div key={key} className="relative rounded-xl border bg-card p-4 shadow-xs sm:p-5">
          <dt className="text-sm font-medium text-muted-foreground">
            <span className={`mb-3 grid size-9 place-items-center rounded-lg md:absolute md:top-5 md:right-5 ${color}`}>
              <Icon aria-hidden className="size-5" />
            </span>
            {label}
          </dt>
          <dd className="mt-2 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
            {stats[key].toLocaleString("en-MY")}
          </dd>
        </div>
      ))}
    </dl>
  );
}

async function Activity({ days }: { days: number }) {
  const trends = await adminGet<Trends>(`dashboard/trends?days=${days}`);
  return <RegistrationCharts trends={trends} />;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const range = (await searchParams).days;
  const days = range === "7" || range === "90" ? Number(range) : 30;
  const stats = await adminGet<Stats>("dashboard/stats");

  return (
    <div className="space-y-7">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">Current totals · All dates</p>
      </header>
      <SummaryCards stats={stats} />

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Registration trends</h2>
            <p className="text-sm text-muted-foreground">Includes today so far · Malaysia time</p>
          </div>
          <nav aria-label="Registration period" className="flex rounded-lg border bg-card p-1">
            {[7, 30, 90].map((value) => (
              <Link
                key={value}
                href={`/dashboard?days=${value}`}
                scroll={false}
                aria-current={value === days ? "true" : undefined}
                className="rounded-md px-2 py-2 text-xs font-medium hover:bg-muted aria-[current=true]:bg-indigo-600 aria-[current=true]:text-white sm:px-3 sm:text-sm"
              >
                Last {value} days
              </Link>
            ))}
          </nav>
        </div>
        <Suspense key={days} fallback={<div role="status" className="h-80 animate-pulse rounded-xl bg-muted p-6">Loading trends…</div>}>
          <Activity days={days} />
        </Suspense>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">Current account breakdown</h2>
        <div className="grid gap-4 xl:grid-cols-2">
          <Distribution title="Role memberships" description="Each assigned role counts once per user." values={[
            { name: "Customer", value: stats.totalCustomers, fill: "#6366f1" },
            { name: "Vendor", value: stats.totalVendors, fill: "#0d9488" },
            { name: "Admin", value: stats.totalAdmins, fill: "#e99720" },
          ]} />
          <Distribution title="Account status" description="All registered accounts, counted once." values={[
            { name: "Active", value: stats.activeUsers, fill: "#0d9488" },
            { name: "Inactive", value: stats.inactiveUsers, fill: "#e46071" },
          ]} />
        </div>
      </section>
    </div>
  );
}
