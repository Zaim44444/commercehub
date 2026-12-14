import {
  LayoutDashboard, ChartNoAxesCombined, Users, ShieldCheck, UserRound, Store,
  Package, Tags, BadgeCheck, Boxes, ShoppingCart, CreditCard, Wallet, Undo2,
  TicketPercent, Star, Flag, ScrollText, Settings, type LucideIcon,
} from "lucide-react";

type Item = { label: string; icon: LucideIcon; href: string; planned?: boolean };
function planned(label: string, slug: string, icon: LucideIcon): Item {
  return { label, icon, href: "/dashboard/planned/" + slug, planned: true };
}

export const groups: { title: string; items: Item[] }[] = [
  { title: "Overview", items: [
    { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
    { label: "Analytics", icon: ChartNoAxesCombined, href: "/dashboard/analytics" },
  ] },
  { title: "User Management", items: [
    { label: "All Users", icon: Users, href: "/dashboard/users" },
    { label: "Administrators", icon: ShieldCheck, href: "/dashboard/users/admins" },
    { label: "Customers", icon: UserRound, href: "/dashboard/users/customers" },
    { label: "Sellers", icon: Store, href: "/dashboard/users/vendors" },
  ] },
  { title: "Catalog Management", items: [
    planned("Products", "products", Package), planned("Categories", "categories", Tags),
    planned("Brands", "brands", BadgeCheck), planned("Inventory", "inventory", Boxes),
  ] },
  { title: "Commerce", items: [
    planned("Orders", "orders", ShoppingCart), planned("Payments", "payments", CreditCard),
    planned("Seller Payouts", "payouts", Wallet), planned("Refunds", "refunds", Undo2),
    planned("Promotions", "promotions", TicketPercent),
  ] },
  { title: "Platform Management", items: [
    planned("Reviews", "reviews", Star), planned("Reports and Violations", "reports", Flag),
    planned("Audit Logs", "audit", ScrollText), planned("Settings", "settings", Settings),
  ] },
];
