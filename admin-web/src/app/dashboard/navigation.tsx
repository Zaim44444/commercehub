"use client";

import { ChartNoAxesCombined, Users } from "lucide-react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";

const links = [
  { segment: null, href: "/dashboard", label: "Dashboard", icon: ChartNoAxesCombined },
  { segment: "users", href: "/dashboard/users", label: "Users", icon: Users },
];

export function Navigation() {
  const selected = useSelectedLayoutSegment();

  return (
    <nav aria-label="Admin navigation" className="flex gap-2 lg:flex-col">
      {links.map(({ segment, href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={selected === segment ? "page" : undefined}
          className="flex flex-1 items-center justify-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 hover:bg-slate-800 aria-[current=page]:bg-indigo-600 aria-[current=page]:text-white aria-[current=page]:shadow-sm lg:justify-start"
        >
          <Icon aria-hidden className="size-4" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
