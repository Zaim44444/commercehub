"use client";

import { Button } from "@/components/ui/button";

export default function DashboardError({ retry }: { retry: () => void }) {
  return (
    <section role="alert" className="space-y-3 rounded-xl border bg-card p-6">
      <h1 className="text-xl font-semibold">Unable to load admin data</h1>
      <p className="text-sm text-muted-foreground">Check the API connection and try again.</p>
      <Button onClick={() => retry()}>Try again</Button>
    </section>
  );
}
