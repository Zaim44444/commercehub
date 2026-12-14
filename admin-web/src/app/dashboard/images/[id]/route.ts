import { cookies } from "next/headers";
import { getApiUrl, SESSION_COOKIE } from "@/lib/auth";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !/^[a-f0-9-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  const response = await fetch(`${getApiUrl()}/api/admin/images/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store", signal: AbortSignal.timeout(10000),
  });
  const type = response.headers.get("content-type");
  if (!response.ok || (type !== "image/png" && type !== "image/jpeg")) return new Response(null, { status: 404 });
  return new Response(response.body, { headers: {
    "Content-Type": type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
  } });
}
