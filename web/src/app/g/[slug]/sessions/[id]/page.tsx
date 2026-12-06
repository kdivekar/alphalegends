import { Suspense } from "react";
import Link from "next/link";
import { getGroupContext } from "@/lib/group";
import { loadSession } from "@/lib/sessions";
import { formatDate, formatTime } from "@/lib/format";
import { Card } from "@/components/ui";
import { STATUS_STYLES } from "@/components/status-badge";
import { STATS, type SessionPlayer } from "@/lib/types";

export default function SessionPage({ params }: PageProps<"/g/[slug]/sessions/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
      <Suspense fallback={<p className="text-zinc-500">Loading session…</p>}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const ctx = await getGroupContext(slug, `/g/${slug}/sessions/${id}`);
  const { session, teams, entries, roster } = await loadSession(ctx, id);
  const name = (pid: string) => roster.find((p) => p.id === pid)?.display_name ?? "?";
  const pots = session.player_of_session_id;
  const byTeam = (teamId: string | null) =>
    entries.filter((e) => e.team_id === teamId).sort((a, b) => b.goals - a.goals || name(a.player_id).localeCompare(name(b.player_id)));
  const unassigned = byTeam(null);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={`/g/${slug}`} className="text-sm text-zinc-500 hover:underline">← {ctx.group.name}</Link>
          <h1 className="text-2xl font-bold">{formatDate(session.session_date)}</h1>
          <p className="text-zinc-500">
            {[formatTime(session.kickoff_time), session.venue].filter(Boolean).join(" · ") || " "}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[session.status]}`}>{session.status}</span>
          {ctx.isAdmin && (
            <Link href={`/g/${slug}/sessions/${id}/edit`} className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-700">
              Edit
            </Link>
          )}
        </div>
      </div>

      {teams.length >= 2 && (
        <Card className="flex items-center justify-around text-center">
          <div className="flex-1"><p className="font-medium">{teams[0].name}</p><p className="text-5xl font-bold tabular-nums">{teams[0].goals_scored}</p></div>
          <span className="text-2xl text-zinc-400">–</span>
          <div className="flex-1"><p className="font-medium">{teams[1].name}</p><p className="text-5xl font-bold tabular-nums">{teams[1].goals_scored}</p></div>
        </Card>
      )}

      {pots && (
        <Card className="text-center">
          <p className="text-sm text-zinc-500">⭐ Player of the session</p>
          <Link href={`/g/${slug}/players/${pots}`} className="text-2xl font-bold hover:underline">{name(pots)}</Link>
        </Card>
      )}

      {entries.length === 0 ? (
        <Card><p className="text-zinc-500">No players recorded yet.{ctx.isAdmin ? " Tap Edit to add who played." : ""}</p></Card>
      ) : (
        <>
          {teams.map((t) => <StatsTable key={t.id} slug={slug} title={t.name} rows={byTeam(t.id)} name={name} pots={pots} />)}
          {unassigned.length > 0 && <StatsTable slug={slug} title={teams.length ? "No team" : "Players"} rows={unassigned} name={name} pots={pots} />}
        </>
      )}

      {session.notes && <Card><p className="whitespace-pre-wrap text-zinc-600 dark:text-zinc-300">{session.notes}</p></Card>}
    </>
  );
}

function StatsTable({ slug, title, rows, name, pots }: { slug: string; title: string; rows: SessionPlayer[]; name: (id: string) => string; pots: string | null }) {
  if (!rows.length) return null;
  return (
    <Card className="overflow-x-auto">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-zinc-500">
            <th className="py-1 pr-2 font-medium">Player</th>
            {STATS.map((s) => <th key={s.key} title={s.label} className="px-2 py-1 text-right font-medium">{s.short}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {rows.map((r) => (
            <tr key={r.player_id}>
              <td className="py-2 pr-2">
                <Link href={`/g/${slug}/players/${r.player_id}`} className="hover:underline">{name(r.player_id)}</Link>
                {r.played_as_goalkeeper && <span className="ml-1.5 rounded bg-zinc-100 px-1 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">GK</span>}
                {pots === r.player_id && <span className="ml-1.5" title="Player of the session">⭐</span>}
              </td>
              {STATS.map((s) => (
                <td key={s.key} className={`px-2 py-2 text-right tabular-nums ${r[s.key] ? "font-semibold" : "text-zinc-300 dark:text-zinc-600"}`}>{r[s.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
