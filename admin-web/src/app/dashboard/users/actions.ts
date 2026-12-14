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
  | { kind: "selling"; value: boolean }
  | { kind: "sessions"; value: false }
  | { kind: "account"; value: boolean }
  | { kind: "role"; role: string; value: boolean }
  | { kind: "product"; productId: number; value: boolean };

export async function updateAccount(
  userId: string,
  change: Change,
  reason?: string,
): Promise<StatusResult> {
  const admin = await requireAdmin();

  const invalid = { ok: false, message: "Invalid change." } as const;
  if (typeof userId !== "string" || !/^[a-zA-Z0-9_-]{1,450}$/.test(userId)
    || typeof change?.value !== "boolean") return invalid;

  let path: string;
  switch (change.kind) {
    case "selling":
      path = "selling";
      break;
    case "sessions":
      path = "sessions";
      break;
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
      body: JSON.stringify(change.kind === "role" ? { assigned: change.value } : { isActive: change.value, reason }),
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


export async function saveForm(id: string, kind: string, form: FormData): Promise<StatusResult> {
  await requireAdmin();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !/^[a-zA-Z0-9_-]{1,450}$/.test(id)) return { ok: false, message: "Invalid account." };

  const value = (key: string) => String(form.get(key) ?? "").trim();
  const phone = value("phoneNumber") || null;
  let path: string;
  let data: object;
  if (kind === "profile") {
    path = "profile";
    data = { fullName: value("fullName"), email: value("email"), phoneNumber: phone };
  } else if (kind === "store") {
    path = "store";
    data = { storeName: value("storeName"), description: value("description") || null,
      businessEmail: value("businessEmail") || null, businessPhone: value("businessPhone") || null };
  } else if (kind === "listing" && /^[1-9]\d{0,9}$/.test(value("productId"))) {
    path = "products/" + value("productId");
    data = {
      reason: value("reason"), previousUpdate: value("previousUpdate") || null,
      product: { name: value("name"), description: value("description") || null,
        price: value("price"), stockQuantity: value("stockQuantity") },
    };
  } else if (["avatar", "logo", "banner", "product"].includes(kind)) {
    path = "images/" + kind;
    data = form;
  } else return { ok: false, message: "Unknown operation." };

  const headers = new Headers({ Authorization: `Bearer ${token}` });
  if (!(data instanceof FormData)) headers.set("Content-Type", "application/json");
  const response = await fetch(`${getApiUrl()}/api/admin/users/${id}/${path}`, {
    method: data instanceof FormData ? "POST" : "PATCH",
    headers, body: data instanceof FormData ? data : JSON.stringify(data),
    signal: AbortSignal.timeout(15000), cache: "no-store",
  }).catch(() => null);

  if (!response?.ok) {
    const message = response?.status === 409 ? "Conflict. Check for a duplicate email or refresh the record."
      : response?.status === 400 && data instanceof FormData ? "Use a valid PNG or JPEG up to 768 KB and 3072 pixels per side."
      : response?.status === 400 ? "Check the required fields, contact details and number formats."
      : "Unable to save. Check your session and try again.";
    return { ok: false, message };
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
