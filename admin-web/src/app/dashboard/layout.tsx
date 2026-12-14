import type { ReactNode } from "react";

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

  return <Navigation name={user.fullName}>{children}</Navigation>;
}
