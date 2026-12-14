import { ShieldCheck, ShoppingBag, Store } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Joined, Pagination, Status, roles, type Account, type PageResult } from "../shared";
import { ConfirmChange } from "../user-status-button";

export type Inventory = {
  activeProducts: number;
  inactiveProducts: number;
  products: PageResult<{
    id: number; name: string; price: number; stockQuantity: number; isActive: boolean;
  }>;
};

export function RoleManagement({ user, self, hasProducts }: {
  user: Account; self: boolean; hasProducts: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Assigned roles</CardTitle>
        <CardDescription>
          {self ? "Another administrator must change your roles." : "New access takes effect after signing in again."}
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
          {user.isActive ? "Admin access includes analytics, account management and inventory controls."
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
          Account registered on <Joined user={user} />. Sign-in is {user.isActive ? "enabled" : "disabled"} by account status.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

export function VendorSection({ user, inventory }: { user: Account; inventory: Inventory }) {
  const { products, activeProducts, inactiveProducts } = inventory;
  return (
    <Card id="inventory">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Store className="size-4" /> Vendor inventory</CardTitle>
        <CardDescription>
          {products.totalCount} products · {activeProducts} active · {inactiveProducts} inactive
        </CardDescription>
      </CardHeader>
      <CardContent>
        {products.items.length ? (
          <Table aria-label="Vendor inventory">
            <TableHeader>
              <TableRow>
                {["Product", "Price", "In stock", "Status", "Availability"].map((title) => (
                  <TableHead key={title}>{title}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.items.map((product) => (
                <TableRow key={product.id}>
                  <TableCell className="min-w-32 max-w-64 wrap-anywhere whitespace-normal">{product.name}</TableCell>
                  <TableCell>{product.price.toLocaleString("en-MY", { minimumFractionDigits: 2 })}</TableCell>
                  <TableCell>{product.stockQuantity}</TableCell>
                  <TableCell><Status active={product.isActive} /></TableCell>
                  <TableCell>
                    <ConfirmChange userId={user.id} name={product.name}
                      change={{ kind: "product", productId: product.id, value: !product.isActive }}
                      label={product.isActive ? "Deactivate" : "Activate"}
                      description={`Set “${product.name}” to ${product.isActive ? "inactive" : "active"} for ${user.fullName}? Stock quantity will stay the same.`} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : <p className="text-muted-foreground">This vendor has no products yet.</p>}
        <Pagination data={products} url={(page) => `/dashboard/users/${user.id}?page=${page}#inventory`} />
      </CardContent>
    </Card>
  );
}
