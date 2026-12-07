"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { liveAdjustScore, liveAdjustStat } from "@/lib/actions/sessions";
import { Avatar } from "@/components/ui";
import { TEAM_BADGE } from "@/components/team-colors";
import { STATS, type SessionPlayer, type StatKey, type Team } from "@/lib/types";

const REFRESH_MS = 4000;
const STAT_ICON: Record<StatKey, string> = { goals: "⚽", assists: "🅰️", saves: "🧤", blocks: "🛡️", own_goals: "🙈" };

type Board = { stats: Record<string, Record<StatKey, number>>; scores: Record<string, number> };
type Tap =
  | { kind: "stat"; playerId: string; stat: StatKey; delta: 1 | -1 }
  | { kind: "score"; teamId: string; delta: 1 | -1 };

const clamp = (n: number) => Math.min(99, Math.max(0, n));

/** Same rules as live_adjust_stat / live_adjust_score in the database. */
function applyTap(board: Board, tap: Tap, teamOf: Record<string, string | null>, teamIds: string[]): Board {
  if (tap.kind === "score")
    return { ...board, scores: { ...board.scores, [tap.teamId]: clamp((board.scores[tap.teamId] ?? 0) + tap.delta) } };

  const row = board.stats[tap.playerId];
  if (!row) return board;
  const next = clamp(row[tap.stat] + tap.delta);
  const change = next - row[tap.stat];
  if (!change) return board;
  const scores = { ...board.scores };
  const team = teamOf[tap.playerId];
  if (team && tap.stat === "goals") scores[team] = clamp((scores[team] ?? 0) + change);
  if (team && tap.stat === "own_goals" && teamIds.length === 2) {
    const other = teamIds.find((t) => t !== team)!;
    scores[other] = clamp((scores[other] ?? 0) + change);
  }
  return { stats: { ...board.stats, [tap.playerId]: { ...row, [tap.stat]: next } }, scores };
}

export function LiveScoring({ slug, sessionId, teams, entries, names, canScore, meId }: {
  slug: string;
  sessionId: string;
  teams: Team[];
  entries: SessionPlayer[];
  names: Record<string, string>;
  canScore: boolean;
  meId: string;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [open, setOpen] = useState<string | null>(null);
  const inFlight = useRef(0);

  const teamIds = teams.map((t) => t.id);
  const teamOf = Object.fromEntries(entries.map((e) => [e.player_id, e.team_id]));
  const server: Board = {
    stats: Object.fromEntries(entries.map((e) => [e.player_id, { goals: e.goals, assists: e.assists, saves: e.saves, blocks: e.blocks, own_goals: e.own_goals }])),
    scores: Object.fromEntries(teams.map((t) => [t.id, t.goals_scored])),
  };
  const [board, addTap] = useOptimistic(server, (b: Board, tap: Tap) => applyTap(b, tap, teamOf, teamIds));

  // Pick up other people's taps.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && inFlight.current === 0) router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [router]);

  function tap(t: Tap) {
    if (!canScore) return;
    setError(undefined);
    inFlight.current++;
    startTransition(async () => {
      addTap(t);
      const res = t.kind === "stat"
        ? await liveAdjustStat(slug, sessionId, t.playerId, t.stat, t.delta)
        : await liveAdjustScore(slug, sessionId, t.teamId, t.delta);
      inFlight.current--;
      if (res?.error) {
        setError(res.error);
        router.refresh();
      }
    });
  }

  const name = (id: string) => names[id] ?? "?";
  const playersOf = (teamId: string | null) =>
    entries.filter((e) => e.team_id === teamId).sort((a, b) => name(a.player_id).localeCompare(name(b.player_id)));
  const groups: { key: string; title: string; color?: number; rows: SessionPlayer[] }[] = [
    ...teams.map((t, i) => ({ key: t.id, title: t.name, color: i, rows: playersOf(t.id) })),
    { key: "none", title: teams.length ? "No team" : "Players", rows: playersOf(null) },
  ].filter((g) => g.rows.length);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <span className="relative flex size-3">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-500 opacity-75" />
            <span className="relative inline-flex size-3 rounded-full bg-red-600" />
          </span>
          Live
        </h1>
        <p className="text-sm text-zinc-500">
          {canScore ? "Tap to update. Everyone's changes show up here." : "Only players in this session can update it."}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200 dark:bg-red-950/50 dark:text-red-300 dark:ring-red-900">
          {error}
        </p>
      )}

      {/* Scoreboard */}
      {teams.length >= 2 && (
        <section className="pitch flex items-start justify-around gap-2 rounded-3xl px-3 py-5 text-center text-white shadow-lg">
          {teams.slice(0, 2).map((t, i) => (
            <div key={t.id} className={`flex flex-1 flex-col items-center gap-2 ${i === 1 ? "order-3" : ""}`}>
              <p className="max-w-full truncate text-sm font-semibold uppercase tracking-wider text-emerald-50/90">{t.name}</p>
              <p className="text-6xl font-bold tabular-nums drop-shadow" aria-live="polite">{board.scores[t.id] ?? 0}</p>
              {canScore && (
                <div className="flex gap-2">
                  <ScoreButton label={`${t.name} score minus one`} onClick={() => tap({ kind: "score", teamId: t.id, delta: -1 })}>−</ScoreButton>
                  <ScoreButton label={`${t.name} score plus one`} onClick={() => tap({ kind: "score", teamId: t.id, delta: 1 })}>+</ScoreButton>
                </div>
              )}
            </div>
          ))}
          <span className="order-2 pt-8 text-3xl font-light text-white/60">–</span>
        </section>
      )}
      {canScore && teams.length >= 2 && (
        <p className="-mt-2 text-center text-xs text-zinc-500">
          Adding a goal to a player updates the score too. Use the score buttons only for goals nobody is credited with.
        </p>
      )}

      {/* Players */}
      {groups.map((g) => (
        <section key={g.key} className="rounded-2xl bg-white shadow-sm ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-white/10">
          <h2 className="flex items-center gap-2 px-4 pt-4 text-lg font-semibold">
            {g.color !== undefined ? <span className={`rounded-full px-2.5 py-0.5 text-sm ${TEAM_BADGE[g.color]}`}>{g.title}</span> : g.title}
          </h2>
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {g.rows.map((e) => {
              const s = board.stats[e.player_id];
              const isOpen = open === e.player_id;
              const summary = STATS.filter((st) => s[st.key]).map((st) => `${STAT_ICON[st.key]} ${s[st.key]}`);
              return (
                <li key={e.player_id} className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => setOpen(isOpen ? null : e.player_id)} aria-expanded={isOpen}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                      <Avatar name={name(e.player_id)} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {name(e.player_id)}
                          {e.player_id === meId && <span className="text-zinc-400"> (you)</span>}
                          {e.played_as_goalkeeper && <span className="ml-1.5 rounded bg-zinc-100 px-1 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">GK</span>}
                        </p>
                        <p className="truncate text-sm tabular-nums text-zinc-500">{summary.length ? summary.join("  ") : "No stats yet"}</p>
                      </div>
                    </button>
                    {canScore && (
                      <>
                        <button type="button" onClick={() => tap({ kind: "stat", playerId: e.player_id, stat: "goals", delta: 1 })}
                          className="shrink-0 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white shadow-sm active:bg-emerald-800">
                          ⚽ +1
                        </button>
                        <button type="button" onClick={() => setOpen(isOpen ? null : e.player_id)} aria-label={`More stats for ${name(e.player_id)}`}
                          className={`shrink-0 rounded-lg p-2 text-zinc-500 transition ${isOpen ? "rotate-180" : ""}`}>▾</button>
                      </>
                    )}
                  </div>
                  {isOpen && canScore && (
                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-zinc-50 p-3 sm:grid-cols-5 dark:bg-zinc-800/50">
                      {STATS.map((st) => (
                        <div key={st.key} className="flex flex-col items-center gap-1">
                          <span className="text-xs text-zinc-500">{STAT_ICON[st.key]} {st.label}</span>
                          <div className="flex items-center gap-1">
                            <StepButton label={`${name(e.player_id)} ${st.label} minus one`}
                              onClick={() => tap({ kind: "stat", playerId: e.player_id, stat: st.key, delta: -1 })}>−</StepButton>
                            <span className={`w-7 text-center font-semibold tabular-nums ${s[st.key] ? "" : "text-zinc-400"}`}>{s[st.key]}</span>
                            <StepButton label={`${name(e.player_id)} ${st.label} plus one`}
                              onClick={() => tap({ kind: "stat", playerId: e.player_id, stat: st.key, delta: 1 })}>+</StepButton>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

function ScoreButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick}
      className="size-10 rounded-xl bg-white/20 text-xl font-bold ring-1 ring-white/40 backdrop-blur-sm active:bg-white/35">
      {children}
    </button>
  );
}

function StepButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick}
      className="size-8 rounded-lg border border-zinc-300 bg-white font-bold leading-none active:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900">
      {children}
    </button>
  );
}
