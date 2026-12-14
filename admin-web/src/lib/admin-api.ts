import "server-only";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getApiUrl, SESSION_COOKIE } from "./auth";

export async function adminGet<T>(path: string): Promise<T> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) redirect("/login");

  const response = await fetch(`${getApiUrl()}/api/admin/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });

  if (response.status === 401) redirect("/login");
  if (response.status === 403) redirect("/login?error=forbidden");
  if (response.status === 404 && path.startsWith("users/")) notFound();
  if (!response.ok) throw new Error("Could not load admin data.");

  return response.json();
}
