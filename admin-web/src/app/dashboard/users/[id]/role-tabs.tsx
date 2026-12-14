"use client";

import { Tabs } from "@base-ui/react/tabs";
import type { ReactNode } from "react";

export function RoleTabs({ sections, inventoryPage }: {
  sections: { label: string; content: ReactNode }[];
  inventoryPage: boolean;
}) {
  if (sections.length < 2) return sections[0]?.content ?? null;

  return (
    <Tabs.Root defaultValue={inventoryPage ? "Vendor" : sections[0].label}>
      <Tabs.List aria-label="Account roles" className="mb-4 flex w-fit max-w-full flex-wrap gap-1 rounded-xl border bg-card p-1">
        {sections.map(({ label }) => (
          <Tabs.Tab key={label} value={label}
            className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted data-active:bg-indigo-600 data-active:text-white">
            {label}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {sections.map(({ label, content }) => (
        <Tabs.Panel key={label} value={label}>{content}</Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
