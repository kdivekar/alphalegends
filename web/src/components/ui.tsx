import type { ComponentProps, ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-900/5 sm:p-6 dark:bg-zinc-900 dark:ring-white/10 ${className}`}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-lg font-semibold tracking-tight">{children}</h2>
      {aside && <div className="text-sm text-zinc-500">{aside}</div>}
    </div>
  );
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor: string }) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
      {children}
    </label>
  );
}

export function Input(props: ComponentProps<"input">) {
  return (
    <input
      {...props}
      className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/15 dark:border-zinc-700 dark:bg-zinc-950"
    />
  );
}

export function Field({ label, id, ...input }: { label: string; id: string } & ComponentProps<"input">) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} {...input} />
    </div>
  );
}

const BUTTON = {
  primary: "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 active:bg-emerald-800",
  secondary: "bg-white text-zinc-800 ring-1 ring-zinc-300 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-100 dark:ring-zinc-700 dark:hover:bg-zinc-800",
  danger: "bg-white text-red-600 ring-1 ring-red-200 hover:bg-red-50 dark:bg-zinc-900 dark:ring-red-900 dark:hover:bg-red-950",
};

export const buttonClass = (variant: keyof typeof BUTTON = "primary", extra = "") =>
  `inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${BUTTON[variant]} ${extra}`;

export function Button({ variant = "primary", className = "", ...props }: { variant?: keyof typeof BUTTON } & ComponentProps<"button">) {
  return <button {...props} className={buttonClass(variant, className)} />;
}

export function FormMessage({ state }: { state?: { error?: string; message?: string } }) {
  if (state?.error)
    return <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{state.error}</p>;
  if (state?.message)
    return <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{state.message}</p>;
  return null;
}

// --- Avatars ----------------------------------------------------------------

const AVATAR_COLORS = [
  "bg-emerald-600", "bg-sky-600", "bg-violet-600", "bg-rose-600",
  "bg-amber-600", "bg-teal-600", "bg-indigo-600", "bg-fuchsia-600", "bg-orange-600", "bg-cyan-700",
];

function hash(text: string) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const SIZES = { xs: "size-6 text-[10px]", sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-16 text-xl", xl: "size-20 text-2xl" };

/** Coloured initials, stable per name. */
export function Avatar({ name, size = "sm", className = "" }: { name: string; size?: keyof typeof SIZES; className?: string }) {
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${AVATAR_COLORS[hash(name) % AVATAR_COLORS.length]} ${SIZES[size]} ${className}`}>
      {initials(name)}
    </span>
  );
}

/** Group logo image, or an initials badge when the group has none. */
export function GroupLogo({ name, url, size = "md", className = "" }: { name: string; url?: string | null; size?: keyof typeof SIZES; className?: string }) {
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small, already-resized public image
      <img src={url} alt={`${name} logo`} className={`shrink-0 rounded-2xl bg-white object-cover ring-1 ring-black/5 ${SIZES[size]} ${className}`} />
    );
  }
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-800 font-bold text-white ring-1 ring-black/5 ${SIZES[size]} ${className}`}>
      {initials(name)}
    </span>
  );
}
