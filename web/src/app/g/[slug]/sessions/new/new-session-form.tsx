"use client";

import { useActionState, useEffect, useState } from "react";
import { createSession } from "@/lib/actions/sessions";
import { Button, Field, FormMessage } from "@/components/ui";

export function NewSessionForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(createSession.bind(null, slug), undefined);
  // Default to today in the user's own timezone (set after mount, not at prerender).
  const [today, setToday] = useState("");
  useEffect(() => {
    const d = new Date();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToday(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  }, []);

  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Date" id="session_date" type="date" required key={today} defaultValue={today} />
      <Field label="Kick-off time" id="kickoff_time" type="time" />
      <Field label="Venue" id="venue" placeholder="Optional" maxLength={80} />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Next: pick players"}</Button>
    </form>
  );
}
