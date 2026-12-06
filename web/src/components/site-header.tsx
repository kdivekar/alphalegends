import { Suspense } from "react";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { homePath } from "@/lib/home";
import { signOut } from "@/app/auth-actions";

export const BRAND = "Kickabout";

/**
 * Kickabout mark: a "K" whose lower leg has just kicked a football.
 * Same artwork as app/icon.svg and docs/brand/kickabout-mark.svg; the green
 * tile is drawn with CSS so no SVG gradient id can clash between instances.
 */
export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <span aria-hidden className={`inline-block overflow-hidden rounded-[23%] bg-gradient-to-br from-emerald-500 to-emerald-700 shadow-sm ${className}`}>
      <svg viewBox="0 0 64 64" className="size-full">
        <g stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none">
          <path d="M18 12V52" /><path d="M40 12L20 32" /><path d="M23 31L32.5 41.5" />
        </g>
        <circle cx="44.5" cy="46" r="10.5" fill="#fff" />
        <path d="M44.5 40.6l5.1 3.7-1.95 6h-6.3l-1.95-6z" fill="#065f46" />
        <path d="M44.5 40.6V35.8M49.6 44.3L54.4 42.8M47.65 50.3L50.6 54.3M41.35 50.3L38.4 54.3M39.4 44.3L34.6 42.8" stroke="#065f46" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-900/5 bg-white/80 backdrop-blur-md dark:border-white/10 dark:bg-zinc-950/80">
      <div className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
        <Suspense fallback={<BrandLink href="/" />}>
          <HomeBrandLink />
        </Suspense>
        <Suspense fallback={null}>
          <UserNav />
        </Suspense>
      </div>
    </header>
  );
}

function BrandLink({ href }: { href: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-bold tracking-tight">
      <BrandMark />
      <span>{BRAND}</span>
    </Link>
  );
}

/** Logo link: the landing page when signed out, the user's home when signed in. */
async function HomeBrandLink() {
  const user = await getUser();
  return <BrandLink href={user ? await homePath(user.id) : "/"} />;
}

async function UserNav() {
  const user = await getUser();
  if (!user)
    return (
      <nav className="flex items-center gap-2 text-sm">
        <Link href="/login" className="rounded-lg px-3 py-1.5 font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800">Log in</Link>
        <Link href="/signup" className="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white shadow-sm hover:bg-emerald-700">Sign up</Link>
      </nav>
    );
  return (
    <nav className="flex items-center gap-1 text-sm">
      <Link href="/groups" className="rounded-lg px-3 py-1.5 font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800">My groups</Link>
      <form action={signOut}>
        <button type="submit" className="rounded-lg px-3 py-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">Log out</button>
      </form>
    </nav>
  );
}
