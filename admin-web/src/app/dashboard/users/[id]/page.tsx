import { ConfirmChange } from "../user-status-button";
import { Input } from "@/components/ui/input";
import { Editor, ImageEditor } from "./editor";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth";
import { adminGet } from "@/lib/admin-api";
import { Avatar, Joined, ManageStatus, RoleBadges, Status, pageNumber, type Account } from "../shared";
import { RoleTabs } from "./role-tabs";
import { AdminSection, CustomerSection, RoleManagement } from "./sections";
import { VendorSection, type Inventory } from "./vendor";

type Activity = {
  administratorId: string; userId: string; entityType: string; productId: number | null;
  action: string; reason: string | null; before: string | null; after: string | null; createdAtUtc: string;
};

export default async function DetailsPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string; edit?: string; available?: string; productSearch?: string }>;
}) {
  const { id } = await params;
  if (!/^[a-zA-Z0-9_-]{1,450}$/.test(id)) notFound();

  const query = await searchParams;
  const page = pageNumber(query.page);
  const filters = new URLSearchParams({ page: String(page) });
  if (typeof query.productSearch === "string" && query.productSearch.trim())
    filters.set("productSearch", query.productSearch.trim().slice(0, 100));
  if (query.available === "true" || query.available === "false") filters.set("available", query.available);
  const [admin, { user, inventory, phoneNumber, updatedAtUtc, history }] = await Promise.all([
    requireAdmin(),
    adminGet<{ user: Account; history: Activity[]; phoneNumber: string | null; updatedAtUtc: string | null; inventory: Inventory | null }>(`users/${id}?${filters}`),
  ]);
  const last = Math.max(1, inventory?.products.totalPages ?? 1);
  if (page > last) { filters.set("page", String(last)); redirect(`/dashboard/users/${id}?${filters}`); }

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
        <Avatar user={user} /><div className="min-w-0 flex-1">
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
              <div><dt>Email verification</dt><dd>{user.emailConfirmed ? "Verified" : "Unverified"}</dd></div>
              <div><dt>Phone</dt><dd>{phoneNumber || "Not provided"}</dd></div>
              {updatedAtUtc && <div><dt>Profile updated</dt><dd>{new Date(updatedAtUtc).toLocaleString("en-MY", { timeZone: "Asia/Kuala_Lumpur" })}</dd></div>}
              <div><dt>Registered</dt><dd><Joined user={user} /></dd></div>
              <div><dt>Account status</dt><dd><Status active={user.isActive} /></dd></div>
            </dl>
            <div className="mt-4 border-t pt-4">
              <ConfirmChange userId={user.id} name={user.fullName} label="Revoke sessions"
                change={{ kind: "sessions", value: false }}
                description={`Sign ${user.fullName} out on every device? They will need to sign in again.`} />
            </div>
          </CardContent>
        </Card>
        <RoleManagement user={user} self={admin.id === user.id} hasProducts={!!inventory && inventory.activeProducts + inventory.inactiveProducts > 0} />
      </div>

      <details id="profile" open={query.edit === "profile"} className="rounded-xl border bg-card p-5">
        <summary className="cursor-pointer font-semibold">Edit profile</summary>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <Editor id={id} kind="profile" label="Save profile"
            description="Changing the login email or phone clears its verification. Check the new contact details before continuing.">
            <label className="grid gap-1">Full name<Input name="fullName" defaultValue={user.fullName} required maxLength={150} /></label>
            <label className="grid gap-1">Login email<Input name="email" type="email" defaultValue={user.email ?? ""} required maxLength={256} /></label>
            <label className="grid gap-1">Phone number<Input name="phoneNumber" type="tel" defaultValue={phoneNumber ?? ""} maxLength={32} /></label>
          </Editor>
          <ImageEditor id={id} slot="avatar" image={user.avatarId} />
        </div>
      </details>

      <RoleTabs
        key={user.roles.join("-") + page}
        inventoryPage={!!inventory && (!!query.page || query.available !== undefined || query.productSearch !== undefined)}
        sections={[
          ...(user.roles.includes("Admin") ? [{ label: "Admin", content: <AdminSection user={user} /> }] : []),
          ...(inventory && user.roles.includes("Vendor")
            ? [{ label: "Vendor", content: <VendorSection user={user} inventory={inventory} filters={filters} /> }] : []),
          ...(user.roles.includes("Customer") ? [{ label: "Customer", content: <CustomerSection user={user} /> }] : []),
        ]}
      />
      <Card>
        <CardHeader><CardTitle>Recent management activity</CardTitle></CardHeader>
        <CardContent>
          {!history.length && <p className="text-muted-foreground">No recorded changes yet.</p>}
          <ol className="divide-y">
            {history.map((event, i) => (
              <li key={i} className="space-y-1 py-3 wrap-anywhere">
                <div className="flex flex-wrap justify-between gap-2">
                  <strong>{event.action}{event.productId ? " · Product #" + event.productId : ""}</strong>
                  <time className="text-muted-foreground" dateTime={event.createdAtUtc}>
                    {new Date(event.createdAtUtc).toLocaleString("en-MY", { timeZone: "Asia/Kuala_Lumpur" })}
                  </time>
                </div>
                {event.reason && <p>Reason · {event.reason}</p>}
                {(event.before || event.after) && <p>{event.before} {event.before && event.after && "→"} {event.after}</p>}
                <p className="text-xs text-muted-foreground">Admin {event.administratorId} · Account {event.userId}</p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
