"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signUp } from "@/app/auth-actions";
import { Button, Field, FormMessage } from "@/components/ui";

export function SignupForm() {
  const next = useSearchParams().get("next") ?? "";
  const [state, action, pending] = useActionState(signUp, undefined);

  if (state?.message) return <FormMessage state={state} />;

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Your name" id="name" autoComplete="nickname" minLength={2} maxLength={30} required
        placeholder="How your teammates know you" />
      <Field label="Email" id="email" type="email" autoComplete="email" required />
      <Field label="Password" id="password" type="password" autoComplete="new-password" minLength={8} required
        placeholder="At least 8 characters" />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>{pending ? "Creating account…" : "Create account"}</Button>
      <p className="text-center text-sm text-zinc-500">
        Already have an account?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-medium text-emerald-700 underline dark:text-emerald-400">
          Log in
        </Link>
      </p>
    </form>
  );
}
