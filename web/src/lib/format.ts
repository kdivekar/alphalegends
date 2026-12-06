/** "2026-12-06" -> "Sun 6 Dec 2026" (date-only, no timezone shifts). */
export function formatDate(isoDate: string, opts: { year?: boolean } = { year: true }) {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(opts.year ? { year: "numeric" } : {}),
  });
}

/** "19:30:00" -> "19:30" */
export function formatTime(time: string | null) {
  return time ? time.slice(0, 5) : null;
}

/** "2026-12-01" -> "Dec 2026" */
export function formatMonth(isoDate: string) {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", month: "short", year: "numeric" });
}

/** "2026-12-01" -> "December 2026" */
export function formatMonthLong(isoDate: string) {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", month: "long", year: "numeric" });
}

/** "2026-12-01" <-> "2026-12" for URLs. */
export const monthToParam = (isoDate: string) => isoDate.slice(0, 7);
export const paramToMonth = (param: string) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(param) ? `${param}-01` : null);
