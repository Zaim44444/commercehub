"use client";

import { useState, useRef, type ReactNode } from "react";
import { ChevronDown, LogOut, Menu, PanelLeft, ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { logout } from "@/app/login/actions";
import { groups } from "./modules";

export function Navigation({ name, children }: { name: string; children: ReactNode }) {
  const path = usePathname();
  const [compact, setCompact] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const current = groups.flatMap(g => g.items).find(item => path === item.href)?.href
    ?? (path.startsWith("/dashboard/users/") ? "/dashboard/users" : path);

  function sidebar(rail: boolean, mobile: boolean) {
    return (
      <div className="flex h-full flex-col gap-4 bg-slate-950 p-3 text-slate-100">
        <div className="flex items-center justify-between px-1">
          {!rail && <span className="flex items-center gap-2 font-bold tracking-tight">
            <ShoppingBag className="size-8 rounded-lg bg-indigo-600 p-1.5" /> CommerceHub
          </span>}
          <Button variant="ghost" size="icon" aria-label={mobile ? "Close menu" : rail ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => mobile ? drawer.current?.close() : setCompact(!compact)}>
            {mobile ? <X /> : <PanelLeft />}
          </Button>
        </div>
        <nav aria-label="Administration" className="min-h-0 flex-1 space-y-4 overflow-y-auto">
          {groups.map(({ title, items }, i) => (
            <details key={title + rail} open={rail || i < 2 || items.some(item => item.href === current)}
              className="group border-b border-white/10 pb-3">
              <summary className={rail ? "hidden" : "mb-1 flex cursor-pointer items-center justify-between px-2 py-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase"}>
                {title}<ChevronDown className="size-4 group-open:rotate-180" />
              </summary>
              {items.map(({ label, icon: Icon, href, planned }) => (
                <Link key={href} href={href} title={label} aria-label={label}
                  aria-current={current === href ? "page" : undefined}
                  onClick={() => drawer.current?.close()}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 aria-[current=page]:bg-indigo-600 aria-[current=page]:text-white">
                  <Icon className="size-4 shrink-0" />
                  {!rail && label}
                  {planned && !rail && <span className="ml-auto text-[10px] opacity-75">Soon</span>}
                </Link>
              ))}
            </details>
          ))}
        </nav>
        <form action={logout} className="flex items-center justify-between gap-2">
          {!rail && <div className="min-w-0 pl-2"><p className="truncate text-sm">{name}</p>
            <p className="text-xs text-slate-400">Administrator</p></div>}
          <Button type="submit" variant="ghost" size="icon" aria-label="Sign out"><LogOut /></Button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-foreground dark:bg-slate-900">
      <aside className={`fixed inset-y-0 left-0 hidden lg:block ${compact ? "w-20" : "w-68"}`}>
        {sidebar(compact, false)}
      </aside>
      <header className="flex items-center gap-3 border-b bg-card p-3 font-semibold lg:hidden">
        <Button variant="outline" size="icon" aria-label="Open menu" onClick={() => drawer.current?.showModal()}><Menu /></Button>
        CommerceHub
      </header>
      <dialog ref={drawer} aria-label="Admin menu" className="m-0 h-dvh max-h-dvh w-72 backdrop:bg-black/50">
        {sidebar(false, true)}
      </dialog>
      <div className={compact ? "lg:ml-20" : "lg:ml-68"}>
        <main className="mx-auto max-w-7xl p-4 sm:p-6 xl:p-9">{children}</main>
      </div>
    </div>
  );
}
