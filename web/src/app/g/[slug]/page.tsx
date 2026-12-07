import { Suspense } from "react";
import Link from "next/link";
import { getGroupContext } from "@/lib/group";
import { formatMonthLong, formatTime, monthToParam } from "@/lib/format";
import { loadMonths } from "@/lib/months";
import { Avatar, Card, GroupLogo, SectionTitle } from "@/components/ui";
import { InviteCard } from "@/components/invite-card";
import { STATUS_STYLES, statusLabel } from "@/components/status-badge";
import { TEAM_TEXT } from "@/components/team-colors";
import type { Player, SessionStatus } from "@/lib/types";

type SessionRow = {
  id: string;
  session_date: string;
  kickoff_time: string | null;
  venue: string | null;
  status: SessionStatus;
  session_teams: { name: string; goals_scored: number }[];
  session_players: { count: number }[];
};

type CareerRow = {
  player_id: string;
  display_name: string;
  appearances: number;
  goals: number;
  assists: number;
  saves: number;
  wins: number;
  player_of_session_awards: number;
  points: number;
};

const MEDALS = ["🥇", "🥈", "🥉"];

export default function GroupPage({ params }: PageProps<"/g/[slug]">) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 p-4 sm:p-6">
      <Suspense fallback={<div className="pitch h-44 animate-pulse rounded-3xl" />}>
        <Group params={params} />
      </Suspense>
    </main>
  );
}

async function Group({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await getGroupContext(slug);
  const { supabase, group, me, isAdmin } = ctx;

  const [{ data: sessions }, { data: careerStats }, { data: players }, { count: completedCount }, { data: careerPoints }, { months }] = await Promise.all([
    supabase
      .from("sessions")
      .select("id, session_date, kickoff_time, venue, status, session_teams(name, goals_scored), session_players!session_players_group_id_session_id_fkey(count)")
      .eq("group_id", group.id)
      .order("session_date", { ascending: false })
      .order("created_at", { referencedTable: "session_teams" })
      .order("id", { referencedTable: "session_teams" })
      .limit(8)
      .returns<SessionRow[]>(),
    supabase
      .from("player_career_stats")
      .select("player_id, display_name, appearances, goals, assists, saves, wins, player_of_session_awards")
      .eq("group_id", group.id)
      .gt("appearances", 0)
      .returns<Omit<CareerRow, "points">[]>(),
    supabase
      .from("players").select("id, display_name, role, user_id, is_active")
      .eq("group_id", group.id).order("display_name").returns<Player[]>(),
    supabase
      .from("sessions").select("id", { count: "exact", head: true })
      .eq("group_id", group.id).eq("status", "completed"),
    supabase.from("player_career_points").select("player_id, points").eq("group_id", group.id)
      .returns<{ player_id: string; points: number }[]>(),
    loadMonths(ctx),
  ]);
  const pointsByPlayer = new Map((careerPoints ?? []).map((r) => [r.player_id, r.points]));
  const career: CareerRow[] | null = careerStats
    ? (careerStats as Omit<CareerRow, "points">[]).map((c) => ({ ...c, points: pointsByPlayer.get(c.player_id) ?? 0 }))
    : null;
  const latestMonth = months[0];
  const monthWinner = latestMonth?.standings.find((r) => r.player_id === latestMonth.winnerId);
  const monthLeader = latestMonth?.standings[0];

  const appearances = new Map((career ?? []).map((c) => [c.player_id, c.appearances]));
  const totalGoals = (career ?? []).reduce((n, c) => n + c.goals, 0);
  const activePlayers = (players ?? []).filter((p) => p.is_active);

  return (
    <>
      {/* Banner */}
      <section className="pitch relative overflow-hidden rounded-3xl p-5 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-4">
            <GroupLogo name={group.name} url={group.logo_url} size="xl" className="ring-4 ring-white/20" />
            <div>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{group.name}</h1>
              <p className="text-emerald-100/90">You play as <b className="font-semibold text-white">{me.display_name}</b> · {me.role}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <Link href={`/g/${slug}/sessions/new`}
                className="rounded-xl bg-white px-4 py-2 font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-50">
                + New session
              </Link>
            )}
            <Link href={`/g/${slug}/settings`}
              className="rounded-xl bg-white/10 px-4 py-2 font-medium text-white ring-1 ring-white/30 backdrop-blur transition hover:bg-white/20">
              ⚙ Settings
            </Link>
          </div>
        </div>
        <dl className="mt-6 grid grid-cols-3 gap-2 sm:max-w-md">
          {[
            ["Players", activePlayers.length],
            ["Sessions", completedCount ?? 0],
            ["Goals", totalGoals],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-black/15 px-3 py-2 ring-1 ring-white/10">
              <dt className="text-xs uppercase tracking-wider text-emerald-100/80">{label}</dt>
              <dd className="text-2xl font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Player of the month */}
      {latestMonth && (monthWinner ?? monthLeader) && (
        <Link href={`/g/${slug}/months/${monthToParam(latestMonth.month)}`}
          className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-violet-100 to-fuchsia-50 p-4 ring-1 ring-violet-200 transition hover:ring-violet-400 dark:from-violet-950 dark:to-zinc-900 dark:ring-violet-900">
          <Avatar name={(monthWinner ?? monthLeader)!.display_name} size="lg" className="ring-4 ring-violet-300/60" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-violet-800 dark:text-violet-300">
              🏅 {monthWinner ? "Player of the month" : "Leading the month"} · {formatMonthLong(latestMonth.month)}
            </p>
            <p className="truncate text-2xl font-bold tracking-tight">{(monthWinner ?? monthLeader)!.display_name}</p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {(monthWinner ?? monthLeader)!.points} pts{!monthWinner && isAdmin ? " · tap to award" : ""}
            </p>
          </div>
          <span className="shrink-0 text-sm text-violet-700 dark:text-violet-300">All months →</span>
        </Link>
      )}

      {/* Recent sessions */}
      <section className="flex flex-col gap-3">
        <SectionTitle>Recent sessions</SectionTitle>
        {!sessions?.length ? (
          <Card className="text-center">
            <p className="text-4xl">⚽</p>
            <p className="mt-2 font-medium">No sessions yet</p>
            <p className="text-sm text-zinc-500">{isAdmin ? "Record your first game with “New session”." : "Your organiser will add the first game soon."}</p>
          </Card>
        ) : (
          <ul className="flex flex-col gap-2">
            {sessions.map((s) => <SessionItem key={s.id} slug={slug} s={s} />)}
          </ul>
        )}
      </section>

      {/* Leaderboards */}
      {!!career?.length && (
        <section className="flex flex-col gap-3">
          <SectionTitle aside="All time">Leaderboards</SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Leaderboard title="Most points" icon="💯" rows={career} stat="points" slug={slug} />
            <Leaderboard title="Top scorers" icon="⚽" rows={career} stat="goals" slug={slug} />
            <Leaderboard title="Most assists" icon="🎯" rows={career} stat="assists" slug={slug} />
            <Leaderboard title="Player of the session" icon="⭐" rows={career} stat="player_of_session_awards" slug={slug} />
            <Leaderboard title="Most wins" icon="🏆" rows={career} stat="wins" slug={slug} />
            <Leaderboard title="Most saves" icon="🧤" rows={career} stat="saves" slug={slug} />
          </div>
        </section>
      )}

      {/* Players */}
      <section className="flex flex-col gap-3">
        <SectionTitle aside={`${players?.length ?? 0} in the group`}>Players</SectionTitle>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {players?.map((p) => (
            <li key={p.id}>
              <Link href={`/g/${slug}/players/${p.id}`}
                className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-zinc-900/5 transition hover:ring-emerald-600 dark:bg-zinc-900 dark:ring-white/10 ${p.is_active ? "" : "opacity-50"}`}>
                <Avatar name={p.display_name} size="md" />
                <div className="min-w-0">
                  <p className="truncate font-medium">{p.display_name}</p>
                  <p className="text-xs text-zinc-500">
                    {appearances.get(p.id) ?? 0} {(appearances.get(p.id) ?? 0) === 1 ? "app" : "apps"} · {p.user_id ? p.role : "guest"}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {isAdmin && <InviteCard code={group.invite_code} />}
    </>
  );
}

function SessionItem({ slug, s }: { slug: string; s: SessionRow }) {
  const d = new Date(`${s.session_date}T00:00:00Z`);
  const day = d.toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric" });
  const month = d.toLocaleDateString("en-GB", { timeZone: "UTC", month: "short" });
  const weekday = d.toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "long" });
  const [a, b] = s.session_teams;
  const playerCount = s.session_players[0]?.count ?? 0;
  const showScore = a && b && playerCount > 0 && s.status !== "cancelled";
  const finished = s.status === "completed";

  return (
    <li>
      <Link href={`/g/${slug}/sessions/${s.id}${s.status === "live" ? "/live" : ""}`}
        className="flex items-center gap-4 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-zinc-900/5 transition hover:ring-emerald-600 dark:bg-zinc-900 dark:ring-white/10">
        <div className="flex w-14 shrink-0 flex-col items-center rounded-xl bg-emerald-50 py-1.5 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          <span className="text-xl font-bold leading-none">{day}</span>
          <span className="text-xs font-medium uppercase">{month}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{weekday}</p>
          <p className="truncate text-sm text-zinc-500">
            {[formatTime(s.kickoff_time), s.venue, `${s.session_players[0]?.count ?? 0} players`].filter(Boolean).join(" · ")}
          </p>
        </div>
        {showScore ? (
          <div className="flex shrink-0 items-center gap-2 text-right text-sm">
            <span className={`hidden max-w-24 truncate font-medium sm:inline ${TEAM_TEXT[0]}`}>{a.name}</span>
            <span className={`rounded-lg px-2.5 py-1 font-bold tabular-nums ${finished ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"}`}>
              {a.goals_scored} – {b.goals_scored}
            </span>
            <span className={`hidden max-w-24 truncate font-medium sm:inline ${TEAM_TEXT[1]}`}>{b.name}</span>
            {!finished && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[s.status]}`}>{statusLabel(s.status, playerCount)}</span>}
          </div>
        ) : (
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[s.status]}`}>{statusLabel(s.status, playerCount)}</span>
        )}
      </Link>
    </li>
  );
}

function Leaderboard({ title, icon, rows, stat, slug }: { title: string; icon: string; rows: CareerRow[]; stat: keyof CareerRow; slug: string }) {
  const top = rows
    .filter((r) => Number(r[stat]) > 0)
    .sort((a, b) => Number(b[stat]) - Number(a[stat]) || a.display_name.localeCompare(b.display_name))
    .slice(0, 5);
  return (
    <Card className="flex flex-col gap-3">
      <h3 className="flex items-center gap-2 font-semibold">
        <span className="flex size-8 items-center justify-center rounded-lg bg-zinc-100 dark:bg-zinc-800">{icon}</span>
        {title}
      </h3>
      {top.length === 0 ? (
        <p className="text-sm text-zinc-500">Nobody yet</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {top.map((r, i) => (
            <li key={r.player_id}>
              <Link href={`/g/${slug}/players/${r.player_id}`}
                className={`flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm transition hover:bg-zinc-100 dark:hover:bg-zinc-800 ${i === 0 ? "bg-amber-50 dark:bg-amber-950/40" : ""}`}>
                <span className="w-5 text-center">{MEDALS[i] ?? <span className="text-zinc-400">{i + 1}</span>}</span>
                <Avatar name={r.display_name} size="xs" />
                <span className={`flex-1 truncate ${i === 0 ? "font-semibold" : ""}`}>{r.display_name}</span>
                <b className="tabular-nums">{String(r[stat])}</b>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
