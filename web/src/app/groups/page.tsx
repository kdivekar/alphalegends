import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui";
import { CreateGroupForm, JoinGroupForm } from "./forms";

export const metadata: Metadata = { title: "Your groups · Alpha Legends" };

type Membership = { role: string; display_name: string; groups: { name: string; slug: string } };

export default function GroupsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 p-6">
      <h1 className="text-2xl font-bold">Your groups</h1>
      <Suspense fallback={<p className="text-zinc-500">Loading your groups…</p>}>
        <MyGroups />
      </Suspense>
      <div className="grid gap-6 sm:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-lg font-semibold">Start a new group</h2>
          <CreateGroupForm />
        </Card>
        <Card>
          <h2 className="mb-4 text-lg font-semibold">Join a group</h2>
          <JoinGroupForm />
        </Card>
      </div>
    </main>
  );
}

async function MyGroups() {
  const user = await requireUser("/groups");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("players")
    .select("role, display_name, groups!inner(name, slug)")
    .eq("user_id", user.id)
    .returns<Membership[]>();

  if (error) return <p className="text-red-600">Couldn&apos;t load your groups: {error.message}</p>;
  if (!data?.length)
    return <p className="text-zinc-500">You&apos;re not in any group yet. Start one, or join with an invite code from your organiser.</p>;

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {data
        .sort((a, b) => a.groups.name.localeCompare(b.groups.name))
        .map((m) => (
          <li key={m.groups.slug}>
            <Link href={`/g/${m.groups.slug}`}
              className="block rounded-2xl border border-zinc-200 p-4 transition hover:border-emerald-600 dark:border-zinc-800">
              <p className="font-semibold">{m.groups.name}</p>
              <p className="text-sm text-zinc-500">as {m.display_name} · {m.role}</p>
            </Link>
          </li>
        ))}
    </ul>
  );
}
