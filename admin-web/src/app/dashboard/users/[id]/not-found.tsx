import Link from "next/link";

export default function MissingAccount() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Account not found</h1>
      <Link className="underline" href="/dashboard/users">Back to users</Link>
    </div>
  );
}
