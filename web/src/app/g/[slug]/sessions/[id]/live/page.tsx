import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { getGroupContext } from "@/lib/group";
import { loadSession } from "@/lib/sessions";
import { formatDate } from "@/lib/format";
import { Card, GroupLogo } from "@/components/ui";
import { FinishSessionButton } from "@/components/finish-session-button";
import { LiveScoring } from "./live-scoring";

export const metadata: Metadata = { title: "Live scoring · Kickabout" };

export default function LivePage({ params }: PageProps<"/g/[slug]/sessions/[id]/live">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-4 sm:p-6">
      <Suspense fallback={<p className="text-zinc-500">Loading live session…</p>}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const ctx = await getGroupContext(slug, `/g/${slug}/sessions/${id}/live`);
  const { session, teams, entries, roster } = await loadSession(ctx, id);
  const back = `/g/${slug}/sessions/${id}`;

  const header = (
    <div>
      <Link href={back} className="flex items-center gap-2 text-sm text-zinc-500 hover:underline">
        <GroupLogo name={ctx.group.name} url={ctx.group.logo_url} size="xs" className="rounded-md" /> {ctx.group.name} · {formatDate(session.session_date)}
      </Link>
    </div>
  );

  if (session.status !== "live") {
    return (
      <>
        {header}
        <Card className="flex flex-col items-start gap-3">
          <p className="text-lg font-semibold">
            {session.status === "completed" ? "🏁 This session has ended." : "This session hasn't started yet."}
          </p>
          <p className="text-zinc-500">
            {session.status === "completed"
              ? "The final score and stats are on the session page."
              : "Live scoring opens when the organiser starts the session."}
          </p>
          <Link href={back} className="font-medium text-emerald-700 underline dark:text-emerald-400">Go to the session</Link>
        </Card>
      </>
    );
  }

  const playing = entries.some((e) => e.player_id === ctx.me.id);
  const canScore = ctx.isAdmin || playing;
  const names = Object.fromEntries(roster.map((p) => [p.id, p.display_name]));

  return (
    <>
      {header}
      <LiveScoring
        slug={slug}
        sessionId={id}
        teams={teams}
        entries={entries}
        names={names}
        canScore={canScore}
        meId={ctx.me.id}
      />
      {ctx.isAdmin && (
        <Card className="flex flex-col gap-3">
          <div>
            <p className="font-semibold">Organiser</p>
            <p className="text-sm text-zinc-500">
              End the session when the game is over: scoring closes and it counts in stats. You can still correct
              anything afterwards and pick the player of the session in{" "}
              <Link href={`${back}/edit`} className="underline">Edit</Link>.
            </p>
          </div>
          <FinishSessionButton slug={slug} sessionId={id} label="🏁 End session & count in stats"
            confirmText="End the session? Players won't be able to update it any more." />
        </Card>
      )}
    </>
  );
}
