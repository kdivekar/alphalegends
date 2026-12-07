import { Suspense } from "react";
import Link from "next/link";
import { getGroupContext } from "@/lib/group";
import { loadSession } from "@/lib/sessions";
import { formatDate, formatTime } from "@/lib/format";
import { Avatar, Card, GroupLogo } from "@/components/ui";
import { TEAM_BADGE } from "@/components/team-colors";
import { STATUS_STYLES, statusLabel } from "@/components/status-badge";
import { FinishSessionButton, StartSessionButton } from "@/components/finish-session-button";
import { STATS, type SessionPlayer } from "@/lib/types";
import { describe, ratePlayer, resultFor, type Rating } from "@/lib/rating";

export default function SessionPage({ params }: PageProps<"/g/[slug]/sessions/[id]">) {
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
  const ctx = await getGroupContext(slug, `/g/${slug}/sessions/${id}`);
  const { session, teams, entries, roster } = await loadSession(ctx, id);
  const name = (pid: string) => roster.find((p) => p.id === pid)?.display_name ?? "?";
  const pots = session.player_of_session_id;
  const canScore = session.status === "live" && (ctx.isAdmin || entries.some((e) => e.player_id === ctx.me.id));

  // Player-of-the-session points with the group's weights.
  const ratings = new Map<string, Rating>(
    entries.map((e) => {
      const team = teams.find((t) => t.id === e.team_id);
      const others = teams.filter((t) => t.id !== e.team_id);
      const oppMax = others.length ? Math.max(...others.map((t) => t.goals_scored)) : null;
      const conceded = others.reduce((n, t) => n + t.goals_scored, 0);
      const result = team && oppMax !== null ? resultFor(team.goals_scored, oppMax) : null;
      return [e.player_id, ratePlayer({ ...e, result, cleanSheet: !!team && e.played_as_goalkeeper && conceded === 0 }, ctx.weights)];
    }),
  );
  const ratingOf = (e: SessionPlayer) => ratings.get(e.player_id)?.points ?? 0;

  // Within each team: most points first.
  const byTeam = (teamId: string | null) =>
    entries.filter((e) => e.team_id === teamId).sort((a, b) => (ratingOf(b) - ratingOf(a)) || b.goals - a.goals || name(a.player_id).localeCompare(name(b.player_id)));
  const unassigned = byTeam(null);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={`/g/${slug}`} className="flex items-center gap-2 text-sm text-zinc-500 hover:underline">
            <GroupLogo name={ctx.group.name} url={ctx.group.logo_url} size="xs" className="rounded-md" /> {ctx.group.name}
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{formatDate(session.session_date)}</h1>
          <p className="text-zinc-500">
            {[formatTime(session.kickoff_time), session.venue].filter(Boolean).join(" · ") || " "}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${STATUS_STYLES[session.status]}`}>{statusLabel(session.status, entries.length)}</span>
          {ctx.isAdmin && (
            <Link href={`/g/${slug}/sessions/${id}/edit`} className="rounded-xl bg-emerald-600 px-4 py-2 font-medium text-white shadow-sm hover:bg-emerald-700">
              ✏️ Edit
            </Link>
          )}
        </div>
      </div>

      {session.status === "live" && (
        <div className="flex flex-col gap-3 rounded-2xl bg-red-50 p-4 ring-1 ring-red-200 dark:bg-red-950/40 dark:ring-red-900">
          <div>
            <p className="font-semibold text-red-900 dark:text-red-200">🔴 Live now</p>
            <p className="text-sm text-red-800/90 dark:text-red-300/90">
              {canScore
                ? "You can update the score and stats while the session is live."
                : "Players in this session are updating the score and stats."}
            </p>
          </div>
          <Link href={`/g/${slug}/sessions/${id}/live`}
            className="self-start rounded-xl bg-red-600 px-4 py-2 font-medium text-white shadow-sm hover:bg-red-700">
            {canScore ? "Open live scoring" : "Watch live"}
          </Link>
        </div>
      )}

      {session.status === "scheduled" && entries.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:ring-amber-900">
          <div>
            <p className="font-semibold text-amber-900 dark:text-amber-200">📝 Draft: not counted in stats yet</p>
            <p className="text-sm text-amber-800/90 dark:text-amber-300/90">
              {ctx.isAdmin
                ? "Start the session to let its players update the score and stats from their phones, or enter everything yourself and finish it."
                : "Leaderboards and player pages only include finished sessions."}
            </p>
          </div>
          {ctx.isAdmin && (
            <div className="flex flex-wrap gap-3">
              <StartSessionButton slug={slug} sessionId={id} />
              <FinishSessionButton slug={slug} sessionId={id} variant="secondary" />
            </div>
          )}
        </div>
      )}

      {teams.length >= 2 && (
        <section className="pitch flex items-center justify-around gap-2 rounded-3xl px-4 py-6 text-center text-white shadow-lg">
          {[0, 1].map((i) => (
            <div key={teams[i].id} className={`flex-1 ${i === 1 ? "order-3" : ""}`}>
              <p className="truncate text-sm font-semibold uppercase tracking-wider text-emerald-50/90">{teams[i].name}</p>
              <p className="text-6xl font-bold tabular-nums drop-shadow">{teams[i].goals_scored}</p>
              {session.status === "completed" && (
                <p className="text-xs font-medium uppercase tracking-wider text-emerald-100/80">
                  {teams[0].goals_scored === teams[1].goals_scored ? "Draw" : teams[i].goals_scored > teams[1 - i].goals_scored ? "Winners" : "\u00a0"}
                </p>
              )}
            </div>
          ))}
          <span className="order-2 text-3xl font-light text-white/60">–</span>
        </section>
      )}

      {pots && (
        <Link href={`/g/${slug}/players/${pots}`}
          className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-amber-100 to-yellow-50 p-4 ring-1 ring-amber-200 transition hover:ring-amber-400 dark:from-amber-950 dark:to-zinc-900 dark:ring-amber-900">
          <Avatar name={name(pots)} size="lg" className="ring-4 ring-amber-300/60" />
          <div>
            <p className="text-sm font-medium text-amber-800 dark:text-amber-300">⭐ Player of the session</p>
            <p className="text-2xl font-bold tracking-tight">{name(pots)}</p>
          </div>
        </Link>
      )}

      {entries.length === 0 ? (
        <Card><p className="text-zinc-500">No players recorded yet.{ctx.isAdmin ? " Tap Edit to add who played." : ""}</p></Card>
      ) : (
        <>
          {teams.map((t, i) => <StatsTable key={t.id} slug={slug} ratings={ratings} colorIndex={i} title={t.name} rows={byTeam(t.id)} name={name} pots={pots} />)}
          {unassigned.length > 0 && <StatsTable slug={slug} ratings={ratings} title={teams.length ? "No team" : "Players"} rows={unassigned} name={name} pots={pots} />}
        </>
      )}

      {session.notes && <Card><p className="whitespace-pre-wrap text-zinc-600 dark:text-zinc-300">{session.notes}</p></Card>}
    </>
  );
}

function StatsTable({ slug, title, rows, name, pots, colorIndex, ratings }: { ratings: Map<string, Rating>; colorIndex?: number; slug: string; title: string; rows: SessionPlayer[]; name: (id: string) => string; pots: string | null }) {
  if (!rows.length) return null;
  return (
    <Card className="overflow-x-auto">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
        {colorIndex !== undefined && <span className={`rounded-full px-2.5 py-0.5 text-sm ${TEAM_BADGE[colorIndex]}`}>{title}</span>}
        {colorIndex === undefined && title}
        <span className="text-sm font-normal text-zinc-500">{rows.length} players</span>
      </h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-zinc-500">
            <th className="py-1 pr-2 font-medium">Player</th>
            {STATS.map((s) => <th key={s.key} title={s.label} className="px-2 py-1 text-right font-medium">{s.short}</th>)}
            <th title="Player-of-the-session points" className="py-1 pl-2 text-right font-medium">Pts</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {rows.map((r) => (
            <tr key={r.player_id}>
              <td className="py-2 pr-2">
                <Link href={`/g/${slug}/players/${r.player_id}`} className="inline-flex items-center gap-2 hover:underline">
                  <Avatar name={name(r.player_id)} size="xs" />{name(r.player_id)}
                </Link>
                {r.played_as_goalkeeper && <span className="ml-1.5 rounded bg-zinc-100 px-1 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">GK</span>}
                {pots === r.player_id && <span className="ml-1.5" title="Player of the session">⭐</span>}
              </td>
              {STATS.map((s) => (
                <td key={s.key} className={`px-2 py-2 text-right tabular-nums ${r[s.key] ? "font-semibold" : "text-zinc-300 dark:text-zinc-600"}`}>{r[s.key]}</td>
              ))}
              <td title={describe(ratings.get(r.player_id) ?? { points: 0, parts: [] })} className="py-2 pl-2 text-right">
                <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-bold tabular-nums text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {ratings.get(r.player_id)?.points ?? 0}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
