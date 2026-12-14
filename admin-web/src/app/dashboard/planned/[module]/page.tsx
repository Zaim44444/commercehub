import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { groups } from "../../modules";

export default async function Planned({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  const item = groups.flatMap(g => g.items).find(i => i.planned && i.href === "/dashboard/planned/" + module);
  if (!item) notFound();
  return (
    <Card className="mx-auto mt-12 max-w-lg p-6 text-center">
      <CardHeader className="gap-4">
        <item.icon className="mx-auto size-10 text-indigo-500" />
        <CardTitle><h1 className="text-2xl">{item.label}</h1></CardTitle>
        <CardDescription>Coming soon · This workspace is planned for future development.</CardDescription>
        <Link href="/dashboard/users" className="text-sm underline">Manage users</Link>
      </CardHeader>
    </Card>
  );
}
