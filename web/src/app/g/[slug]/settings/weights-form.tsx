"use client";

import { useState, useTransition } from "react";
import { updateRatingWeights } from "@/lib/actions/settings";
import { Button, FormMessage } from "@/components/ui";
import { DEFAULT_WEIGHTS, WEIGHT_FIELDS, WEIGHT_MAX, WEIGHT_MIN, type RatingWeights } from "@/lib/rating";
import type { FormState } from "@/lib/form-state";

export function WeightsForm({ slug, weights }: { slug: string; weights: RatingWeights }) {
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(WEIGHT_FIELDS.map(({ key }) => [key, String(weights[key])])),
  );
  const [state, setState] = useState<FormState>();
  const [pending, startTransition] = useTransition();

  function onSave() {
    const parsed = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v)]));
    startTransition(async () => setState(await updateRatingWeights(slug, parsed)));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {WEIGHT_FIELDS.map(({ key, label, hint }) => (
          <label key={key} className="flex flex-col gap-1 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800/60">
            <span className="text-sm font-medium">{label}</span>
            <input type="number" inputMode="numeric" min={WEIGHT_MIN} max={WEIGHT_MAX} step={1} value={values[key]}
              onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
              className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-lg font-bold tabular-nums dark:border-zinc-700 dark:bg-zinc-950" />
            <span className="text-xs text-zinc-500">{hint}</span>
          </label>
        ))}
      </div>
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={onSave} disabled={pending}>{pending ? "Saving…" : "Save points"}</Button>
        <Button type="button" variant="secondary" disabled={pending}
          onClick={() => setValues(Object.fromEntries(WEIGHT_FIELDS.map(({ key }) => [key, String(DEFAULT_WEIGHTS[key])])))}>
          Reset to defaults
        </Button>
      </div>
    </div>
  );
}
