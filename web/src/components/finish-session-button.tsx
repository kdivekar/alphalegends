"use client";

import { useState, useTransition } from "react";
import { finishSession } from "@/lib/actions/sessions";
import { Button, FormMessage } from "./ui";
import type { FormState } from "@/lib/form-state";

export function FinishSessionButton({ slug, sessionId }: { slug: string; sessionId: string }) {
  const [state, setState] = useState<FormState>();
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <Button type="button" disabled={pending} className="self-start"
        onClick={() => startTransition(async () => setState(await finishSession(slug, sessionId)))}>
        {pending ? "Finishing…" : "Finish & count in stats"}
      </Button>
      <FormMessage state={state} />
    </div>
  );
}
