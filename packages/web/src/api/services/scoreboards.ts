import { localDay, scoreboardDays } from "../../shared/calendar";
import { readBundesliga } from "./openliga";
import { fetchScoreboard, LEAGUES, type EspnMatch } from "./espn";

export const MODEL_LEAGUES = [...LEAGUES,
  { slug: "eng.2", name: "Championship" },
  { slug: "fra.2", name: "Ligue 2" },
  { slug: "jpn.1", name: "J1 League", calendarYear: true },
  { slug: "usa.1", name: "MLS", calendarYear: true },
  { slug: "bra.1", name: "Brasileirão", calendarYear: true },
];
export const DAILY_LEAGUES = [...MODEL_LEAGUES,
  { slug: "uefa.champions", name: "Ligue des champions" },
  { slug: "uefa.europa", name: "Ligue Europa" },
];

type Snapshot = { at: number; rows: EspnMatch[] };
type Entry = { snapshot?: Snapshot; retryAt?: number; pending?: Promise<Snapshot> };
const cache = new Map<string, Entry>();
const queue: (() => void)[] = [];
let active = 0;
function pump() {
  while (active < 10 && queue.length) { active++; queue.shift()!(); }
}
function enqueue<T>(fn: () => Promise<T>) {
  return new Promise<T>((resolve, reject) => {
    queue.push(() => { void fn().then(resolve, reject).finally(() => { active--; pump(); }); });
    pump();
  });
}

export async function scoreboard(league: string, name: string, date: string) {
  const key = `${league}:${date}`;
  const now = Date.now();
  let entry = cache.get(key);
  if (!entry) {
    if (cache.size >= 512) {
      const drop = [...cache].find(([, v]) => !v.pending);
      if (drop) cache.delete(drop[0]);
    }
    entry = {};
    cache.set(key, entry);
  }
  const e = entry;
  const old = date < localDay(now - 86_400_000, "America/New_York");
  const hot = e.snapshot?.rows.some((m) => m.state === "in" || m.state === "pre" && m.kickoff <= now + 120_000 && m.kickoff > now - 4 * 3600_000);
  const ttl = hot ? 25_000 : old ? 3_600_000 : 60_000;
  if (e.snapshot && now - e.snapshot.at < ttl) return e.snapshot;
  if ((e.retryAt ?? 0) > now) throw new Error("Tableau ESPN indisponible");
  if (!e.pending) e.pending = enqueue(async () => {
    try {
      const rows = await fetchScoreboard(league, name, new Date(`${date}T00:00:00Z`));
      return e.snapshot = { at: Date.now(), rows };
    } catch (error) {
      e.retryAt = Date.now() + 60_000;
      throw error;
    } finally { e.pending = undefined; }
  });
  return e.pending;
}

export type SourceMatch = EspnMatch & { sourceAt: number; stale: boolean; source: "ESPN" | "OpenLigaDB" };

export async function readDay(day: string, zone: string, onlyLeague?: string, forceFallback = false) {
  const dates = scoreboardDays(day, zone);
  const fallback = async () => {
    const snapshot = await readBundesliga(day);
    return snapshot.rows.filter((m) => localDay(m.kickoff, zone) === day).map((m): SourceMatch => ({ ...m, source: "OpenLigaDB", sourceAt: snapshot.at, stale: false }));
  };
  if (forceFallback && onlyLeague === "ger.1") {
    const matches = await fallback().catch(() => []);
    return { day, zone, matches, unavailable: [], sourceAt: matches[0]?.sourceAt ?? null };
  }
  const leagues = DAILY_LEAGUES.filter((l) => !onlyLeague || l.slug === onlyLeague);
  const reports = await Promise.all(leagues.flatMap((l) => dates.map(async (date) => {
    try { return { l, snapshot: await scoreboard(l.slug, l.name, date), stale: false }; }
    catch { return { l, snapshot: cache.get(`${l.slug}:${date}`)?.snapshot, stale: true }; }
  })));
  const matches = new Map<string, SourceMatch>();
  for (const { snapshot, stale } of reports) {
    if (!snapshot) continue;
    for (const m of snapshot.rows) {
      if (localDay(m.kickoff, zone) !== day) continue;
      const p = matches.get(m.id);
      if (!p || (p.stale && !stale) || (p.stale === stale && snapshot.at >= p.sourceAt))
        matches.set(m.id, { ...m, source: "ESPN", sourceAt: snapshot.at, stale });
    }
  }
  const unavailable = [...new Set(reports.filter((r) => r.stale).map((r) => r.l.name))];
  if (reports.some((r) => r.l.slug === "ger.1" && r.stale) && ![...matches.values()].some((m) => m.league === "ger.1")) {
    for (const m of await fallback().catch(() => [])) matches.set(m.id, m);
  }
  const stamps = reports.flatMap((r) => r.snapshot && !r.stale ? [r.snapshot.at] : []);
  return { day, zone, matches: [...matches.values()].sort((a, b) => a.kickoff - b.kickoff), unavailable, sourceAt: stamps.length ? Math.min(...stamps) : null };
}
