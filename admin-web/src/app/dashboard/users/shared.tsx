import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { UserStatusButton } from "./user-status-button";

export const roles = ["Admin", "Vendor", "Customer"] as const;
export type Account = {
  id: string;
  fullName: string;
  email: string | null;
  emailConfirmed: boolean;
  storeName: string | null;
  sellingEnabled: boolean | null;
  avatarId: string | null;
  roles: string[];
  isActive: boolean;
  createdAtUtc: string;
};

export type PageResult<T> = {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export function pageNumber(value: unknown) {
  const page = typeof value === "string" ? Number(value) : 1;
  return Number.isInteger(page) && page >= 1 && page <= 1_000_000 ? page : 1;
}

export function Joined({ user }: { user: Account }) {
  return (
    <time dateTime={user.createdAtUtc}>
      {new Date(user.createdAtUtc).toLocaleDateString("en-MY", {
        dateStyle: "medium", timeZone: "Asia/Kuala_Lumpur",
      })}
    </time>
  );
}

export function RoleBadges({ user }: { user: Account }) {
  return (
    <div className="flex flex-wrap gap-1">
      {user.roles.length ? user.roles.map((role) => (
        <Badge key={role} variant="outline" className={
          role === "Admin" ? "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300" :
          role === "Vendor" ? "bg-amber-500/10 text-amber-800 dark:text-amber-300" : "bg-muted"
        }>{role}</Badge>
      )) : "Unassigned"}
    </div>
  );
}

export function Status({ active }: { active: boolean }) {
  return (
    <Badge variant="outline" className={active
      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      : "bg-rose-500/10 text-rose-700 dark:text-rose-300"
    }>
      <span className="size-1.5 rounded-full bg-current" />
      {active ? "Active" : "Inactive"}
    </Badge>
  );
}

export function ManageStatus({ user, adminId }: { user: Account; adminId: string }) {
  return (
    <UserStatusButton userId={user.id} fullName={user.fullName}
      isActive={user.isActive} isCurrentUser={user.id === adminId} />
  );
}

export function Pagination({ data, url }: { data: PageResult<unknown>; url: (page: number) => string }) {
  if (data.totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-3 p-4 text-sm">
      {data.page > 1 && (
        <Link className={buttonVariants({ variant: "outline" })} href={url(data.page - 1)}>Previous</Link>
      )}
      Page {data.page} of {data.totalPages}
      {data.page < data.totalPages && (
        <Link className={buttonVariants({ variant: "outline" })} href={url(data.page + 1)}>Next</Link>
      )}
    </nav>
  );
}


export function Avatar({ user }: { user: Account }) {
  if (user.avatarId) return <Image unoptimized alt="" width={40} height={40}
    src={"/dashboard/images/" + user.avatarId} className="size-10 shrink-0 rounded-full object-cover" />;
  const initials = user.fullName.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
  return <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-indigo-500/10 text-sm font-semibold text-indigo-700 dark:text-indigo-300">{initials}</span>;
}
