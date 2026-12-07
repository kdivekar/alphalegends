export type Role = "owner" | "admin" | "member";
export type SessionStatus = "scheduled" | "live" | "completed" | "cancelled";

export type Player = {
  id: string;
  display_name: string;
  role: Role;
  user_id: string | null;
  is_active: boolean;
};

export type Session = {
  id: string;
  session_date: string; // YYYY-MM-DD
  kickoff_time: string | null; // HH:MM:SS
  venue: string | null;
  notes: string | null;
  status: SessionStatus;
  player_of_session_id: string | null;
};

export type Team = { id: string; name: string; color: string | null; goals_scored: number };

export type StatKey = "goals" | "assists" | "saves" | "blocks" | "own_goals";

export type SessionPlayer = {
  player_id: string;
  team_id: string | null;
  played_as_goalkeeper: boolean;
} & Record<StatKey, number>;

export const STATS: { key: StatKey; label: string; short: string }[] = [
  { key: "goals", label: "Goals", short: "G" },
  { key: "assists", label: "Assists", short: "A" },
  { key: "saves", label: "Saves", short: "SV" },
  { key: "blocks", label: "Blocks", short: "BLK" },
  { key: "own_goals", label: "Own goals", short: "OG" },
];
