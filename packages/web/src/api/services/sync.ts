import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "../database";
import * as s from "../database/schema";
import { analyse, RECENT_HALF_LIFE_DAYS, fitLeague, type Analysis } from "../engine/model";
import { fetchTeamResults, type EspnMatch } from "./espn";

import { MODEL_LEAGUES, scoreboard } from "./scoreboards";

const TEAM_TTL = 6 * 3600_000;
let running: Promise<unknown> | null = null;

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}

const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

function seasonStart(d = new Date()) {
  return d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
}

export function isSyncRunning() {
  return running !== null;
}

export async function lastSync() {
  const [l] = await db.select().from(s.syncLogs).orderBy(desc(s.syncLogs.startedAt)).limit(1);
  return l ?? null;
}

/** Lance une synchronisation (une seule à la fois). */
export function runSync(trigger: string) {
  if (running) return running;
  running = doSync(trigger).finally(() => { running = null; });
  return running;
}

async function doSync(trigger: string) {
  const t0 = Date.now();
  const errors: string[] = [];
  const counts = { matches: 0, results: 0, teamsRefreshed: 0, historyRows: 0, analysed: 0, eligible: 0, frozen: 0 };

  // 1. Calendrier & résultats J-1 → J+3
  const fetched: EspnMatch[] = [];
  const jobs: { slug: string; name: string; date: Date }[] = [];
  for (const L of MODEL_LEAGUES) for (let d = -1; d <= 3; d++) jobs.push({ ...L, date: new Date(t0 + d * 86400_000) });
  await pool(jobs, 8, async (j) => {
    try { fetched.push(...((await scoreboard(j.slug, j.name, j.date.toISOString().slice(0, 10))).rows)); }
    catch (e) { errors.push(String((e as Error).message)); }
  });
  const uniq = [...new Map(fetched.map((m) => [m.id, m])).values()];
  counts.matches = uniq.length;

  // conserver les cotes figées si ESPN ne les fournit plus (match commencé)
  const existing = uniq.length
    ? await db.select({ id: s.matches.id, odds: s.matches.odds, analysis: s.matches.analysis, homeId: s.matches.homeId, awayId: s.matches.awayId }).from(s.matches).where(inArray(s.matches.id, uniq.map((m) => m.id)))
    : [];
  const prev = new Map(existing.map((e) => [e.id, e]));

  // 2. Historique des équipes (référence du modèle)
  const teams = new Map<string, { league: string; id: string }>();
  for (const m of uniq) {
    teams.set(`${m.league}:${m.homeId}`, { league: m.league, id: m.homeId });
    teams.set(`${m.league}:${m.awayId}`, { league: m.league, id: m.awayId });
  }
  const currentSeason = (slug: string) => MODEL_LEAGUES.some((l) => l.slug === slug && "calendarYear" in l && l.calendarYear) ? new Date(t0).getUTCFullYear() : seasonStart(new Date(t0));
  const keys = [...teams.keys()].flatMap((k) => { const cur = currentSeason(k.split(":")[0]); return [`${k}:${cur}`, `${k}:${cur - 1}`]; });
  const synced = new Map<string, number>();
  for (const c of chunk(keys, 200)) {
    const rows = await db.select().from(s.teamSync).where(inArray(s.teamSync.key, c));
    rows.forEach((r) => synced.set(r.key, r.syncedAt));
  }
  const toFetch = keys.filter((k) => {
    const at = synced.get(k);
    if (at === undefined) return true;
    return k.endsWith(`:${currentSeason(k.split(":")[0])}`) && t0 - at > TEAM_TTL; // saison précédente : figée
  });
  const histRows: (typeof s.history.$inferInsert)[] = [];
  const doneKeys: string[] = [];
  await pool(toFetch, 8, async (k) => {
    const [league, id, season] = k.split(":");
    try {
      const r = await fetchTeamResults(league, id, Number(season) === currentSeason(league) ? undefined : Number(season));
      r.forEach((x) => histRows.push({ ...x, league }));
      doneKeys.push(k);
    } catch (e) { errors.push(String((e as Error).message)); }
  });
  // résultats du jour également intégrés à l'historique
  for (const m of uniq) if (m.state === "post" && m.homeScore !== null && m.awayScore !== null)
    histRows.push({ eventId: m.id, league: m.league, date: m.kickoff, homeId: m.homeId, awayId: m.awayId, homeGoals: m.homeScore, awayGoals: m.awayScore });
  const histUniq = [...new Map(histRows.map((h) => [h.eventId, h])).values()];
  for (const c of chunk(histUniq, 150)) await db.insert(s.history).values(c).onConflictDoNothing();
  for (const c of chunk(doneKeys, 200))
    await db.insert(s.teamSync).values(c.map((key) => ({ key, syncedAt: t0 })))
      .onConflictDoUpdate({ target: s.teamSync.key, set: { syncedAt: t0 } });
  counts.teamsRefreshed = doneKeys.length;
  counts.historyRows = histUniq.length;

  // 3. Modèle par ligue + analyses + gel des pronostics
  const since = t0 - 420 * 86400_000;
  const analyses = new Map<string, Analysis>();
  for (const L of MODEL_LEAGUES) {
    const lm = uniq.filter((m) => m.league === L.slug);
    if (!lm.length) continue;
    const rows = await db.select().from(s.history).where(and(eq(s.history.league, L.slug), gte(s.history.date, since), lt(s.history.date, t0)));
    if (rows.length < 30) { errors.push(`${L.name} : historique insuffisant (${rows.length} matchs)`); continue; }
    const model = fitLeague(rows, t0);
    const recent = fitLeague(rows, t0, RECENT_HALF_LIFE_DAYS);
    for (const m of lm) {
      const p = prev.get(m.id);
      const odds = m.odds; 
      if (m.state === "pre" && m.kickoff > Date.now()) {
        // modèle ajusté uniquement sur les matchs antérieurs au coup d'envoi
        analyses.set(m.id, analyse(model, m.homeId, m.awayId, odds, Date.now(), recent));
      } else if (p?.analysis && p.homeId === m.homeId && p.awayId === m.awayId) {
        analyses.set(m.id, JSON.parse(p.analysis)); // analyse d'avant-match conservée
      }
    }
  }

  const matchRows = uniq.map((m) => {
    const p = prev.get(m.id);
    const odds = m.state === "pre" ? m.odds : m.odds ?? (p?.odds ? JSON.parse(p.odds) : null);
    const a = analyses.get(m.id);
    return {
      id: m.id, league: m.league, leagueName: m.leagueName, kickoff: m.kickoff, state: m.state,
      statusDetail: m.statusDetail, clock: m.clock, homeId: m.homeId, homeName: m.homeName, homeLogo: m.homeLogo,
      awayId: m.awayId, awayName: m.awayName, awayLogo: m.awayLogo, homeScore: m.homeScore, awayScore: m.awayScore,
      odds: odds ? JSON.stringify(odds) : null, analysis: a ? JSON.stringify(a) : null, updatedAt: t0,
    };
  });
  const ex = (c: string) => sql.raw(`excluded.${c}`);
  for (const c of chunk(matchRows, 50))
    await db.insert(s.matches).values(c).onConflictDoUpdate({
      target: s.matches.id,
      set: {
        homeId: ex("home_id"), awayId: ex("away_id"), homeName: ex("home_name"), awayName: ex("away_name"), homeLogo: ex("home_logo"), awayLogo: ex("away_logo"),
        state: ex("state"), statusDetail: ex("status_detail"), clock: ex("clock"), kickoff: ex("kickoff"),
        homeScore: ex("home_score"), awayScore: ex("away_score"), odds: ex("odds"), analysis: ex("analysis"), updatedAt: ex("updated_at"),
      },
    });

  const freeze: (typeof s.predictions.$inferInsert)[] = [];
  for (const m of uniq) {
    const a = analyses.get(m.id);
    if (!a || m.state !== "pre") continue;
    counts.analysed++;
    if (!a.eligible) continue;
    counts.eligible++;
    const frozenAt = Date.now();
    if (m.kickoff <= frozenAt || a.computedAt >= m.kickoff) continue; // jamais après le coup d'envoi
    const odds = m.odds;
    if (!odds) continue;
    freeze.push({
      matchId: m.id, engineVersion: a.engineVersion, league: m.league, kickoff: m.kickoff, homeName: m.homeName, awayName: m.awayName,
      pHome: a.final.home, pDraw: a.final.draw, pAway: a.final.away, pOver25: a.over25, pBtts: a.btts,
      xgHome: a.xgHome, xgAway: a.xgAway, topScores: JSON.stringify(a.topScores), odds: JSON.stringify(odds),
      confidence: a.confidence, confidenceScore: a.confidenceScore, createdAt: frozenAt,
    });
  }
  for (const c of chunk(freeze, 50)) {
    const archived = await db.select({ id: s.predictions.matchId }).from(s.predictions).where(inArray(s.predictions.matchId, c.map((p) => p.matchId)));
    const alreadyFrozen = new Set(archived.map((p) => p.id));
    const valid = c.filter((p) => !alreadyFrozen.has(p.matchId) && p.kickoff > Date.now());
    if (!valid.length) continue;
    const r = await db.insert(s.predictions).values(valid).onConflictDoNothing().returning({ id: s.predictions.id });
    counts.frozen += r.length;
  }

  // 4. Résultats finaux
  const finals = uniq.filter((m) => m.state === "post" && m.homeScore !== null && m.awayScore !== null);
  for (const c of chunk(finals, 50)) {
    if (!c.length) continue;
    await db.insert(s.results)
      .values(c.map((m) => ({ matchId: m.id, homeGoals: m.homeScore!, awayGoals: m.awayScore!, source: "ESPN", finalizedAt: t0 })))
      .onConflictDoUpdate({ target: s.results.matchId, set: { homeGoals: ex("home_goals"), awayGoals: ex("away_goals"), finalizedAt: ex("finalized_at") } });
    counts.results += c.length;
  }

  const log = { trigger, startedAt: t0, durationMs: Date.now() - t0, ok: errors.length === 0, counts: JSON.stringify(counts), errors: JSON.stringify(errors.slice(0, 30)) };
  await db.insert(s.syncLogs).values(log);
  return { ...log, counts, errors };
}
