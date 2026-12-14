import { ShieldCheck, ShoppingBag } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Joined, roles, type Account } from "../shared";
import { ConfirmChange } from "../user-status-button";

export function RoleManagement({ user, self, hasProducts }: {
  user: Account; self: boolean; hasProducts: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Assigned roles</CardTitle>
        <CardDescription>
          {self ? "Another administrator must change your roles." : "Changing roles signs this user out on all devices."}
        </CardDescription>
      </CardHeader>
      <CardContent className="divide-y">
        {roles.map((role) => {
          const assigned = user.roles.includes(role);
          const locked = assigned && user.roles.length === 1 ? "Only role"
            : role === "Vendor" && hasProducts ? "Owns products" : null;
          return (
            <div key={role} className="flex items-center justify-between gap-2 py-3">
              <span>{role} · {assigned ? "Assigned" : "Unassigned"}</span>
              {!self && (locked ? <span className="text-xs text-muted-foreground">{locked}</span> : (
                <ConfirmChange userId={user.id} name={user.fullName}
                  label={`${assigned ? "Remove" : "Grant"} ${role}`}
                  change={{ kind: "role", role, value: !assigned }}
                  description={`${user.fullName} (${user.email}) will ${assigned ? "lose" : "gain"} ${role} access.${
                    role === "Admin" && !assigned ? " This allows managing accounts and granting administrator access." : ""
                  }`} />
              ))}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export function AdminSection({ user }: { user: Account }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4" /> Administrator</CardTitle>
        <CardDescription>
          {user.isActive ? "Admin permissions include analytics, profile editing, granting roles, revoking sessions and moderating seller listings."
            : "The Admin role is assigned. Access is suspended while this account is inactive."}
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

export function CustomerSection({ user }: { user: Account }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ShoppingBag className="size-4" /> Customer</CardTitle>
        <CardDescription>
          Account registered on <Joined user={user} />. {user.isActive ? "Account active." : "Account suspended."}
          {" "}{user.emailConfirmed ? "Email verified." : "Email verification pending."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <a className="font-medium underline" href={`/dashboard/users/${user.id}?edit=profile#profile`}>Edit customer contact details</a>
        <p className="text-xs text-muted-foreground">Planned · Orders, spending, refunds, reviews and customer activity</p>
      </CardContent>
    </Card>
  );
}
