import { Search } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { adminGet } from "@/lib/admin-api";
import { requireAdmin } from "@/lib/auth";
import {
  Avatar, Joined, ManageStatus, Pagination, RoleBadges, Status, pageNumber, roles,
  type Account, type PageResult,
} from "./shared";

const sorts = {
  newest: "Newest first", oldest: "Oldest first", name: "Name A–Z", nameDesc: "Name Z–A",
};
const selectStyle = "h-9 rounded-lg border bg-background px-2 text-sm";

export type ListProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function UserList({ searchParams, fixedRole, base, title }: ListProps & {
  fixedRole?: (typeof roles)[number]; base: string; title: string;
}) {
  const params = await searchParams;
  const page = pageNumber(params.page);
  const search = typeof params.search === "string" ? params.search.trim().slice(0, 100) : "";
  const role = fixedRole ?? roles.find((r) => r === params.role) ?? "";
  const status = params.isActive === "true" || params.isActive === "false" ? params.isActive : "";
  const sort = typeof params.sort === "string" && Object.hasOwn(sorts, params.sort) ? params.sort : "newest";
  const query = new URLSearchParams({ sort });
  if (search) query.set("search", search);
  if (role) query.set("role", role);
  if (status) query.set("isActive", status);

  const url = (n: number) => `${base}?${query}&page=${n}`;
  const [admin, data] = await Promise.all([
    requireAdmin(), adminGet<PageResult<Account>>(`users?${query}&page=${page}`),
  ]);
  if (page > Math.max(1, data.totalPages)) redirect(url(Math.max(1, data.totalPages)));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{fixedRole === "Vendor" ? "Manage seller stores, listings and selling access." :
            fixedRole === "Admin" ? "Review administrative privileges and account access." :
            fixedRole === "Customer" ? "Manage customer profiles and account access." : "Manage account access, roles and vendor inventory."}</p>
      </header>
      <section className="overflow-hidden rounded-xl border bg-card shadow-xs">
        <form key={query.toString()} action={base} className="flex flex-wrap items-center gap-3 border-b p-4">
          <div className="relative min-w-44 flex-1">
            <Search aria-hidden className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
            <Input name="search" defaultValue={search} maxLength={100} aria-label="Name or email"
              placeholder="Name or email" className="h-9 pl-9" />
          </div>
          {!fixedRole && <select name="role" aria-label="Role" defaultValue={role} className={selectStyle}>
            <option value="">All roles</option>
            {roles.map((r) => <option key={r}>{r}</option>)}
          </select>}
          <select name="isActive" aria-label="Account status" defaultValue={status} className={selectStyle}>
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
          <select name="sort" aria-label="Sort by" defaultValue={sort} className={selectStyle}>
            {Object.entries(sorts).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <Button type="submit" className="h-9 bg-indigo-600 text-white hover:bg-indigo-700">Apply</Button>
          <Link href={base} className="text-sm hover:underline">Clear filters</Link>
        </form>

        <p className="px-5 py-3 text-sm font-medium">{data.totalCount.toLocaleString("en-MY")} {search || status || (!fixedRole && role) ? "matching" : "total"} accounts</p>
        <Table aria-label="User accounts">
          <TableHeader className="bg-muted/60">
            <TableRow>
              <TableHead className="pl-5">Account</TableHead>
              <TableHead>Roles</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Registered</TableHead>
              <TableHead className="pr-5 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!data.items.length && (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                  {search || role || status ? "No accounts match these filters." : "No registered accounts yet."}
                </TableCell>
              </TableRow>
            )}
            {data.items.map((user) => (
              <TableRow key={user.id}>
                <TableCell className="min-w-52 max-w-72 py-4 pl-5 wrap-anywhere whitespace-normal">
                  <div className="flex items-center gap-3"><Avatar user={user} /><div><p className="font-medium">{user.fullName}</p>
                  <p className="text-xs text-muted-foreground">{user.email || "No email"}</p>{fixedRole === "Vendor" && <p className="text-xs">{user.storeName || "Store not configured"} · {user.sellingEnabled === false ? "Selling disabled" : "Selling enabled"}</p>}
                  {fixedRole && <span className="text-xs text-muted-foreground">{user.emailConfirmed ? "Verified email" : "Unverified email"}</span>}</div></div>
                </TableCell>
                <TableCell><RoleBadges user={user} /></TableCell>
                <TableCell><Status active={user.isActive} /></TableCell>
                <TableCell><Joined user={user} /></TableCell>
                <TableCell className="pr-5">
                  <div className="flex items-center justify-end gap-2">
                    <Link href={`/dashboard/users/${encodeURIComponent(user.id)}`}
                      className={buttonVariants({ size: "sm", variant: "ghost" })}
                      aria-label={`View details for ${user.fullName}`}>{fixedRole === "Vendor" ? "Manage store" : fixedRole === "Customer" ? "Customer profile" : fixedRole === "Admin" ? "Review access" : "View details"}</Link>
                    <Link href={`/dashboard/users/${encodeURIComponent(user.id)}?edit=profile#profile`}
                      className={buttonVariants({ size: "sm", variant: "outline" })} aria-label={`Edit ${user.fullName}`}>Edit</Link>
                    <ManageStatus user={user} adminId={admin.id} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Pagination data={data} url={url} />
      </section>
    </div>
  );
}
