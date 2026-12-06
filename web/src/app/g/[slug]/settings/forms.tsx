"use client";

import { useActionState, useState, useTransition } from "react";
import { renameGroup, renameMe, resetInviteCode } from "@/lib/actions/settings";
import { Button, Field, FormMessage } from "@/components/ui";
import type { FormState } from "@/lib/form-state";

export function RenameGroupForm({ slug, name }: { slug: string; name: string }) {
  const [state, action, pending] = useActionState(renameGroup.bind(null, slug), undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <Field label="Group name" id="name" defaultValue={name} minLength={2} maxLength={60} required />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending} className="self-start">{pending ? "Saving…" : "Save name"}</Button>
    </form>
  );
}

export function RenameMeForm({ slug, name }: { slug: string; name: string }) {
  const [state, action, pending] = useActionState(renameMe.bind(null, slug), undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <Field label="Your display name in this group" id="displayName" defaultValue={name} minLength={2} maxLength={30} required />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending} className="self-start">{pending ? "Saving…" : "Save my name"}</Button>
    </form>
  );
}

export function ResetInviteButton({ slug }: { slug: string }) {
  const [state, setState] = useState<FormState>();
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      <Button type="button" variant="danger" className="self-start" disabled={pending}
        onClick={() => {
          if (!confirm("Create a new invite link? The current link and code will stop working.")) return;
          startTransition(async () => setState(await resetInviteCode(slug)));
        }}>
        {pending ? "Resetting…" : "Reset invite link"}
      </Button>
      <FormMessage state={state} />
    </div>
  );
}
