import { Suspense } from "react";
import Link from "next/link";
import { getGroupContext } from "@/lib/group";
import { loadMonths } from "@/lib/months";
import { formatMonthLong, monthToParam } from "@/lib/format";
import { Avatar, Card, GroupLogo } from "@/components/ui";

export default function MonthsPage({ params }: PageProps<"/g/[slug]/months">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6">
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await getGroupContext(slug, `/g/${slug}/months`);
  const { months } = await loadMonths(ctx);

  return (
    <>
      <div>
        <Link href={`/g/${slug}`} className="flex items-center gap-2 text-sm text-zinc-500 hover:underline">
          <GroupLogo name={ctx.group.name} url={ctx.group.logo_url} size="xs" className="rounded-md" /> {ctx.group.name}
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">🏅 Player of the month</h1>
      </div>
      {months.length === 0 ? (
        <Card><p className="text-zinc-500">No finished sessions yet.</p></Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {months.map(({ month, standings, winnerId }) => {
            const winner = standings.find((r) => r.player_id === winnerId);
            const leader = standings[0];
            const shown = winner ?? leader;
            return (
              <li key={month}>
                <Link href={`/g/${slug}/months/${monthToParam(month)}`}
                  className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-900/5 transition hover:ring-emerald-600 dark:bg-zinc-900 dark:ring-white/10">
                  <Avatar name={shown.display_name} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{formatMonthLong(month)}</p>
                    <p className="truncate text-sm text-zinc-500">
                      {winner ? <>🏅 <b className="text-zinc-800 dark:text-zinc-200">{winner.display_name}</b> · {winner.points} pts</>
                        : <>Not awarded · {leader.display_name} leads with {leader.points} pts</>}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${winner
                    ? "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300"
                    : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"}`}>
                    {winner ? "Awarded" : "Open"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
