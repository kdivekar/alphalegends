import { Suspense } from "react";
import Link from "next/link";
import { getGroupContext } from "@/lib/group";
import { siteUrl } from "@/lib/site-url";
import { formatDate, formatTime } from "@/lib/format";
import { Card } from "@/components/ui";
import { CopyButton } from "@/components/copy-button";
import { STATUS_STYLES } from "@/components/status-badge";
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
};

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
  const ctx = await getGroupContext(slug);
  const { supabase, group, me, isAdmin } = ctx;

  const [{ data: sessions }, { data: career }, { data: players }] = await Promise.all([
    supabase
      .from("sessions")
      .select("id, session_date, kickoff_time, venue, status, session_teams(name, goals_scored), session_players!session_players_group_id_session_id_fkey(count)")
      .eq("group_id", group.id)
      .order("session_date", { ascending: false })
      .order("created_at", { referencedTable: "session_teams" })
      .limit(10)
      .returns<SessionRow[]>(),
    supabase
      .from("player_career_stats")
      .select("player_id, display_name, appearances, goals, assists, saves, wins, player_of_session_awards")
      .eq("group_id", group.id)
      .gt("appearances", 0)
      .returns<CareerRow[]>(),
    supabase
      .from("players").select("id, display_name, role, user_id, is_active")
      .eq("group_id", group.id).order("display_name").returns<Player[]>(),
  ]);

  const appearances = new Map((career ?? []).map((c) => [c.player_id, c.appearances]));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{group.name}</h1>
          <p className="text-zinc-500">You play as {me.display_name} · {me.role}</p>
        </div>
        {isAdmin && (
          <Link href={`/g/${slug}/sessions/new`} className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-700">
            + New session
          </Link>
        )}
      </div>

      {/* Recent sessions */}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Recent sessions</h2>
        {!sessions?.length ? (
          <Card><p className="text-zinc-500">No sessions yet.{isAdmin ? " Start one with “New session”." : ""}</p></Card>
        ) : (
          <ul className="flex flex-col gap-2">
            {sessions.map((s) => (
              <li key={s.id}>
                <Link href={`/g/${slug}/sessions/${s.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 px-4 py-3 transition hover:border-emerald-600 dark:border-zinc-800">
                  <div>
                    <p className="font-medium">{formatDate(s.session_date)}</p>
                    <p className="text-sm text-zinc-500">
                      {[formatTime(s.kickoff_time), s.venue, `${s.session_players[0]?.count ?? 0} players`].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-right">
                    {s.session_teams.length >= 2 && s.status === "completed" && (
                      <p className="text-sm tabular-nums">
                        {s.session_teams[0].name} <b className="text-lg">{s.session_teams[0].goals_scored}–{s.session_teams[1].goals_scored}</b> {s.session_teams[1].name}
                      </p>
                    )}
                    {s.status !== "completed" && (
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[s.status]}`}>{s.status}</span>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Leaderboards */}
      {!!career?.length && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Leaderboards <span className="text-sm font-normal text-zinc-500">· all time</span></h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Leaderboard title="⚽ Top scorers" rows={career} stat="goals" slug={slug} />
            <Leaderboard title="🅰️ Most assists" rows={career} stat="assists" slug={slug} />
            <Leaderboard title="⭐ Player of the session" rows={career} stat="player_of_session_awards" slug={slug} />
            <Leaderboard title="🧤 Most saves" rows={career} stat="saves" slug={slug} />
            <Leaderboard title="🏆 Most wins" rows={career} stat="wins" slug={slug} />
            <Leaderboard title="📅 Most appearances" rows={career} stat="appearances" slug={slug} />
          </div>
        </section>
      )}

      {/* Players */}
      <Card>
        <h2 className="mb-4 text-lg font-semibold">Players ({players?.length ?? 0})</h2>
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {players?.map((p) => (
            <li key={p.id} className="flex items-center justify-between py-2">
              <Link href={`/g/${slug}/players/${p.id}`} className={`hover:underline ${p.is_active ? "" : "text-zinc-400 line-through"}`}>{p.display_name}</Link>
              <span className="text-xs uppercase tracking-wide text-zinc-500">
                {appearances.get(p.id) ?? 0} apps · {p.user_id ? p.role : "guest"}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {isAdmin && <InviteCard code={group.invite_code} />}
    </>
  );
}

function Leaderboard({ title, rows, stat, slug }: { title: string; rows: CareerRow[]; stat: keyof CareerRow; slug: string }) {
  const top = rows
    .filter((r) => Number(r[stat]) > 0)
    .sort((a, b) => Number(b[stat]) - Number(a[stat]) || a.display_name.localeCompare(b.display_name))
    .slice(0, 5);
  return (
    <Card>
      <h3 className="mb-3 font-semibold">{title}</h3>
      {top.length === 0 ? (
        <p className="text-sm text-zinc-500">Nobody yet</p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {top.map((r, i) => (
            <li key={r.player_id} className="flex items-center justify-between text-sm">
              <span><span className="inline-block w-5 text-zinc-400">{i + 1}</span><Link href={`/g/${slug}/players/${r.player_id}`} className="hover:underline">{r.display_name}</Link></span>
              <b className="tabular-nums">{String(r[stat])}</b>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

async function InviteCard({ code }: { code: string }) {
  const link = `${await siteUrl()}/join/${code}`;
  return (
    <Card>
      <h2 className="mb-1 text-lg font-semibold">Invite players</h2>
      <p className="mb-4 text-sm text-zinc-500">
        Share this link. Anyone with it can join after signing up. Invite code: <code className="font-mono">{code}</code>
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <code className="flex-1 truncate rounded-lg bg-zinc-100 px-3 py-2 font-mono text-sm dark:bg-zinc-800">{link}</code>
        <CopyButton text={link} label="Copy link" />
      </div>
    </Card>
  );
}
