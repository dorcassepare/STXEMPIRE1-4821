import type { EspnMatch } from "./espn";

const cache = new Map<number, Promise<{ at: number; rows: EspnMatch[] }>>();
const expiry = new Map<number, number>();

/** No live score or odds inferred from this season-calendar feed. */
export function parseOpenLiga(row: any): EspnMatch | null {
  const kickoff = Date.parse(row?.matchDateTimeUTC);
  const h = row?.team1, a = row?.team2;
  if (!Number.isSafeInteger(row?.matchID) || !Number.isFinite(kickoff) || !h?.teamName || !a?.teamName || !h.teamId || !a.teamId) return null;
  const final = Array.isArray(row.matchResults) ? row.matchResults.find((r: any) => r.resultTypeKind === "After90Minutes" || r.resultTypeID === 2) : undefined;
  const score = (value: unknown) => typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
  const done = row.matchIsFinished === true;
  const scheduled = !done && row.matchIsFinished === false && kickoff > Date.now();
  const crest = (url: unknown) => typeof url === "string" && url.startsWith("https://") ? url : null;
  return {
    id: `ol-${row.matchID}`, league: "ger.1", leagueName: "Bundesliga", kickoff,
    state: done ? "post" : scheduled ? "pre" : "other", statusDetail: done ? "Terminé" : scheduled ? "Programmé" : "Statut à confirmer", clock: null,
    homeId: `ol-${h.teamId}`, homeName: h.teamName, homeLogo: crest(h.teamIconUrl), homeScore: done ? score(final?.pointsTeam1) : null,
    awayId: `ol-${a.teamId}`, awayName: a.teamName, awayLogo: crest(a.teamIconUrl), awayScore: done ? score(final?.pointsTeam2) : null,
    odds: null,
  };
}

export function readBundesliga(day: string) {
  const y = Number(day.slice(0, 4)), month = Number(day.slice(5, 7));
  const season = month >= 7 ? y : y - 1;
  const now = Date.now();
  const previous = cache.get(season);
  if (previous && (expiry.get(season) ?? 0) > now) return previous;
  const pending = (async () => {
    const r = await fetch(`https://api.openligadb.de/getmatchdata/bl1/${season}`, { signal: AbortSignal.timeout(4500), headers: { accept: "application/json" } });
    if (!r.ok) throw new Error("OpenLigaDB indisponible");
    const raw: unknown = await r.json();
    if (!Array.isArray(raw) || !raw.length) throw new Error("OpenLigaDB : calendrier indisponible");
    return { at: Date.now(), rows: raw.map(parseOpenLiga).filter((m): m is EspnMatch => m !== null) };
  })();
  cache.set(season, pending);
  expiry.set(season, now + 5 * 60_000);
  void pending.catch(() => { expiry.set(season, Date.now() + 60_000); });
  return pending;
}
