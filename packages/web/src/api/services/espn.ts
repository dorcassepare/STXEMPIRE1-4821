import { americanToDecimal, type OddsMove, type OddsSnapshot } from "../engine/model";

export const LEAGUES: { slug: string; name: string }[] = [
  { slug: "eng.1", name: "Premier League" },
  { slug: "esp.1", name: "LaLiga" },
  { slug: "ita.1", name: "Serie A" },
  { slug: "ger.1", name: "Bundesliga" },
  { slug: "fra.1", name: "Ligue 1" },
  { slug: "ned.1", name: "Eredivisie" },
  { slug: "por.1", name: "Primeira Liga" },
];

const BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer";

export async function fetchJson(url: string, tries = 3, timeoutMs = 10000): Promise<any> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; STX-EMPIRE/1.0)" } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      last = e;
      if (i + 1 < tries) await new Promise((res) => setTimeout(res, 350 * (i + 1)));
    }
  }
  throw new Error(`ESPN injoignable après ${tries} tentatives (${url.replace(BASE, "")}) : ${String((last as Error)?.message ?? last)}`);
}

export type EspnMatch = {
  id: string; league: string; leagueName: string; kickoff: number;
  state: string; statusDetail: string; clock: string | null;
  homeId: string; homeName: string; homeLogo: string | null;
  awayId: string; awayName: string; awayLogo: string | null;
  homeScore: number | null; awayScore: number | null;
  odds: OddsSnapshot | null;
};

export function parseOdds(c: any, now: number): OddsSnapshot | null {
  const o = c?.odds?.[0];
  if (!o) return null;
  const price = (v: unknown) => /^(?:[+-]?\d+|EVEN)$/.test(String(v)) && (v === "EVEN" || Math.abs(Number(v)) >= 100)
    ? americanToDecimal(v as string | number) : null;
  const home = price(o.moneyline?.home?.close?.odds ?? o.homeTeamOdds?.moneyLine);
  const away = price(o.moneyline?.away?.close?.odds ?? o.awayTeamOdds?.moneyLine);
  const draw = price(o.moneyline?.draw?.close?.odds ?? o.drawOdds?.moneyLine);
  if (!home || !draw || !away) return null;
  const total = (v: unknown, side: string) => typeof v === "string" && new RegExp(`^${side}(\\d+(?:\\.\\d+)?)$`, "i").test(v) ? Number(v.slice(1)) : null;
  const overLine = total(o.total?.over?.close?.line, "o"), underLine = total(o.total?.under?.close?.line, "u");
  const line = overLine !== null && overLine === underLine ? overLine : null;
  const over = line === null ? null : price(o.total?.over?.close?.odds);
  const under = line === null ? null : price(o.total?.under?.close?.odds);
  const moves: OddsMove[] = [];
  const movement = (label: string, outcome: any, withLine = false) => {
    const from = price(outcome?.open?.odds), to = price(outcome?.close?.odds);
    if (!from || !to) return;
    const fromLine = outcome.open.line, toLine = outcome.close.line;
    if (withLine && (typeof fromLine !== "string" || typeof toLine !== "string")) return;
    moves.push({ label, from, to, ...(withLine ? { fromLine, toLine } : {}) });
  };
  movement("Domicile", o.moneyline?.home);
  movement("Nul", o.moneyline?.draw);
  movement("Extérieur", o.moneyline?.away);
  movement("Plus de buts", o.total?.over, true);
  movement("Moins de buts", o.total?.under, true);
  const spread = o.pointSpread;
  movement("Handicap domicile", spread?.home, true);
  movement("Handicap extérieur", spread?.away, true);
  const hl = Number(spread?.home?.close?.line), al = Number(spread?.away?.close?.line);
  const hp = price(spread?.home?.close?.odds), ap = price(spread?.away?.close?.odds);
  const handicap = [0.5, 1.5].includes(Math.abs(hl)) && hl === -al && hp && ap ? { line: hl, home: hp, away: ap } : undefined;
  return { provider: o.provider?.name ?? "Fournisseur non précisé (ESPN)", home, draw, away, line, over, under, fetchedAt: now, moves, handicap,
    marketVerified: !!o.provider?.name && ["home", "draw", "away"].every((side) => price(o.moneyline?.[side]?.close?.odds) !== null) };
}

export function parseEvent(e: any, league: string, leagueName: string, now: number): EspnMatch | null {
  const c = e?.competitions?.[0];
  if (!c) return null;
  const h = c.competitors?.find((x: any) => x.homeAway === "home");
  const a = c.competitors?.find((x: any) => x.homeAway === "away");
  if (!h?.team?.id || !a?.team?.id || !e.id || !Number.isFinite(Date.parse(e.date))) return null;
  const status = c.status ?? e.status;
  const st = status?.type ?? {};
  const clock = typeof status?.displayClock === "string" ? status.displayClock : null;
  const score = (x: any) => {
    const v = typeof x.score === "object" ? x.score?.value : x.score;
    const n = typeof v === "number" || typeof v === "string" && /^\d+$/.test(v.trim()) ? Number(v) : NaN;
    return Number.isInteger(n) && n >= 0 ? n : null;
  };
  const excluded = /POSTPONED|CANCEL+ED|ABANDONED|SUSPENDED|FORFEIT/.test(st.name ?? "");
  const state = excluded ? "other" : st.completed === true ? "post" : st.state === "pre" || st.state === "in" ? st.state : "other";
  return {
    id: String(e.id), league, leagueName,
    kickoff: Date.parse(e.date),
    state, statusDetail: st.shortDetail ?? st.detail ?? st.description ?? "",
    clock,
    homeId: String(h.team?.id), homeName: h.team?.displayName ?? "Non disponible", homeLogo: h.team?.logo ?? h.team?.logos?.[0]?.href ?? null,
    awayId: String(a.team?.id), awayName: a.team?.displayName ?? "Non disponible", awayLogo: a.team?.logo ?? a.team?.logos?.[0]?.href ?? null,
    homeScore: state === "in" || state === "post" ? score(h) : null,
    awayScore: state === "in" || state === "post" ? score(a) : null,
    odds: state === "pre" ? parseOdds(c, now) : null,
  };
}

const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

export async function fetchScoreboard(league: string, leagueName: string, date: Date) {
  const d = await fetchJson(`${BASE}/${league}/scoreboard?dates=${ymd(date)}&limit=200`, 2, 4000);
  if (!Array.isArray(d?.events) || !d?.leagues?.length) throw new Error("Réponse ESPN non reconnue");
  const now = Date.now();
  return ((d.events ?? []) as any[]).map((e) => parseEvent(e, league, leagueName, now)).filter(Boolean) as EspnMatch[];
}

export async function fetchTeamResults(league: string, teamId: string, season?: number) {
  const d = await fetchJson(`${BASE}/${league}/teams/${teamId}/schedule${season ? `?season=${season}` : ""}`);
  const out: { eventId: string; date: number; homeId: string; awayId: string; homeGoals: number; awayGoals: number }[] = [];
  for (const e of (d.events ?? []) as any[]) {
    const m = parseEvent(e, league, league, Date.now());
    if (!m || m.state !== "post" || m.homeScore === null || m.awayScore === null) continue;
    const det = e.competitions?.[0]?.status?.type?.name ?? "";
    if (/POSTPONED|CANCELED|ABANDONED|EXTRA_TIME|PENALT|SHOOTOUT|FORFEIT/.test(det)) continue;
    out.push({ eventId: m.id, date: m.kickoff, homeId: m.homeId, awayId: m.awayId, homeGoals: m.homeScore, awayGoals: m.awayScore });
  }
  return out;
}

export async function pingEspn() {
  const t = Date.now();
  await fetchJson(`${BASE}/eng.1/scoreboard`);
  return Date.now() - t;
}
