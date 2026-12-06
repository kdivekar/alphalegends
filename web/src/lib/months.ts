import "server-only";
import type { getGroupContext } from "@/lib/group";

type Ctx = Awaited<ReturnType<typeof getGroupContext>>;

export type MonthRow = {
  player_id: string; display_name: string; month: string; points: number; appearances: number;
  goals: number; assists: number; saves: number; blocks: number;
  wins: number; draws: number; losses: number; clean_sheets: number; player_of_session_awards: number;
};

/** Points first, then goals, assists, appearances. */
export const byPoints = (a: MonthRow, b: MonthRow) =>
  b.points - a.points || b.goals - a.goals || b.assists - a.assists || b.appearances - a.appearances ||
  a.display_name.localeCompare(b.display_name);

/** All monthly rows + awards for the group, grouped by month (newest first). */
export async function loadMonths({ supabase, group }: Ctx) {
  const [{ data: rows }, { data: awards }] = await Promise.all([
    supabase.from("player_monthly_points").select("*").eq("group_id", group.id).returns<MonthRow[]>(),
    supabase.from("monthly_awards").select("month, player_id").eq("group_id", group.id)
      .returns<{ month: string; player_id: string }[]>(),
  ]);
  const winners = new Map((awards ?? []).map((a) => [a.month, a.player_id]));
  const months = new Map<string, MonthRow[]>();
  for (const r of rows ?? []) months.set(r.month, [...(months.get(r.month) ?? []), r]);
  const list = [...months.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, standings]) => ({ month, standings: standings.sort(byPoints), winnerId: winners.get(month) ?? null }));
  return { months: list, winners };
}
