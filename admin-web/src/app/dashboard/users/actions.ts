"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import {
  getApiUrl,
  requireAdmin,
  SESSION_COOKIE,
} from "@/lib/auth";

type StatusResult =
  | { ok: true }
  | { ok: false; message: string };

export type Change =
  | { kind: "account"; value: boolean }
  | { kind: "role"; role: string; value: boolean }
  | { kind: "product"; productId: number; value: boolean };

export async function updateAccount(
  userId: string,
  change: Change,
): Promise<StatusResult> {
  const admin = await requireAdmin();

  const invalid = { ok: false, message: "Invalid change." } as const;
  if (typeof userId !== "string" || !/^[a-zA-Z0-9_-]{1,450}$/.test(userId)
    || typeof change?.value !== "boolean") return invalid;

  let path: string;
  switch (change.kind) {
    case "account":
      if (userId === admin.id) return invalid;
      path = "status";
      break;
    case "role":
      if (userId === admin.id || !["Admin", "Vendor", "Customer"].includes(change.role)) return invalid;
      path = `roles/${change.role}`;
      break;
    case "product":
      if (!Number.isSafeInteger(change.productId) || change.productId < 1) return invalid;
      path = `products/${change.productId}/status`;
      break;
    default:
      return invalid;
  }

  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  if (!token) {
    return { ok: false, message: "Please sign in again." };
  }

  const response = await fetch(
    `${getApiUrl()}/api/admin/users/${encodeURIComponent(userId)}/${path}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(change.kind === "role" ? { assigned: change.value } : { isActive: change.value }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    },
  ).catch(() => null);

  if (!response) {
    return {
      ok: false,
      message: "Unable to confirm the update. Refresh to check the status.",
    };
  }

  if (!response.ok) {
    const messages: Record<number, string> = {
      400: "This change is not allowed.",
      401: "Your session has expired. Please sign in again.",
      403: "You do not have permission to make this change.",
      404: "This record no longer exists. Refresh the page.",
      409: "Conflict. Keep at least one role and retain Vendor for accounts with products. Refresh and try again.",
    };

    return {
      ok: false,
      message:
        messages[response.status] ??
        "Unable to update the account. Please try again.",
    };
  }

  revalidatePath("/dashboard", "layout");

  return { ok: true };
}
