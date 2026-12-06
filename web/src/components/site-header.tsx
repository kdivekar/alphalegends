import { Suspense } from "react";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { signOut } from "@/app/auth-actions";

export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <span aria-hidden className={`inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-800 text-white shadow-sm ${className}`}>
      <svg viewBox="0 0 24 24" className="size-[60%]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5l3.2 2.3-1.2 3.8h-4l-1.2-3.8z" fill="currentColor" stroke="none" />
        <path d="M12 7.5V3.3M15.2 9.8l4-1.3M14 13.6l2.5 3.4M10 13.6l-2.5 3.4M8.8 9.8l-4-1.3" />
      </svg>
    </span>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-900/5 bg-white/80 backdrop-blur-md dark:border-white/10 dark:bg-zinc-950/80">
      <div className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
          <BrandMark />
          <span>Alpha Legends</span>
        </Link>
        <Suspense fallback={null}>
          <UserNav />
        </Suspense>
      </div>
    </header>
  );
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
