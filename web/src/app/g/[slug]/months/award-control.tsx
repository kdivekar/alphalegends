"use client";

import { useState, useTransition } from "react";
import { setPlayerOfMonth } from "@/lib/actions/awards";
import { Button, FormMessage } from "@/components/ui";
import type { FormState } from "@/lib/form-state";

export function AwardControl({ slug, month, players, suggestedId, winnerId }: {
  slug: string;
  month: string;
  players: { id: string; name: string; points: number }[];
  suggestedId: string | null;
  winnerId: string | null;
}) {
  const [choice, setChoice] = useState(winnerId ?? suggestedId ?? "");
  const [state, setState] = useState<FormState>();
  const [pending, startTransition] = useTransition();
  const award = (id: string | null) => startTransition(async () => setState(await setPlayerOfMonth(slug, month, id)));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <select value={choice} onChange={(e) => setChoice(e.target.value)} aria-label="Player of the month"
          className="flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950">
          <option value="" disabled>Choose a player…</option>
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {p.points} pts{p.id === suggestedId ? " (suggested)" : ""}
            </option>
          ))}
        </select>
        <Button type="button" disabled={pending || !choice || choice === winnerId} onClick={() => award(choice)}>
          {pending ? "Saving…" : winnerId ? "Change winner" : "🏅 Award"}
        </Button>
        {winnerId && (
          <Button type="button" variant="secondary" disabled={pending}
            onClick={() => { if (confirm("Remove this month's award?")) award(null); }}>
            Remove
          </Button>
        )}
      </div>
      <FormMessage state={state} />
    </div>
  );
}
