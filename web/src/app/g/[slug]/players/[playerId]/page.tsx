import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getGroupContext } from "@/lib/group";
import { formatDate, formatMonth } from "@/lib/format";
import { Avatar, Card, GroupLogo } from "@/components/ui";
import { STATS, type Player } from "@/lib/types";

type Career = {
  appearances: number; goals: number; assists: number; goal_contributions: number;
  saves: number; blocks: number; own_goals: number;
  wins: number; draws: number; losses: number; win_pct: number | null;
  clean_sheets: number; player_of_session_awards: number; player_of_month_awards: number;
  goals_per_game: number | null; first_session: string | null; last_session: string | null;
};

type Game = {
  session_id: string; session_date: string; team_name: string | null; played_as_goalkeeper: boolean;
  goals: number; assists: number; saves: number; blocks: number; own_goals: number;
  team_goals: number | null; goals_conceded: number | null; result: "W" | "D" | "L" | null;
  clean_sheet: boolean; is_player_of_session: boolean;
};

type Month = {
  month: string; appearances: number; goals: number; assists: number; saves: number; blocks: number;
  own_goals: number; wins: number; draws: number; losses: number; player_of_session_awards: number;
};

const RESULT_STYLES = {
  W: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  D: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  L: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
};

export default function PlayerPage({ params }: PageProps<"/g/[slug]/players/[playerId]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6">
      <Suspense fallback={<p className="text-zinc-500">Loading player…</p>}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: { params: Promise<{ slug: string; playerId: string }> }) {
  const { slug, playerId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(playerId)) notFound();
  const { supabase, group, me } = await getGroupContext(slug, `/g/${slug}/players/${playerId}`);

  const [{ data: player }, { data: career }, { data: games }, { data: months }, { data: awards }, { data: monthPoints }, { data: careerPoints }] = await Promise.all([
    supabase.from("players").select("id, display_name, role, user_id, is_active")
      .eq("id", playerId).eq("group_id", group.id).maybeSingle<Player>(),
    supabase.from("player_career_stats").select("*").eq("player_id", playerId).maybeSingle<Career>(),
    supabase.from("player_session_stats").select("*").eq("player_id", playerId)
      .order("session_date", { ascending: false }).returns<Game[]>(),
    supabase.from("player_monthly_stats").select("*").eq("player_id", playerId)
      .order("month", { ascending: false }).returns<Month[]>(),
    supabase.from("monthly_awards").select("month").eq("player_id", playerId)
      .order("month", { ascending: false }).returns<{ month: string }[]>(),
    supabase.from("player_monthly_points").select("month, points").eq("player_id", playerId)
      .returns<{ month: string; points: number }[]>(),
    supabase.from("player_career_points").select("points").eq("player_id", playerId).maybeSingle<{ points: number }>(),
  ]);
  const pointsInMonth = new Map((monthPoints ?? []).map((m) => [m.month, m.points]));
  if (!player) notFound();

  const c = career;
  const potmMonths = new Set((awards ?? []).map((a) => a.month));
  const tiles: [string, string | number][] = c ? [
    ["Points", careerPoints?.points ?? 0],
    ["Apps", c.appearances],
    ["Goals", c.goals],
    ["Assists", c.assists],
    ["G + A", c.goal_contributions],
    ["Saves", c.saves],
    ["Blocks", c.blocks],
    ["Clean sheets", c.clean_sheets],
    ["Goals / game", c.goals_per_game ?? "–"],
    ["Points / game", c.appearances ? Math.round(((careerPoints?.points ?? 0) / c.appearances) * 10) / 10 : "–"],
  ] : [];

  return (
    <>
      <section className="pitch flex items-center gap-4 rounded-3xl p-5 text-white shadow-lg sm:p-6">
        <Avatar name={player.display_name} size="xl" className="ring-4 ring-white/25" />
        <div className="min-w-0">
          <Link href={`/g/${slug}`} className="flex items-center gap-1.5 text-sm text-emerald-100/90 hover:underline">
            <GroupLogo name={group.name} url={group.logo_url} size="xs" className="rounded-md" /> {group.name}
          </Link>
          <h1 className="truncate text-3xl font-bold tracking-tight">{player.display_name}</h1>
          <p className="text-sm text-emerald-100/90">
            {player.user_id ? player.role : "guest"}
            {player.id === me.id && " · you"}
            {!player.is_active && " · inactive"}
            {c?.first_session && ` · playing since ${formatDate(c.first_session)}`}
          </p>
        </div>
      </section>

      {!c || c.appearances === 0 ? (
        <Card><p className="text-zinc-500">No completed sessions yet. Stats appear here after their first game.</p></Card>
      ) : (
        <>
          {/* Awards + record */}
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <Card className="px-2 bg-gradient-to-br from-amber-50 to-white text-center dark:from-amber-950/50 dark:to-zinc-900">
              <p className="text-xs text-zinc-500 sm:text-sm">⭐ <span className="hidden sm:inline">Player of the session</span><span className="sm:hidden">POTS</span></p>
              <p className="text-2xl font-bold sm:text-3xl">{c.player_of_session_awards}</p>
            </Card>
            <Card className="px-2 bg-gradient-to-br from-violet-50 to-white text-center dark:from-violet-950/50 dark:to-zinc-900">
              <p className="text-xs text-zinc-500 sm:text-sm">🏅 <span className="hidden sm:inline">Player of the month</span><span className="sm:hidden">POTM</span></p>
              <p className="text-2xl font-bold sm:text-3xl">{c.player_of_month_awards}</p>
            </Card>
            <Card className="px-2 text-center">
              <p className="text-xs text-zinc-500 sm:text-sm">W – D – L</p>
              <p className="text-2xl font-bold tabular-nums sm:text-3xl">{c.wins}–{c.draws}–{c.losses}</p>
              {c.win_pct !== null && <p className="text-xs text-zinc-500 sm:text-sm">{c.win_pct}% wins</p>}
            </Card>
          </div>

          {/* Career tiles */}
          <Card>
            <h2 className="mb-4 text-lg font-semibold">Career</h2>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {tiles.map(([label, value]) => (
                <div key={label} className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800/60">
                  <dt className="text-sm text-zinc-500">{label}</dt>
                  <dd className="text-2xl font-bold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {/* By month */}
          {!!months?.length && (
            <Card className="overflow-x-auto">
              <h2 className="mb-3 text-lg font-semibold">By month</h2>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-zinc-500">
                    <th className="py-1 pr-2 font-medium">Month</th>
                    <th className="px-2 py-1 text-right font-medium" title="Points">Pts</th>
                    <th className="px-2 py-1 text-right font-medium" title="Appearances">Apps</th>
                    {STATS.map((s) => <th key={s.key} title={s.label} className="px-2 py-1 text-right font-medium">{s.short}</th>)}
                    <th className="whitespace-nowrap px-2 py-1 text-right font-medium">W-D-L</th>
                    <th className="px-2 py-1 text-right font-medium" title="Player of the session">⭐</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {months.map((m) => (
                    <tr key={m.month}>
                      <td className="py-2 pr-2 whitespace-nowrap">
                        {formatMonth(m.month)}
                        {potmMonths.has(m.month) && <span className="ml-1.5" title="Player of the month">🏅</span>}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-bold tabular-nums text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{pointsInMonth.get(m.month) ?? 0}</span>
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">{m.appearances}</td>
                      {STATS.map((s) => (
                        <td key={s.key} className={`px-2 py-2 text-right tabular-nums ${m[s.key] ? "font-semibold" : "text-zinc-300 dark:text-zinc-600"}`}>{m[s.key]}</td>
                      ))}
                      <td className="px-2 py-2 text-right tabular-nums whitespace-nowrap">{m.wins}-{m.draws}-{m.losses}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{m.player_of_session_awards || ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {/* Game log */}
          <Card className="overflow-x-auto">
            <h2 className="mb-3 text-lg font-semibold">Game by game</h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-zinc-500">
                  <th className="py-1 pr-2 font-medium">Date</th>
                  <th className="px-2 py-1 font-medium">Result</th>
                  {STATS.map((s) => <th key={s.key} title={s.label} className="px-2 py-1 text-right font-medium">{s.short}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {games?.map((g) => (
                  <tr key={g.session_id}>
                    <td className="py-2 pr-2 whitespace-nowrap">
                      <Link href={`/g/${slug}/sessions/${g.session_id}`} className="hover:underline">
                        {formatDate(g.session_date, { year: false })}
                      </Link>
                      {g.is_player_of_session && <span className="ml-1.5" title="Player of the session">⭐</span>}
                      {g.played_as_goalkeeper && <span className="ml-1.5 rounded bg-zinc-100 px-1 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">GK</span>}
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      {g.result ? (
                        <span title={g.team_name ?? undefined}>
                          <span className={`mr-1.5 inline-block w-5 rounded text-center text-xs font-bold ${RESULT_STYLES[g.result]}`}>{g.result}</span>
                          <span className="tabular-nums">{g.team_goals}–{g.goals_conceded}</span>
                          {g.clean_sheet && <span className="ml-1.5 text-xs text-zinc-500">CS</span>}
                        </span>
                      ) : <span className="text-zinc-400">–</span>}
                    </td>
                    {STATS.map((s) => (
                      <td key={s.key} className={`px-2 py-2 text-right tabular-nums ${g[s.key] ? "font-semibold" : "text-zinc-300 dark:text-zinc-600"}`}>{g[s.key]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </>
  );
}
