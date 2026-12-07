"use client";

import { useMemo, useState, useTransition } from "react";
import { addGuest, deleteSession, saveSession, type SessionPayload } from "@/lib/actions/sessions";
import { Avatar, Button, Card, FormMessage, Input, Label } from "@/components/ui";
import { describe, rankByPoints, ratePlayer, resultFor, type RatingWeights } from "@/lib/rating";
import type { FormState } from "@/lib/form-state";
import { STATS, type Player, type Session, type SessionPlayer, type StatKey, type Team } from "@/lib/types";

type TeamKey = "A" | "B";
type Row = { team: TeamKey | null; gk: boolean } & Record<StatKey, number>;

const TEAM_STYLE: Record<TeamKey, { on: string; badge: string }> = {
  A: { on: "border-sky-600 bg-sky-600 text-white", badge: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" },
  B: { on: "border-orange-500 bg-orange-500 text-white", badge: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300" },
};

/** Fisher–Yates shuffle (new array). */
function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const emptyRow = (): Row => ({ team: null, gk: false, goals: 0, assists: 0, saves: 0, blocks: 0, own_goals: 0 });

export function SessionEditor({
  slug,
  session,
  teams: initialTeams,
  roster: initialRoster,
  entries,
  weights,
}: {
  slug: string;
  session: Session;
  teams: Team[];
  roster: Player[];
  entries: SessionPlayer[];
  weights: RatingWeights;
}) {
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<FormState>();

  // --- details
  const [date, setDate] = useState(session.session_date);
  const [time, setTime] = useState(session.kickoff_time?.slice(0, 5) ?? "");
  const [venue, setVenue] = useState(session.venue ?? "");
  const [notes, setNotes] = useState(session.notes ?? "");
  const wasFinished = session.status === "completed";
  const isLive = session.status === "live";

  // --- teams (UI supports two)
  const [teams, setTeams] = useState<Record<TeamKey, { name: string; goals: number }>>(() => ({
    A: { name: initialTeams[0]?.name ?? "Team A", goals: initialTeams[0]?.goals_scored ?? 0 },
    B: { name: initialTeams[1]?.name ?? "Team B", goals: initialTeams[1]?.goals_scored ?? 0 },
  }));
  const teamKeyById = useMemo(() => {
    const m = new Map<string, TeamKey>();
    if (initialTeams[0]) m.set(initialTeams[0].id, "A");
    if (initialTeams[1]) m.set(initialTeams[1].id, "B");
    return m;
  }, [initialTeams]);

  // --- attendance + stats
  const [roster, setRoster] = useState(initialRoster);
  const [rows, setRows] = useState<Record<string, Row>>(() =>
    Object.fromEntries(
      entries.map((e) => [
        e.player_id,
        {
          team: (e.team_id && teamKeyById.get(e.team_id)) || null,
          gk: e.played_as_goalkeeper,
          goals: e.goals, assists: e.assists, saves: e.saves, blocks: e.blocks, own_goals: e.own_goals,
        },
      ]),
    ),
  );
  const [pots, setPots] = useState(session.player_of_session_id ?? "");
  const [guestName, setGuestName] = useState("");
  const [guestError, setGuestError] = useState<string>();

  const nameOf = (id: string) => roster.find((p) => p.id === id)?.display_name ?? "?";
  const attending = roster.filter((p) => rows[p.id]).map((p) => p.id);
  const selectable = roster.filter((p) => p.is_active || rows[p.id]);

  function toggle(id: string) {
    setRows((r) => {
      const next = { ...r };
      if (next[id]) delete next[id];
      else next[id] = emptyRow();
      return next;
    });
    if (pots === id) setPots("");
  }

  function update(id: string, patch: Partial<Row>) {
    setRows((r) => ({ ...r, [id]: { ...r[id], ...patch } }));
  }

  /** A team's score according to player stats: its players' goals + the other team's own goals. */
  const goalsFromStats = (k: TeamKey) => {
    const other: TeamKey = k === "A" ? "B" : "A";
    return Object.values(rows).reduce(
      (sum, r) => sum + (r.team === k ? r.goals : 0) + (r.team === other ? r.own_goals : 0), 0);
  };

  function scoreFromStats() {
    setTeams((t) => ({ A: { ...t.A, goals: goalsFromStats("A") }, B: { ...t.B, goals: goalsFromStats("B") } }));
  }

  // Only compare once players are in teams; before that every goal is "unassigned".
  const anyTeamAssigned = Object.values(rows).some((r) => r.team);
  const scoreMismatches = anyTeamAssigned
    ? (["A", "B"] as TeamKey[])
        .filter((k) => teams[k].goals !== goalsFromStats(k))
        .map((k) => ({ k, name: teams[k].name || `Team ${k}`, score: teams[k].goals, fromStats: goalsFromStats(k) }))
    : [];

  // Live player-of-the-session points from the current stats, teams and score.
  const ranking = rankByPoints(
    attending.map((id) => {
      const r = rows[id];
      const other: TeamKey | null = r.team === "A" ? "B" : r.team === "B" ? "A" : null;
      const result = r.team && other ? resultFor(teams[r.team].goals, teams[other].goals) : null;
      const cleanSheet = r.gk && !!other && teams[other].goals === 0;
      return { id, goals: r.goals, assists: r.assists, rating: ratePlayer({ ...r, result, cleanSheet }, weights) };
    }),
  );
  const suggested = ranking[0] && ranking[0].rating.points > 0 ? ranking[0] : null;
  const tiedTop = suggested ? ranking.filter((x) => x.rating.points === suggested.rating.points).length > 1 : false;

  function onAddGuest() {
    setGuestError(undefined);
    startTransition(async () => {
      const res = await addGuest(slug, guestName);
      if (res.error || !res.player) return setGuestError(res.error);
      const guest = res.player;
      setRoster((r) => [...r, guest].sort((a, b) => a.display_name.localeCompare(b.display_name)));
      setRows((r) => ({ ...r, [guest.id]: emptyRow() }));
      setGuestName("");
    });
  }

  function randomSplit() {
    const ids = shuffle(attending);
    setRows((r) => {
      const next = { ...r };
      ids.forEach((id, i) => { next[id] = { ...next[id], team: i % 2 === 0 ? "A" : "B" }; });
      return next;
    });
  }

  const unassigned = attending.filter((id) => !rows[id].team);
  const teamCount = (k: TeamKey) => attending.filter((id) => rows[id].team === k).length;

  function onSave(finish: boolean) {
    const completed = finish;
    if (completed && scoreMismatches.length > 0) {
      const lines = scoreMismatches.map((m) => `• ${m.name}: score ${m.score}, player goals add up to ${m.fromStats}`).join("\n");
      if (!confirm(`The score doesn't match the players' goals:\n${lines}\n\nSave anyway?`)) return;
    }
    if (completed && unassigned.length > 0) {
      const names = unassigned.map(nameOf).join(", ");
      if (!confirm(`${names} ${unassigned.length === 1 ? "has" : "have"} no team, so their win/draw/loss won't be counted. Save anyway?`)) return;
    }
    const payload: SessionPayload = {
      session: {
        session_date: date,
        kickoff_time: time,
        venue,
        notes,
        status: completed ? "completed" : isLive ? "live" : "scheduled",
        player_of_session_id: pots || null,
      },
      teams: (["A", "B"] as TeamKey[]).map((k) => ({ key: k, name: teams[k].name.trim(), goals_scored: teams[k].goals })),
      players: attending.map((id) => {
        const r = rows[id];
        return {
          player_id: id, team: r.team, played_as_goalkeeper: r.gk,
          goals: r.goals, assists: r.assists, saves: r.saves, blocks: r.blocks, own_goals: r.own_goals,
        };
      }),
    };
    setState(undefined);
    startTransition(async () => {
      const res = await saveSession(slug, session.id, payload);
      if (res?.error) setState(res);
    });
  }

  function onDelete() {
    if (!confirm("Delete this session and all its stats? This can't be undone.")) return;
    startTransition(async () => {
      const res = await deleteSession(slug, session.id);
      if (res?.error) setState(res);
    });
  }

  return (
    <div className="flex flex-col gap-6 pb-44 sm:pb-24">
      {isLive && (
        <p role="status" className="rounded-2xl bg-red-50 p-4 text-sm text-red-900 ring-1 ring-red-200 dark:bg-red-950/40 dark:text-red-200 dark:ring-red-900">
          🔴 <b>This session is live.</b> Players may be updating the score and stats right now. Saving here replaces them
          with what you see on this page, so reload first and use it for teams and players; use live scoring for stats.
        </p>
      )}
      {/* Details */}
      <Card>
        <h2 className="mb-4 text-lg font-semibold">Details</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="date">Date</Label>
            <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="time">Kick-off</Label>
            <Input id="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="venue">Venue</Label>
            <Input id="venue" value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Optional" />
          </div>
        </div>
      </Card>

      {/* Attendance */}
      <Card>
        <h2 className="mb-1 text-lg font-semibold">Who played? <span className="text-zinc-500">({attending.length})</span></h2>
        <p className="mb-4 text-sm text-zinc-500">Tap to add or remove players.</p>
        <div className="flex flex-wrap gap-2">
          {selectable.map((p) => {
            const on = !!rows[p.id];
            return (
              <button key={p.id} type="button" onClick={() => toggle(p.id)} aria-pressed={on}
                className={`rounded-full border px-3 py-1.5 text-sm transition ${on
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-zinc-300 hover:border-emerald-600 dark:border-zinc-700"}`}>
                {on ? "✓ " : ""}{p.display_name}{p.user_id ? "" : " (guest)"}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex gap-2">
          <Input value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Add a guest player…" maxLength={30}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (guestName.trim()) onAddGuest(); } }} />
          <Button type="button" variant="secondary" onClick={onAddGuest} disabled={pending || !guestName.trim()}>Add</Button>
        </div>
        {guestError && <p className="mt-2 text-sm text-red-600">{guestError}</p>}
      </Card>

      {/* Pick teams */}
      <Card>
        <div className="mb-1 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Pick teams</h2>
          <button type="button" onClick={randomSplit} disabled={attending.length < 2}
            className="text-sm text-emerald-700 underline disabled:opacity-40 dark:text-emerald-400">
            🎲 Random split
          </button>
        </div>
        <p className="mb-4 text-sm text-zinc-500">Teams decide each player&apos;s win, draw or loss.</p>
        <div className="mb-4 grid grid-cols-2 gap-3">
          {(["A", "B"] as TeamKey[]).map((k) => (
            <div key={k} className="flex flex-col gap-1">
              <Input aria-label={`Team ${k} name`} value={teams[k].name} maxLength={30}
                onChange={(e) => setTeams((t) => ({ ...t, [k]: { ...t[k], name: e.target.value } }))} />
              <span className={`self-start rounded-full px-2 py-0.5 text-xs font-medium ${TEAM_STYLE[k].badge}`}>
                {teamCount(k)} {teamCount(k) === 1 ? "player" : "players"}
              </span>
            </div>
          ))}
        </div>
        {attending.length === 0 ? (
          <p className="text-zinc-500">Pick who played first.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {attending.map((id) => {
              const r = rows[id];
              return (
                <li key={id} className="flex items-center justify-between gap-3">
                  <span className={`truncate ${r.team ? "" : "text-zinc-500"}`}>{nameOf(id)}</span>
                  <div className="flex shrink-0 gap-2" role="group" aria-label={`Team for ${nameOf(id)}`}>
                    {(["A", "B"] as TeamKey[]).map((k) => (
                      <button key={k} type="button" aria-pressed={r.team === k}
                        onClick={() => update(id, { team: r.team === k ? null : k })}
                        className={`w-24 truncate rounded-lg border px-2 py-1.5 text-sm font-medium transition sm:w-32 ${r.team === k
                          ? TEAM_STYLE[k].on : "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"}`}>
                        {teams[k].name || `Team ${k}`}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {unassigned.length > 0 && attending.length > 0 && (
          <p className="mt-3 text-sm text-amber-700 dark:text-amber-400">
            {unassigned.length} {unassigned.length === 1 ? "player has" : "players have"} no team yet.
          </p>
        )}
      </Card>

      {/* Score */}
      <Card>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Final score</h2>
          <button type="button" onClick={scoreFromStats} className="text-sm text-emerald-700 underline dark:text-emerald-400">
            Calculate from player goals
          </button>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {(["A", "B"] as TeamKey[]).map((k) => (
            <div key={k} className="flex flex-col items-center gap-2">
              <span className={`max-w-full truncate rounded-full px-3 py-1 text-sm font-medium ${TEAM_STYLE[k].badge}`}>
                {teams[k].name || `Team ${k}`}
              </span>
              <Stepper label={`${teams[k].name} score`} value={teams[k].goals} big
                onChange={(v) => setTeams((t) => ({ ...t, [k]: { ...t[k], goals: v } }))} />
            </div>
          ))}
        </div>
        <p className="mt-3 text-center text-sm text-zinc-500">
          {teams.A.goals === teams.B.goals ? "Draw" : `${(teams.A.goals > teams.B.goals ? teams.A : teams.B).name} win`}
        </p>
        {scoreMismatches.length > 0 ? (
          <div role="status" className="mt-4 flex flex-col gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:ring-amber-900">
            <p className="font-medium">⚠️ Score and player goals don&apos;t match</p>
            <ul className="list-disc pl-5">
              {scoreMismatches.map((m) => (
                <li key={m.k}>
                  {m.name}: score is <b>{m.score}</b>, but player goals add up to <b>{m.fromStats}</b>
                  {m.score > m.fromStats ? ` (${m.score - m.fromStats} goal${m.score - m.fromStats === 1 ? "" : "s"} not credited to anyone)` : ""}
                </li>
              ))}
            </ul>
            <p className="text-xs text-amber-800/80 dark:text-amber-300/80">A team&apos;s score = its players&apos; goals + own goals by the other team.</p>
            <button type="button" onClick={scoreFromStats} className="self-start rounded-lg bg-amber-600 px-3 py-1.5 font-medium text-white hover:bg-amber-700">
              Fix score from player goals
            </button>
          </div>
        ) : anyTeamAssigned && (teams.A.goals > 0 || teams.B.goals > 0) ? (
          <p className="mt-2 text-center text-sm text-emerald-700 dark:text-emerald-400">✓ Matches the players&apos; goals</p>
        ) : null}
      </Card>

      {/* Player stats */}
      <Card>
        <h2 className="mb-4 text-lg font-semibold">Player stats</h2>
        {attending.length === 0 ? (
          <p className="text-zinc-500">Pick who played first.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
            {attending.map((id) => {
              const r = rows[id];
              return (
                <li key={id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{nameOf(id)}</span>
                    <div className="flex items-center gap-3">
                      {r.team ? (
                        <span className={`max-w-32 truncate rounded-full px-2 py-0.5 text-xs font-medium ${TEAM_STYLE[r.team].badge}`}>
                          {teams[r.team].name || `Team ${r.team}`}
                        </span>
                      ) : (
                        <span className="text-xs text-amber-700 dark:text-amber-400">no team</span>
                      )}
                      <label className="flex items-center gap-1.5 text-sm">
                        <input type="checkbox" checked={r.gk} onChange={(e) => update(id, { gk: e.target.checked })}
                          className="size-4 accent-emerald-600" />
                        GK
                      </label>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {STATS.map((s) => (
                      <Stepper key={s.key} label={s.label} value={r[s.key]} onChange={(v) => update(id, { [s.key]: v })} />
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Player of the session */}
      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="pots">⭐ Player of the session</Label>
          <select id="pots" value={pots} onChange={(e) => setPots(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950">
            <option value="">Not chosen yet</option>
            {attending.map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}
          </select>
        </div>

        {ranking.length > 0 && (
          <div className="flex flex-col gap-2 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800/50">
            <p className="text-sm font-medium">
              Suggested by stats{tiedTop && <span className="font-normal text-amber-700 dark:text-amber-400"> · tie at the top, your call</span>}
            </p>
            <ol className="flex flex-col gap-1.5">
              {ranking.slice(0, 3).map((x, i) => (
                <li key={x.id} className="flex items-center gap-2.5 text-sm">
                  <span className="w-5 text-center">{["🥇", "🥈", "🥉"][i]}</span>
                  <Avatar name={nameOf(x.id)} size="xs" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{nameOf(x.id)} <span className="tabular-nums text-zinc-500">· {x.rating.points} pts</span></p>
                    <p className="truncate text-xs text-zinc-500">{describe(x.rating)}</p>
                  </div>
                  {pots === x.id ? (
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">✓ Picked</span>
                  ) : (
                    <button type="button" onClick={() => setPots(x.id)}
                      className="rounded-lg px-2 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/40 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950">
                      Pick
                    </button>
                  )}
                </li>
              ))}
            </ol>
            {!suggested && <p className="text-xs text-zinc-500">Enter stats, teams and the score to get a suggestion.</p>}
            <p className="text-xs text-zinc-500">Points can be changed in group Settings.</p>
          </div>
        )}
      </Card>

      <Card>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="notes">Notes</Label>
          <Input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
        </div>
      </Card>

      <button type="button" onClick={onDelete} disabled={pending}
        className="self-start text-sm text-red-600 underline disabled:opacity-60">
        Delete session
      </button>

      {/* Sticky save bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-sm text-zinc-500">
            {wasFinished ? "✓ Finished: counted in stats" : isLive ? "Live: counted in stats once you end it" : "Draft: not counted in stats until you finish it"}
          </p>
          <FormMessage state={state} />
          <div className="flex gap-2">
            {wasFinished ? (
              <>
                <Button type="button" variant="secondary" disabled={pending} className="flex-1 sm:flex-none"
                  onClick={() => { if (confirm("Move this session back to draft? It will stop counting in stats.")) onSave(false); }}>
                  Back to draft
                </Button>
                <Button type="button" disabled={pending} className="flex-1 sm:flex-none" onClick={() => onSave(true)}>
                  {pending ? "Saving…" : "Save changes"}
                </Button>
              </>
            ) : (
              <>
                <Button type="button" variant="secondary" disabled={pending} className="flex-1 sm:flex-none" onClick={() => onSave(false)}>
                  {pending ? "Saving…" : isLive ? "Save (stays live)" : "Save draft"}
                </Button>
                <Button type="button" disabled={pending} className="flex-1 sm:flex-none" onClick={() => onSave(true)}>
                  {pending ? "Saving…" : isLive ? "End & count in stats" : "Finish & count in stats"}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Stepper({ label, value, onChange, big = false }: { label: string; value: number; onChange: (v: number) => void; big?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1">
      {!big && <span className="text-xs text-zinc-500">{label}</span>}
      <div className="flex items-center gap-1">
        <button type="button" aria-label={`${label} minus one`} onClick={() => onChange(Math.max(0, value - 1))}
          className={`rounded-lg border border-zinc-300 font-bold leading-none dark:border-zinc-700 ${big ? "size-10 text-xl" : "size-8"}`}>−</button>
        <span aria-label={label} className={`text-center tabular-nums ${big ? "w-12 text-3xl font-bold" : "w-7 font-semibold"} ${value ? "" : "text-zinc-400"}`}>
          {value}
        </span>
        <button type="button" aria-label={`${label} plus one`} onClick={() => onChange(Math.min(99, value + 1))}
          className={`rounded-lg border border-zinc-300 font-bold leading-none dark:border-zinc-700 ${big ? "size-10 text-xl" : "size-8"}`}>+</button>
      </div>
    </div>
  );
}
