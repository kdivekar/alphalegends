import { Suspense } from "react";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { signOut } from "@/app/auth-actions";

export function SiteHeader() {
  return (
    <header className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-6">
        <Link href="/" className="font-bold tracking-tight">⚽ Alpha Legends</Link>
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
      <nav className="flex items-center gap-4 text-sm">
        <Link href="/login" className="hover:underline">Log in</Link>
        <Link href="/signup" className="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-700">Sign up</Link>
      </nav>
    );
  return (
    <nav className="flex items-center gap-4 text-sm">
      <Link href="/groups" className="hover:underline">My groups</Link>
      <form action={signOut}>
        <button type="submit" className="text-zinc-500 hover:underline">Log out</button>
      </form>
    </nav>
  );
}
