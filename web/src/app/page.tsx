import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Alpha Legends</h1>
      <p className="max-w-md text-lg text-zinc-500">
        Track your weekly football: who played, goals, assists, saves, player of the session and player of the month.
      </p>
      <div className="flex gap-3">
        <Link href="/signup" className="rounded-lg bg-emerald-600 px-5 py-2.5 font-medium text-white hover:bg-emerald-700">Get started</Link>
        <Link href="/groups" className="rounded-lg border border-zinc-300 px-5 py-2.5 font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">My groups</Link>
      </div>
    </main>
  );
}
