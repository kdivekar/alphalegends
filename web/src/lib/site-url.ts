import "server-only";
import { headers } from "next/headers";

/**
 * Public base URL of the app, used in email links.
 * Set SITE_URL in production (e.g. https://alphalegends.example.com); behind a
 * proxy the Host header may not be the public address.
 */
export async function siteUrl(): Promise<string> {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
