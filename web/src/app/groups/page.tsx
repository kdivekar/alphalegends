import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, GroupLogo } from "@/components/ui";
import { CreateGroupForm, JoinGroupForm } from "./forms";

export const metadata: Metadata = { title: "Your groups · Alpha Legends" };

type Membership = { role: string; display_name: string; groups: { name: string; slug: string; logo_url: string | null } };

export default function GroupsPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 p-4 sm:p-6">
      <h1 className="text-3xl font-bold tracking-tight">Your groups</h1>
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
    .select("role, display_name, groups!inner(name, slug, logo_url)")
    .eq("user_id", user.id)
    .returns<Membership[]>();

  if (error) return <p className="text-red-600">Couldn&apos;t load your groups: {error.message}</p>;
  if (!data?.length)
    return <p className="rounded-2xl bg-white p-6 text-center text-zinc-500 shadow-sm ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-white/10">You&apos;re not in any group yet. Start one, or join with an invite code from your organiser.</p>;

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {data
        .sort((a, b) => a.groups.name.localeCompare(b.groups.name))
        .map((m) => (
          <li key={m.groups.slug}>
            <Link href={`/g/${m.groups.slug}`}
              className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-900/5 transition hover:ring-emerald-600 dark:bg-zinc-900 dark:ring-white/10">
              <GroupLogo name={m.groups.name} url={m.groups.logo_url} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold">{m.groups.name}</p>
                <p className="text-sm text-zinc-500">as {m.display_name} · {m.role}</p>
              </div>
            </Link>
          </li>
        ))}
    </ul>
  );
}
