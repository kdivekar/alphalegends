"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getGroupContext } from "@/lib/group";
import type { FormState } from "@/lib/form-state";
import type { Player, SessionStatus, StatKey } from "@/lib/types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}(:\d{2})?$/;

async function requireAdmin(slug: string) {
  const ctx = await getGroupContext(slug);
  if (!ctx.isAdmin) throw new Error("Only group admins can manage sessions.");
  return ctx;
}

export async function createSession(slug: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, group } = await requireAdmin(slug);
  const date = String(formData.get("session_date") ?? "");
  const time = String(formData.get("kickoff_time") ?? "");
  const venue = String(formData.get("venue") ?? "").trim();

  if (!DATE_RE.test(date)) return { error: "Pick a date." };
  if (time && !TIME_RE.test(time)) return { error: "Kick-off time looks wrong." };

  const { data, error } = await supabase
    .from("sessions")
    .insert({ group_id: group.id, session_date: date, kickoff_time: time || null, venue: venue || null })
    .select("id")
    .single();
  if (error) return { error: error.message };

  redirect(`/g/${slug}/sessions/${data.id}/edit`);
}

export type SessionPayload = {
  session: {
    session_date: string;
    kickoff_time: string;
    venue: string;
    notes: string;
    status: SessionStatus;
    player_of_session_id: string | null;
  };
  teams: { key: string; name: string; goals_scored: number }[];
  players: ({ player_id: string; team: string | null; played_as_goalkeeper: boolean } & Record<StatKey, number>)[];
};

export async function saveSession(slug: string, sessionId: string, payload: SessionPayload): Promise<FormState> {
  const { supabase } = await requireAdmin(slug);

  const { session, teams, players } = payload;
  if (!DATE_RE.test(session.session_date)) return { error: "Pick a date." };
  if (session.kickoff_time && !TIME_RE.test(session.kickoff_time)) return { error: "Kick-off time looks wrong." };
  if (teams.some((t) => !t.name.trim())) return { error: "Give both teams a name." };
  if (new Set(teams.map((t) => t.name.trim().toLowerCase())).size !== teams.length)
    return { error: "Team names must be different." };
  const counts = [...teams.map((t) => t.goals_scored), ...players.flatMap((p) => [p.goals, p.assists, p.saves, p.blocks, p.own_goals])];
  if (counts.some((n) => !Number.isInteger(n) || n < 0 || n > 99)) return { error: "Numbers must be whole numbers from 0 to 99." };
  if (session.player_of_session_id && !players.some((p) => p.player_id === session.player_of_session_id))
    return { error: "Player of the session must be someone who played." };

  const { error } = await supabase.rpc("save_session", { p_session_id: sessionId, p_payload: payload });
  if (error) return { error: error.message };

  redirect(`/g/${slug}/sessions/${sessionId}`);
}

export async function deleteSession(slug: string, sessionId: string): Promise<FormState> {
  const { supabase, group } = await requireAdmin(slug);
  const { error } = await supabase.from("sessions").delete().eq("id", sessionId).eq("group_id", group.id);
  if (error) return { error: error.message };
  redirect(`/g/${slug}`);
}

export async function addGuest(slug: string, name: string): Promise<{ error?: string; player?: Player }> {
  const { supabase, group } = await requireAdmin(slug);
  const displayName = name.trim();
  if (displayName.length < 2 || displayName.length > 30) return { error: "Name must be 2–30 characters." };

  const { data, error } = await supabase
    .from("players")
    .insert({ group_id: group.id, display_name: displayName })
    .select("id, display_name, role, user_id, is_active")
    .single<Player>();
  if (error) {
    if (error.code === "23505") return { error: `There is already a player called "${displayName}".` };
    return { error: error.message };
  }
  return { player: data };
}

/** Admin: mark a draft or live session as finished so it counts in stats. */
export async function finishSession(slug: string, sessionId: string): Promise<FormState> {
  const { supabase, group } = await requireAdmin(slug);
  const { count } = await supabase.from("session_players")
    .select("player_id", { count: "exact", head: true }).eq("session_id", sessionId);
  if (!count) return { error: "Add the players who played before finishing the session." };
  const { error } = await supabase.from("sessions").update({ status: "completed" })
    .eq("id", sessionId).eq("group_id", group.id);
  if (error) return { error: error.message };
  revalidatePath(`/g/${slug}`, "layout");
  return { message: "Session finished. It now counts in stats." };
}

/** Admin: start a session so the players in it can score it live. */
export async function startSession(slug: string, sessionId: string): Promise<FormState> {
  const { supabase } = await requireAdmin(slug);
  const { error } = await supabase.rpc("start_session", { p_session_id: sessionId });
  if (error) return { error: error.message };
  revalidatePath(`/g/${slug}`, "layout");
  redirect(`/g/${slug}/sessions/${sessionId}/live`);
}

const LIVE_STATS: StatKey[] = ["goals", "assists", "saves", "blocks", "own_goals"];

/**
 * Live scoring, one tap at a time: +1/-1 on a player's stat or a team's score.
 * Anyone in the group may call these; the database checks the session is live
 * and that the caller is an admin or playing in it.
 */
export async function liveAdjustStat(slug: string, sessionId: string, playerId: string, stat: StatKey, delta: 1 | -1): Promise<FormState> {
  const { supabase } = await getGroupContext(slug);
  if (!LIVE_STATS.includes(stat) || (delta !== 1 && delta !== -1)) return { error: "Invalid change." };
  const { error } = await supabase.rpc("live_adjust_stat", {
    p_session_id: sessionId, p_player_id: playerId, p_stat: stat, p_delta: delta,
  });
  revalidatePath(`/g/${slug}/sessions/${sessionId}/live`);
  return error ? { error: error.message } : {};
}

export async function liveAdjustScore(slug: string, sessionId: string, teamId: string, delta: 1 | -1): Promise<FormState> {
  const { supabase } = await getGroupContext(slug);
  if (delta !== 1 && delta !== -1) return { error: "Invalid change." };
  const { error } = await supabase.rpc("live_adjust_score", { p_session_id: sessionId, p_team_id: teamId, p_delta: delta });
  revalidatePath(`/g/${slug}/sessions/${sessionId}/live`);
  return error ? { error: error.message } : {};
}
