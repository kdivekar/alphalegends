import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getGroupContext } from "@/lib/group";
import { loadSession } from "@/lib/sessions";
import { formatDate } from "@/lib/format";
import { SessionEditor } from "./session-editor";

export default function EditSessionPage({ params }: PageProps<"/g/[slug]/sessions/[id]/edit">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6">
      <Suspense fallback={<p className="text-zinc-500">Loading session…</p>}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const ctx = await getGroupContext(slug, `/g/${slug}/sessions/${id}/edit`);
  if (!ctx.isAdmin) notFound();
  const { session, teams, entries, roster } = await loadSession(ctx, id);

  return (
    <>
      <div>
        <Link href={`/g/${slug}/sessions/${id}`} className="text-sm text-zinc-500 hover:underline">← Back to session</Link>
        <h1 className="text-2xl font-bold">Edit session · {formatDate(session.session_date)}</h1>
      </div>
      <SessionEditor slug={slug} session={session} teams={teams} roster={roster} entries={entries} weights={ctx.weights} />
    </>
  );
}
