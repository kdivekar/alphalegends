/**
 * Player-of-the-session points. Each group sets its own weights (groups.rating_weights);
 * the app suggests the highest-scoring player, admins make the final pick.
 */
export type RatingWeights = {
  goals: number;
  assists: number;
  saves: number;
  blocks: number;
  own_goals: number;
  win: number;
  draw: number;
  clean_sheet: number;
};

export const DEFAULT_WEIGHTS: RatingWeights = {
  goals: 3, assists: 2, saves: 1, blocks: 1, own_goals: -1, win: 2, draw: 1, clean_sheet: 2,
};

export const WEIGHT_FIELDS: { key: keyof RatingWeights; label: string; hint: string }[] = [
  { key: "goals", label: "Goal", hint: "per goal scored" },
  { key: "assists", label: "Assist", hint: "per assist" },
  { key: "saves", label: "Save", hint: "per goal saved" },
  { key: "blocks", label: "Block", hint: "per goal defended" },
  { key: "own_goals", label: "Own goal", hint: "per own goal (usually negative)" },
  { key: "win", label: "Win", hint: "once, if their team won" },
  { key: "draw", label: "Draw", hint: "once, if it was a draw" },
  { key: "clean_sheet", label: "Clean sheet", hint: "once, if in goal and conceded 0" },
];

export const WEIGHT_MIN = -10;
export const WEIGHT_MAX = 20;

/** Merge stored weights over the defaults, ignoring anything that isn't a sane integer. */
export function normalizeWeights(raw: unknown): RatingWeights {
  const out = { ...DEFAULT_WEIGHTS };
  if (raw && typeof raw === "object") {
    for (const { key } of WEIGHT_FIELDS) {
      const v = (raw as Record<string, unknown>)[key];
      if (typeof v === "number" && Number.isInteger(v) && v >= WEIGHT_MIN && v <= WEIGHT_MAX) out[key] = v;
    }
  }
  return out;
}

export type RatingInput = {
  goals: number;
  assists: number;
  saves: number;
  blocks: number;
  own_goals: number;
  result: "W" | "D" | "L" | null;
  cleanSheet: boolean;
};

export type Rating = { points: number; parts: { label: string; points: number }[] };

export function ratePlayer(i: RatingInput, w: RatingWeights): Rating {
  const parts: Rating["parts"] = [];
  const add = (label: string, count: number, weight: number) => {
    if (count && weight) parts.push({ label: count === 1 ? label : `${count} × ${label}`, points: count * weight });
  };
  add("goal", i.goals, w.goals);
  add("assist", i.assists, w.assists);
  add("save", i.saves, w.saves);
  add("block", i.blocks, w.blocks);
  add("own goal", i.own_goals, w.own_goals);
  if (i.result === "W") add("win", 1, w.win);
  if (i.result === "D") add("draw", 1, w.draw);
  if (i.cleanSheet) add("clean sheet", 1, w.clean_sheet);
  return { points: parts.reduce((n, p) => n + p.points, 0), parts };
}

/** Result for a team given both scores. */
export function resultFor(teamGoals: number, opponentGoals: number): "W" | "D" | "L" {
  return teamGoals > opponentGoals ? "W" : teamGoals === opponentGoals ? "D" : "L";
}

/** Players sorted by points (desc), then goals, then assists. */
export function rankByPoints<T extends { rating: Rating; goals: number; assists: number }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => b.rating.points - a.rating.points || b.goals - a.goals || b.assists - a.assists);
}

export function describe(r: Rating) {
  return r.parts.length ? r.parts.map((p) => `${p.label} ${p.points > 0 ? "+" : ""}${p.points}`).join(", ") : "no points";
}
