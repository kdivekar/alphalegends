"use client";

import { useState, useTransition } from "react";
import { finishSession, startSession } from "@/lib/actions/sessions";
import { Button, FormMessage } from "./ui";
import type { FormState } from "@/lib/form-state";

export function FinishSessionButton({ slug, sessionId, label = "Finish & count in stats", confirmText, variant = "primary" }: {
  slug: string; sessionId: string; label?: string; confirmText?: string; variant?: "primary" | "secondary";
}) {
  const [state, setState] = useState<FormState>();
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant={variant} disabled={pending} className="self-start"
        onClick={() => {
          if (confirmText && !confirm(confirmText)) return;
          startTransition(async () => setState(await finishSession(slug, sessionId)));
        }}>
        {pending ? "Finishing…" : label}
      </Button>
      <FormMessage state={state} />
    </div>
  );
}

export function StartSessionButton({ slug, sessionId }: { slug: string; sessionId: string }) {
  const [state, setState] = useState<FormState>();
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <button type="button" disabled={pending}
        onClick={() => startTransition(async () => setState(await startSession(slug, sessionId)))}
        className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-red-600 px-4 py-2 font-medium text-white shadow-sm transition hover:bg-red-700 disabled:opacity-60">
        {pending ? "Starting…" : "▶ Start live session"}
      </button>
      <FormMessage state={state} />
    </div>
  );
}
