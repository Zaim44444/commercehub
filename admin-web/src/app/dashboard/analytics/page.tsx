import { adminGet } from "@/lib/admin-api";
import { RegistrationCharts, type Trends } from "../charts";
import Link from "next/link";

export default async function Analytics({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const range = (await searchParams).days;
  const days = range === "7" || range === "90" ? Number(range) : 30;
  const trends = await adminGet<Trends>(`dashboard/trends?days=${days}`);
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
      <nav aria-label="Period" className="flex flex-wrap gap-2">
        {[7,30,90].map(n => <Link key={n} aria-current={days === n ? "page" : undefined}
          className="rounded-lg border bg-card px-3 py-2 text-sm aria-[current=page]:bg-indigo-600 aria-[current=page]:text-white"
          href={`?days=${n}`}>Last {n} days</Link>)}
      </nav>
      <p className="text-sm text-muted-foreground">Daily registrations · Malaysia time, including today so far</p>
      <RegistrationCharts trends={trends} />
    </div>
  );
}
