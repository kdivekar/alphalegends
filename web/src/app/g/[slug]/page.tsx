import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/site-url";
import { Card } from "@/components/ui";
import { CopyButton } from "@/components/copy-button";

type Player = { id: string; display_name: string; role: string; user_id: string | null; is_active: boolean };

export default function GroupPage({ params }: PageProps<"/g/[slug]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 p-6">
      <Suspense fallback={<p className="text-zinc-500">Loading group…</p>}>
        <Group params={params} />
      </Suspense>
    </main>
  );
}

async function Group({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUser(`/g/${slug}`);
  const supabase = await createClient();

  // RLS only returns the group if the user is a member, so non-members get a 404.
  const { data: group } = await supabase
    .from("groups").select("id, name, invite_code").eq("slug", slug).maybeSingle();
  if (!group) notFound();

  const { data: players } = await supabase
    .from("players").select("id, display_name, role, user_id, is_active")
    .eq("group_id", group.id).order("display_name")
    .returns<Player[]>();

  const me = players?.find((p) => p.user_id === user.id);
  const isAdmin = me?.role === "owner" || me?.role === "admin";
  const inviteLink = `${await siteUrl()}/join/${group.invite_code}`;

  return (
    <>
      <div>
        <h1 className="text-3xl font-bold">{group.name}</h1>
        <p className="text-zinc-500">You play as {me?.display_name} · {me?.role}</p>
      </div>

      {isAdmin && (
        <Card>
          <h2 className="mb-1 text-lg font-semibold">Invite players</h2>
          <p className="mb-4 text-sm text-zinc-500">
            Share this link. Anyone with it can join after signing up. Invite code: <code className="font-mono">{group.invite_code}</code>
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <code className="flex-1 truncate rounded-lg bg-zinc-100 px-3 py-2 font-mono text-sm dark:bg-zinc-800">{inviteLink}</code>
            <CopyButton text={inviteLink} label="Copy link" />
          </div>
        </Card>
      )}

      <Card>
        <h2 className="mb-4 text-lg font-semibold">Players ({players?.length ?? 0})</h2>
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {players?.map((p) => (
            <li key={p.id} className="flex items-center justify-between py-2">
              <span className={p.is_active ? "" : "text-zinc-400 line-through"}>{p.display_name}</span>
              <span className="text-xs uppercase tracking-wide text-zinc-500">
                {p.user_id ? p.role : "guest"}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
