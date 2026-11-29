export const DAY_MS = 86_400_000;
export const DEFAULT_ZONE = "Africa/Abidjan";
const formatters = new Map<string, Intl.DateTimeFormat>();
export function localDay(ms: number, zone: string) {
  let format = formatters.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
    if (formatters.size >= 128) formatters.clear();
    formatters.set(zone, format);
  }
  const parts = format.formatToParts(ms);
  return ["year", "month", "day"].map((p) => parts.find((x) => x.type === p)!.value).join("-");
}
export const shiftDay = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

/** ESPN regroupe notamment des rencontres après minuit UTC dans la journée américaine précédente. */
export function scoreboardDays(day: string, zone: string) {
  const midnight = Date.parse(`${day}T00:00:00Z`);
  const start = midnight - 15 * 3600_000;
  const end = midnight + DAY_MS + 15 * 3600_000;
  const days = new Set<string>();
  for (let t = start; t <= end; t += 900_000) {
    if (localDay(t, zone) !== day) continue;
    days.add(localDay(t, "America/New_York"));
    days.add(localDay(t, "UTC"));
  }
  return [...days].sort();
}
