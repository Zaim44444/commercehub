"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="m-auto space-y-4 p-6 text-center">
      <h1 role="alert" className="text-xl font-semibold">
        CommerceHub couldn’t load this page.
      </h1>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
