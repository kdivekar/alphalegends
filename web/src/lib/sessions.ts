import "server-only";
import { notFound } from "next/navigation";
import type { getGroupContext } from "@/lib/group";
import type { Player, Session, SessionPlayer, Team } from "@/lib/types";

type Ctx = Awaited<ReturnType<typeof getGroupContext>>;

/** A session of the context's group with its teams, players and the group roster. */
export async function loadSession({ supabase, group }: Ctx, sessionId: string) {
  const [{ data: session }, { data: teams }, { data: entries }, { data: roster }] = await Promise.all([
    supabase.from("sessions")
      .select("id, session_date, kickoff_time, venue, notes, status, player_of_session_id")
      .eq("id", sessionId).eq("group_id", group.id).maybeSingle<Session>(),
    supabase.from("session_teams").select("id, name, color, goals_scored")
      .eq("session_id", sessionId).order("created_at").order("id").returns<Team[]>(),
    supabase.from("session_players")
      .select("player_id, team_id, played_as_goalkeeper, goals, assists, saves, blocks, own_goals")
      .eq("session_id", sessionId).returns<SessionPlayer[]>(),
    supabase.from("players").select("id, display_name, role, user_id, is_active")
      .eq("group_id", group.id).order("display_name").returns<Player[]>(),
  ]);
  if (!session) notFound();
  return { session, teams: teams ?? [], entries: entries ?? [], roster: roster ?? [] };
}
