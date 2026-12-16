import Link from "next/link";
import { Store } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination, Status, type Account, type PageResult } from "../shared";
import { ConfirmChange } from "../user-status-button";
import { Editor, ImageEditor, ManagedPhoto } from "./editor";

type Product = {
  id: number; name: string; description: string | null; price: number; priceText: string; stockQuantity: number;
  isActive: boolean; isSuspended: boolean; isArchived: boolean; createdAtUtc: string; updatedAtUtc: string | null; imageId: string | null;
};

export type Inventory = {
  activeProducts: number;
  inactiveProducts: number;
  products: PageResult<Product>;
  store: {
    description: string | null; businessPhone: string | null; businessEmail: string | null;
    logoId: string | null; bannerId: string | null;
  };
};

function Listing({ user, product: p }: { user: Account; product: Product }) {
  return (
    <TableRow>
      <TableCell className="min-w-48 max-w-80 wrap-anywhere whitespace-normal">
        <div className="flex items-center gap-2">
          <ManagedPhoto thumbnail source={p.imageId && "/dashboard/images/" + p.imageId} alt={p.name} />
          <span className="font-medium">{p.name}</span>
        </div>
        <details className="mt-2">
          <summary className="cursor-pointer text-sm text-indigo-700 dark:text-indigo-300">View and edit</summary>
          <div className="mt-3 w-64 space-y-4">
            <p>#{p.id} · Added {p.createdAtUtc.slice(0, 10)} UTC</p>
            <Editor id={user.id} kind="listing" label="Save listing"
              description={`Update ${p.name} for ${user.fullName}? Current price ${p.priceText}, stock ${p.stockQuantity}.`}>
              <input type="hidden" name="productId" value={p.id} />
              <input type="hidden" name="previousUpdate" value={p.updatedAtUtc ?? ""} />
              <label className="grid gap-1">Product name<Input name="name" required maxLength={150} defaultValue={p.name} /></label>
              <label className="grid gap-1">Description<textarea className="rounded-lg border p-2" name="description" maxLength={2000} defaultValue={p.description ?? ""} /></label>
              <label className="grid gap-1">Price<Input required type="number" min="0.01" step="0.01" name="price" defaultValue={p.priceText} /></label>
              <label className="grid gap-1">Stock<Input required type="number" min="0" step="1" max="2147483647" name="stockQuantity" defaultValue={p.stockQuantity} /></label>
              <label className="grid gap-1">Reason<select required name="reason" defaultValue="" className="rounded-lg border bg-background p-2">
                <option value="">Select a reason</option>
                <option>Inventory correction</option><option>Listing issue</option><option>Policy violation</option>
              </select></label>
            </Editor>
            <p className="text-sm text-muted-foreground">Primary image only. Removing it promotes the next image.</p>
            <ImageEditor id={user.id} slot="product" image={p.imageId} productId={p.id} />
          </div>
        </details>
      </TableCell>
      <TableCell>{p.priceText}</TableCell>
      <TableCell>{p.stockQuantity}</TableCell>
      <TableCell>{p.isSuspended ? "Suspended" : p.isArchived ? "Archived" : <Status active={p.isActive} />}</TableCell>
      <TableCell>
        <ConfirmChange userId={user.id} name={p.name} change={{ kind: "product", productId: p.id, value: !p.isActive }}
          label={p.isActive ? "Suspend" : p.isArchived ? "Restore and activate" : "Activate"}
          description={`Set “${p.name}” to ${p.isActive ? "inactive" : "active"} for ${user.fullName}? Stock stays the same.`} />
        {!p.isActive && !p.isSuspended && <ConfirmChange userId={user.id} name={p.name}
          label="Suspend" change={{ kind: "product", productId: p.id, value: false }}
          description="Prevent the seller from restoring or editing this listing?" />}
      </TableCell>
    </TableRow>
  );
}

export function VendorSection({ user, inventory, filters }: {
  user: Account; inventory: Inventory; filters: URLSearchParams;
}) {
  const { products, activeProducts, inactiveProducts, store } = inventory;
  const selling = user.sellingEnabled !== false;
  const base = "/dashboard/users/" + user.id;
  const url = (n: number) => {
    const query = new URLSearchParams(filters);
    query.set("page", String(n));
    return base + "?" + query + "#inventory";
  };
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Store className="size-4" /> {user.storeName || "Seller store"}</CardTitle>
          <CardDescription>New listings {selling ? "enabled" : "disabled"} · Account access is managed separately.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ConfirmChange userId={user.id} name={user.fullName} change={{ kind: "selling", value: !selling }}
            label={selling ? "Disable selling" : "Enable selling"}
            description={`${selling ? "Block" : "Allow"} new listings for ${user.fullName}? Existing products keep their availability.`} />
          <details>
            <summary className="cursor-pointer font-medium">Store profile and branding</summary>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Editor id={user.id} kind="store" label="Save store" description="Update seller business details and contacts?">
                <label className="grid gap-1">Store name<Input name="storeName" required maxLength={150} defaultValue={user.storeName ?? ""} /></label>
                <label className="grid gap-1">Store description<textarea name="description" className="rounded-lg border p-2" rows={5} maxLength={2000} defaultValue={store.description ?? ""} /></label>
                <label className="grid gap-1">Business email<Input name="businessEmail" type="email" maxLength={256} defaultValue={store.businessEmail ?? ""} /></label>
                <label className="grid gap-1">Business phone<Input name="businessPhone" type="tel" maxLength={32} defaultValue={store.businessPhone ?? ""} /></label>
              </Editor>
              <div className="grid gap-3">
                <ImageEditor id={user.id} slot="logo" image={store.logoId} />
                <ImageEditor id={user.id} slot="banner" image={store.bannerId} />
              </div>
            </div>
          </details>
        </CardContent>
      </Card>
      <Card id="inventory">
        <CardHeader>
          <CardTitle>Vendor inventory</CardTitle>
          <CardDescription>{activeProducts + inactiveProducts} products · {activeProducts} active · {inactiveProducts} inactive</CardDescription>
        </CardHeader>
        <CardContent className="min-w-0 space-y-3">
          <form action={base + "#inventory"} className="flex flex-wrap items-center gap-2">
            <Input className="min-w-36 flex-1" name="productSearch" aria-label="Product name" placeholder="Search product name" defaultValue={filters.get("productSearch") ?? ""} maxLength={100} />
            <select aria-label="Availability" name="available" defaultValue={filters.get("available") ?? ""} className="rounded-lg border bg-background p-2">
              <option value="">All listings</option><option value="true">Active</option><option value="false">Inactive</option>
            </select>
            <Button type="submit">Filter</Button><Link href={base + "?page=1#inventory"}>Clear</Link>
          </form>
          {products.items.length ? (
            <Table aria-label="Vendor inventory">
              <TableHeader><TableRow>
                {["Product", "Price", "In stock", "Status", "Availability"].map(title => <TableHead key={title}>{title}</TableHead>)}
              </TableRow></TableHeader>
              <TableBody>{products.items.map(p => <Listing key={p.id} product={p} user={user} />)}</TableBody>
            </Table>
          ) : <p>No products found.</p>}
          <Pagination data={products} url={url} />
          <p className="text-xs text-muted-foreground">Planned · Orders, sales, commissions, payouts, reviews and violations</p>
        </CardContent>
      </Card>
    </div>
  );
}
