import Link from "next/link";
import { BrandMark } from "@/components/site-header";
import { PitchBackground } from "@/components/pitch";

const FEATURES = [
  { icon: "📋", title: "Record every session", text: "Pick who played, split the teams, enter the score and stats from your phone in a minute." },
  { icon: "📈", title: "Stats that build up", text: "Goals, assists, saves, wins and clean sheets, all-time and month by month." },
  { icon: "⭐", title: "Awards", text: "Player of the session every week and player of the month at the end of it." },
  { icon: "👥", title: "Your group only", text: "Invite your players with a link. Each group's data is private to its members." },
];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <section className="relative isolate overflow-hidden text-white">
        <PitchBackground className="-z-20" />
        {/* Shade the grass behind the text so it stays readable */}
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgb(0_0_0/0.45),rgb(0_0_0/0.15)_55%,rgb(0_0_0/0.35))]" />
        <div className="mx-auto flex min-h-[560px] w-full max-w-4xl flex-col items-center justify-center gap-6 px-6 py-20 text-center sm:min-h-[600px]">
          <BrandMark className="size-16 shadow-xl ring-4 ring-white/30" />
          <h1 className="text-5xl font-extrabold tracking-tight drop-shadow-[0_2px_12px_rgb(0_0_0/0.5)] sm:text-7xl">
            Alpha Legends
          </h1>
          <p className="max-w-xl text-lg font-medium text-white/95 drop-shadow-[0_1px_6px_rgb(0_0_0/0.6)] sm:text-xl">
            The scoreboard for your weekly football. Track who played, who scored and who was the legend of the night.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/signup" className="rounded-xl bg-white px-6 py-3 font-semibold text-emerald-800 shadow-lg transition hover:bg-emerald-50">
              Get started, it&apos;s free
            </Link>
            <Link href="/groups" className="rounded-xl bg-black/25 px-6 py-3 font-semibold text-white ring-1 ring-white/60 backdrop-blur-sm transition hover:bg-black/35">
              My groups
            </Link>
          </div>
        </div>
      </section>
      <section className="mx-auto grid w-full max-w-4xl gap-4 px-6 py-12 sm:grid-cols-2">
        {FEATURES.map((f) => (
          <div key={f.title} className="flex gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-white/10">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-xl dark:bg-emerald-950">{f.icon}</span>
            <div>
              <h2 className="font-semibold">{f.title}</h2>
              <p className="text-sm text-zinc-500">{f.text}</p>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
