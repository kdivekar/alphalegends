import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth";
import { siteUrl } from "@/lib/site-url";

/**
 * Landing point for links in Supabase emails (sign-up confirmation etc.).
 * Supports both the default PKCE link (?code=) and token-hash links
 * (?token_hash=&type=) if the email templates are customised later.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  // Not request.nextUrl.origin: inside Docker that is the container address.
  const origin = await siteUrl();
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  let error: { message: string } | null = null;

  if (code) {
    ({ error } = await supabase.auth.exchangeCodeForSession(code));
  } else if (tokenHash && type) {
    ({ error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type }));
  } else {
    error = { message: "missing code" };
  }

  if (!error) return NextResponse.redirect(new URL(next, origin));

  const message = "That link is invalid or has expired. Log in, or sign up again to get a new link.";
  return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(message)}`, origin));
}
