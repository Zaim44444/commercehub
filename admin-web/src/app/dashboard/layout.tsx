import { LogOut, ShoppingBag } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { logout } from "@/app/login/actions";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { Navigation } from "./navigation";

export const metadata = {
  title: "CommerceHub | Administration",
  description: "Manage CommerceHub accounts and monitor your store.",
};

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requireAdmin();

  return (
    <div className="min-h-screen bg-slate-50 text-foreground dark:bg-slate-900">
      <aside className="flex flex-col gap-4 bg-slate-950 p-4 text-white lg:fixed lg:inset-y-0 lg:w-60 lg:gap-10 lg:overflow-y-auto lg:p-5">
        <div className="flex items-center justify-between gap-2">
          <Link href="/dashboard" className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <span className="rounded-lg bg-indigo-600 p-2">
              <ShoppingBag aria-hidden className="size-5" />
            </span>
            CommerceHub
          </Link>
          <form action={logout} className="lg:hidden">
            <Button type="submit" variant="ghost" aria-label="Sign out">
              <LogOut aria-hidden />
            </Button>
          </form>
        </div>

        <div>
          <p className="mb-3 hidden px-4 text-xs font-medium tracking-widest text-slate-400 uppercase lg:block">
            Administration
          </p>
          <Navigation />
        </div>

        <div className="mt-auto hidden border-t border-slate-800 pt-5 lg:block">
          <p className="truncate text-sm font-medium">{user.fullName}</p>
          <p className="mt-1 text-xs text-slate-400">Administrator</p>
          <form action={logout} className="mt-4">
            <Button type="submit" variant="ghost" className="w-full justify-start">
              <LogOut aria-hidden />
              Sign out
            </Button>
          </form>
        </div>
      </aside>

      <div className="lg:ml-60">
        <main className="mx-auto max-w-7xl p-4 sm:p-6 xl:p-10">
          {children}
        </main>
      </div>
    </div>
  );
}
