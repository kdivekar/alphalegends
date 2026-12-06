"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn } from "@/app/auth-actions";
import { Button, Field, FormMessage } from "@/components/ui";

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const linkError = params.get("error");
  const [state, action, pending] = useActionState(signIn, linkError ? { error: linkError } : undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Email" id="email" type="email" autoComplete="email" required />
      <Field label="Password" id="password" type="password" autoComplete="current-password" required />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>{pending ? "Logging in…" : "Log in"}</Button>
      <p className="text-center text-sm text-zinc-500">
        New here?{" "}
        <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="font-medium text-emerald-700 underline dark:text-emerald-400">
          Create an account
        </Link>
      </p>
    </form>
  );
}
