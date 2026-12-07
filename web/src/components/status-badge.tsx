import type { SessionStatus } from "@/lib/types";

export const STATUS_STYLES: Record<SessionStatus, string> = {
  scheduled: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  live: "bg-red-600 text-white",
  completed: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  cancelled: "bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
};

/** User-facing label: a not-yet-finished session is "Upcoming" until it has players, then a "Draft". */
export function statusLabel(status: SessionStatus, playerCount: number) {
  if (status === "live") return "● Live";
  if (status === "completed") return "Finished";
  if (status === "cancelled") return "Cancelled";
  return playerCount > 0 ? "Draft" : "Upcoming";
}
