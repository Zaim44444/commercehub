import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth";
import { adminGet } from "@/lib/admin-api";
import { Joined, ManageStatus, RoleBadges, Status, pageNumber, type Account } from "../shared";
import { RoleTabs } from "./role-tabs";
import { AdminSection, CustomerSection, RoleManagement, VendorSection, type Inventory } from "./sections";

export default async function DetailsPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { id } = await params;
  if (!/^[a-zA-Z0-9_-]{1,450}$/.test(id)) notFound();

  const query = await searchParams;
  const page = pageNumber(query.page);
  const [admin, { user, inventory }] = await Promise.all([
    requireAdmin(),
    adminGet<{ user: Account; inventory: Inventory | null }>(`users/${id}?page=${page}`),
  ]);
  const last = Math.max(1, inventory?.products.totalPages ?? 1);
  if (page > last) redirect(`/dashboard/users/${id}?page=${last}`);

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/dashboard" className="hover:underline">Dashboard</Link>
        <ChevronRight aria-hidden className="size-4" />
        <Link href="/dashboard/users" className="hover:underline">Users</Link>
        <ChevronRight aria-hidden className="size-4" />
        <span aria-current="page" className="truncate">{user.fullName}</span>
      </nav>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="mb-2 text-3xl font-bold tracking-tight wrap-anywhere">{user.fullName}</h1>
          <RoleBadges user={user} />
        </div>
        <ManageStatus user={user} adminId={admin.id} />
      </header>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Account information</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid gap-4 wrap-anywhere [&_dt]:mb-1 [&_dt]:text-muted-foreground">
              <div><dt>User ID</dt><dd>{user.id}</dd></div>
              <div><dt>Email</dt><dd>{user.email || "No email"}</dd></div>
              <div><dt>Registered</dt><dd><Joined user={user} /></dd></div>
              <div><dt>Account status</dt><dd><Status active={user.isActive} /></dd></div>
            </dl>
          </CardContent>
        </Card>
        <RoleManagement user={user} self={admin.id === user.id} hasProducts={!!inventory?.products.totalCount} />
      </div>

      <RoleTabs
        key={user.roles.join("-") + page}
        inventoryPage={!!inventory && !!query.page}
        sections={[
          ...(user.roles.includes("Admin") ? [{ label: "Admin", content: <AdminSection user={user} /> }] : []),
          ...(inventory && user.roles.includes("Vendor")
            ? [{ label: "Vendor", content: <VendorSection user={user} inventory={inventory} /> }] : []),
          ...(user.roles.includes("Customer") ? [{ label: "Customer", content: <CustomerSection user={user} /> }] : []),
        ]}
      />
    </div>
  );
}
