import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = { id: string; email: string };

/** The signed-in user, or null. Validates the JWT (getClaims), not just the cookie. */
export async function getUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { id: claims.sub, email: String(claims.email ?? "") };
}

/** The signed-in user; redirects to /login (then back to `next`) if there is none. */
export async function requireUser(next?: string): Promise<CurrentUser> {
  const user = await getUser();
  if (!user) redirect(loginUrl(next));
  return user;
}

export function loginUrl(next?: string) {
  return next ? `/login?next=${encodeURIComponent(next)}` : "/login";
}

/** Only allow same-site relative paths as post-login destinations (no open redirects). */
export function safeNext(value: unknown, fallback = "/groups"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
