import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getGroupContext } from "@/lib/group";
import { loadMonths } from "@/lib/months";
import { formatMonthLong, monthToParam, paramToMonth } from "@/lib/format";
import { Avatar, Card, GroupLogo, SectionTitle } from "@/components/ui";
import { AwardControl } from "../award-control";

export default function MonthPage({ params }: PageProps<"/g/[slug]/months/[month]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6">
      <Suspense fallback={<p className="text-zinc-500">Loading month…</p>}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: { params: Promise<{ slug: string; month: string }> }) {
  const { slug, month: monthParam } = await params;
  const month = paramToMonth(monthParam);
  if (!month) notFound();
  const ctx = await getGroupContext(slug, `/g/${slug}/months/${monthParam}`);
  const { months } = await loadMonths(ctx);

  const index = months.findIndex((m) => m.month === month);
  const current = months[index];
  const newer = index > 0 ? months[index - 1] : null;
  const older = index >= 0 && index < months.length - 1 ? months[index + 1] : null;
  const standings = current?.standings ?? [];
  const winner = standings.find((r) => r.player_id === current?.winnerId) ?? null;
  const top = standings[0];
  const tied = top ? standings.filter((r) => r.points === top.points).length > 1 : false;
  const suggestedId = top && top.points > 0 ? top.player_id : null;

  return (
    <>
      <div>
        <Link href={`/g/${slug}/months`} className="flex items-center gap-2 text-sm text-zinc-500 hover:underline">
          <GroupLogo name={ctx.group.name} url={ctx.group.logo_url} size="xs" className="rounded-md" /> All months
        </Link>
        <div className="mt-1 flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight">🏅 {formatMonthLong(month)}</h1>
          <nav className="flex gap-1 text-sm">
            {older ? <Link href={`/g/${slug}/months/${monthToParam(older.month)}`} className="rounded-lg px-2 py-1 ring-1 ring-zinc-300 hover:bg-zinc-100 dark:ring-zinc-700 dark:hover:bg-zinc-800">←</Link> : null}
            {newer ? <Link href={`/g/${slug}/months/${monthToParam(newer.month)}`} className="rounded-lg px-2 py-1 ring-1 ring-zinc-300 hover:bg-zinc-100 dark:ring-zinc-700 dark:hover:bg-zinc-800">→</Link> : null}
          </nav>
        </div>
      </div>

      {!current ? (
        <Card><p className="text-zinc-500">No finished sessions in {formatMonthLong(month)}.</p></Card>
      ) : (
        <>
          {winner ? (
            <Link href={`/g/${slug}/players/${winner.player_id}`}
              className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-violet-100 to-fuchsia-50 p-5 ring-1 ring-violet-200 transition hover:ring-violet-400 dark:from-violet-950 dark:to-zinc-900 dark:ring-violet-900">
              <Avatar name={winner.display_name} size="xl" className="ring-4 ring-violet-300/60" />
              <div>
                <p className="text-sm font-medium text-violet-800 dark:text-violet-300">🏅 Player of the month</p>
                <p className="text-3xl font-bold tracking-tight">{winner.display_name}</p>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">{winner.points} pts · {winner.goals} G · {winner.assists} A · {winner.appearances} {winner.appearances === 1 ? "app" : "apps"}</p>
              </div>
            </Link>
          ) : (
            <Card className="text-center">
              <p className="text-sm text-zinc-500">Player of the month</p>
              <p className="font-medium">Not awarded yet{suggestedId ? `, ${top.display_name} leads with ${top.points} pts` : ""}{tied ? " (tied)" : ""}</p>
            </Card>
          )}

          {ctx.isAdmin && (
            <Card className="flex flex-col gap-3">
              <SectionTitle>{winner ? "Change the award" : "Award player of the month"}</SectionTitle>
              <p className="text-sm text-zinc-500">
                Suggested: the player with the most points this month{tied ? ". It's a tie at the top, so it's your call" : ""}.
              </p>
              <AwardControl slug={slug} month={month} suggestedId={suggestedId} winnerId={current.winnerId}
                players={standings.map((r) => ({ id: r.player_id, name: r.display_name, points: r.points }))} />
            </Card>
          )}

          <Card className="overflow-x-auto">
            <SectionTitle aside={`${standings.length} players`}>Standings</SectionTitle>
            <table className="mt-3 w-full text-sm">
              <thead>
                <tr className="text-left text-zinc-500">
                  <th className="py-1 pr-2 font-medium">#</th>
                  <th className="py-1 pr-2 font-medium">Player</th>
                  <th className="px-2 py-1 text-right font-medium" title="Points">Pts</th>
                  <th className="px-2 py-1 text-right font-medium" title="Appearances">Apps</th>
                  <th className="px-2 py-1 text-right font-medium" title="Goals">G</th>
                  <th className="px-2 py-1 text-right font-medium" title="Assists">A</th>
                  <th className="px-2 py-1 text-right font-medium" title="Saves">SV</th>
                  <th className="px-2 py-1 text-right font-medium" title="Blocks">BLK</th>
                  <th className="whitespace-nowrap px-2 py-1 text-right font-medium">W-D-L</th>
                  <th className="py-1 pl-2 text-right font-medium" title="Player of the session">⭐</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {standings.map((r, i) => (
                  <tr key={r.player_id} className={r.player_id === current.winnerId ? "bg-violet-50 dark:bg-violet-950/40" : ""}>
                    <td className="py-2 pr-2 text-zinc-400">{["🥇", "🥈", "🥉"][i] ?? i + 1}</td>
                    <td className="py-2 pr-2">
                      <Link href={`/g/${slug}/players/${r.player_id}`} className="inline-flex items-center gap-2 whitespace-nowrap hover:underline">
                        <Avatar name={r.display_name} size="xs" />{r.display_name}
                        {r.player_id === current.winnerId && <span title="Player of the month">🏅</span>}
                      </Link>
                    </td>
                    <td className="px-2 py-2 text-right">
                      <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-bold tabular-nums text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{r.points}</span>
                    </td>
                    {[r.appearances, r.goals, r.assists, r.saves, r.blocks].map((v, j) => (
                      <td key={j} className={`px-2 py-2 text-right tabular-nums ${v ? "" : "text-zinc-300 dark:text-zinc-600"}`}>{v}</td>
                    ))}
                    <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{r.wins}-{r.draws}-{r.losses}</td>
                    <td className="py-2 pl-2 text-right tabular-nums">{r.player_of_session_awards || ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-zinc-500">Points use the group&apos;s player-of-the-session weights (Settings). Only finished sessions count.</p>
          </Card>
        </>
      )}
    </>
  );
}
