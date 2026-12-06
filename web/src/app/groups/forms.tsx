"use client";

import { useActionState } from "react";
import { createGroup, joinGroup } from "./actions";
import { Button, Field, FormMessage } from "@/components/ui";

export function CreateGroupForm() {
  const [state, action, pending] = useActionState(createGroup, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Group name" id="groupName" minLength={2} maxLength={60} required placeholder="e.g. Thursday Night Football" />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create group"}</Button>
    </form>
  );
}

export function JoinGroupForm({ defaultCode = "" }: { defaultCode?: string }) {
  const [state, action, pending] = useActionState(joinGroup, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Invite code" id="code" defaultValue={defaultCode} required autoCapitalize="none" autoComplete="off" placeholder="8 characters" />
      <Field label="Display name in this group (optional)" id="displayName" maxLength={30} placeholder="Defaults to your name" />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>{pending ? "Joining…" : "Join group"}</Button>
    </form>
  );
}
