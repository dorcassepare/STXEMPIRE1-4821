import { z } from "zod";
import { ORPCError } from "@orpc/server";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { base } from "../__core/app";
import { db } from "../database";
import * as s from "../database/schema";
import { devig, publishedScoreMatrix, ENGINE_VERSION, type Analysis, type OddsSnapshot } from "../engine/model";
import { buildCombos, confRank, isEligible, kellyStake, type Selection } from "../engine/coupon";
import { buildHistory, type FrozenPrediction } from "../engine/stats";
import { isSyncRunning, lastSync, runSync } from "../services/sync";
import { DAILY_LEAGUES, MODEL_LEAGUES, readDay } from "../services/scoreboards";
import { liveForecast, publishedAnalysis } from "../engine/publication";
import { COUPON_CATEGORIES, type CouponCategory } from "../../shared/coupon-categories";
import { DEFAULT_ZONE, localDay, shiftDay } from "../../shared/calendar";

const zoneSchema = z.string().max(64).refine((zone) => {
  try { localDay(0, zone); return true; } catch { return false; }
}).default(DEFAULT_ZONE);
const dateSchema = z.iso.date();
const dailyInput = z.object({ day: dateSchema.optional(), zone: zoneSchema });
function resolveDay(input: z.infer<typeof dailyInput>) {
  const today = localDay(Date.now(), input.zone);
  const day = input.day ?? today;
  if (day < shiftDay(today, -7) || day > shiftDay(today, 3))
    throw new ORPCError("BAD_REQUEST", { message: "Date hors de la fenêtre disponible (J−7 à J+3)." });
  return day;
}

export const STALE_MS = 10 * 60_000;

type Row = typeof s.matches.$inferSelect;
export type MatchView = Omit<Row, "odds" | "analysis"> & { odds: OddsSnapshot | null; analysis: Analysis | null };

const view = (r: Row): MatchView => ({ ...r, odds: r.odds ? JSON.parse(r.odds) : null, analysis: r.analysis ? JSON.parse(r.analysis) : null });

const confidenceOrder = (a: Analysis, b: Analysis) => confRank[b.confidence] - confRank[a.confidence];
const strongest = (p: Analysis["final"]) => Math.max(p.home, p.draw, p.away);
const betReady = (m: MatchView) => !!m.analysis?.eligible && !!m.odds?.marketVerified;

async function status() {
  const l = await lastSync();
  const age = l ? Date.now() - l.startedAt : null;
  const stale = age === null || age > STALE_MS;
  if (stale && !isSyncRunning()) void runSync("auto (données > 10 min)").catch(() => {});
  return {
    lastSyncAt: l?.startedAt ?? null,
    lastSyncOk: l?.ok ?? null,
    stale,
    running: isSyncRunning(),
    engineVersion: ENGINE_VERSION,
  };
}

function selectionsFor(m: MatchView): Selection[] {
  const a = m.analysis, o = m.odds;
  if (!a?.eligible || !o || !a.market || m.state !== "pre" || m.kickoff <= Date.now() || Date.now() - o.fetchedAt > STALE_MS) return [];
  const label = `${m.homeName} – ${m.awayName}`;
  const mk = (category: CouponCategory, market: string, marketLabel: string, odds: number | null, prob: number, marketProb: number | null): Selection | null => {
    if (!odds || marketProb === null) return null;
    return { matchId: m.id, league: m.league, leagueName: m.leagueName, label, category, provider: o.provider, market, marketLabel, odds, prob, marketProb, edge: prob - marketProb, ev: prob * odds - 1, confidence: a.confidence, kickoff: m.kickoff };
  };
  const ou = o.line === 2.5 ? devig([o.over, o.under]) : null;
  const handicap = o.handicap;
  const spread = handicap ? devig([handicap.home, handicap.away]) : null;
  const cover = handicap && spread ? publishedScoreMatrix(a).reduce((sum, row, h) => sum + row.reduce((acc, p, g) => acc + (h - g + handicap.line > 0 ? p : 0), 0), 0) : null;
  const lineLabel = (v: number) => `${v > 0 ? "+" : ""}${String(v).replace(".", ",")}`;
  return [
    mk("result", "1", `Victoire ${m.homeName}`, o.home, a.final.home, a.market.home),
    mk("result", "N", "Match nul", o.draw, a.final.draw, a.market.draw),
    mk("result", "2", `Victoire ${m.awayName}`, o.away, a.final.away, a.market.away),
    ou ? mk("total", "+2,5", "Plus de 2,5 buts", o.over, a.over25, ou[0]) : null,
    ou ? mk("total", "-2,5", "Moins de 2,5 buts", o.under, 1 - a.over25, ou[1]) : null,
    handicap && spread && cover !== null ? mk("handicap", "HD", `${m.homeName} ${lineLabel(handicap.line)}`, handicap.home, cover, spread[0]) : null,
    handicap && spread && cover !== null ? mk("handicap", "HE", `${m.awayName} ${lineLabel(-handicap.line)}`, handicap.away, Math.max(0, 1 - cover), spread[1]) : null,
  ].filter((x): x is Selection => x !== null);
}

async function matchMetadata(ids: string[]) {
  const stored = new Map<string, MatchView>();
  const frozen = new Set<string>();
  for (let i = 0; i < ids.length; i += 150) {
    const batch = ids.slice(i, i + 150);
    const [rows, predictions] = await Promise.all([
      db.select().from(s.matches).where(inArray(s.matches.id, batch)),
      db.select({ matchId: s.predictions.matchId }).from(s.predictions).where(inArray(s.predictions.matchId, batch)),
    ]);
    rows.forEach((r) => stored.set(r.id, view(r)));
    predictions.forEach((p) => frozen.add(p.matchId));
  }
  return { stored, frozen };
}

function mergeMatch(m: Awaited<ReturnType<typeof readDay>>["matches"][number], prev?: MatchView): MatchView {
  const a = prev?.analysis ?? null;
  const analysis = prev?.homeId === m.homeId && prev.awayId === m.awayId ? publishedAnalysis(a, m.kickoff) : null;
  const odds = m.odds ?? (m.state !== "pre" ? prev?.odds ?? null : null);
  return { ...m, odds, analysis, updatedAt: m.sourceAt };
}

function sameMarket(a: OddsSnapshot | null, b: OddsSnapshot | null) {
  return !!a && !!b && (["provider", "home", "draw", "away", "line", "over", "under"] as const).every((k) => a[k] === b[k]) && (!a.handicap && !b.handicap || !!a.handicap && !!b.handicap && a.handicap.line === b.handicap.line && a.handicap.home === b.handicap.home && a.handicap.away === b.handicap.away);
}

async function dayWithAnalysis(day: string, zone: string) {
  const source = await readDay(day, zone);
  const metadata = await matchMetadata(source.matches.map((m) => m.id)).catch(() => null);
  const matches = source.matches.map((m) => {
    const prev = metadata?.stored.get(m.id);
    const merged = mergeMatch(m, prev);
    const certified = !m.stale && m.state === "pre" && m.kickoff > Date.now() && betReady(merged) && sameMarket(m.odds, prev?.odds ?? null);
    return { ...merged, source: m.source, stale: m.stale, frozen: metadata?.frozen.has(m.id) ?? false, certified };
  });
  return { ...source, matches, metadataUnavailable: !metadata };
}

export const data = {
  status: base.handler(() => status()),

  daily: base.input(dailyInput.extend({ completed: z.boolean().default(false) })).handler(async ({ input }) => {
    const { matches, ...source } = await dayWithAnalysis(resolveDay(input), input.zone);
    const scoped = matches.filter((m) => input.completed ? m.state === "post" : m.state === "pre" && m.kickoff > Date.now());
    const published = scoped.flatMap((m) => m.analysis ? [{ ...m, analysis: m.analysis }] : []);
    published.sort((a, b) => confidenceOrder(a.analysis, b.analysis) || strongest(b.analysis.final) - strongest(a.analysis.final) || a.kickoff - b.kickoff);
    const radar = input.completed ? [] : published.filter((m) => m.certified).flatMap((m) => selectionsFor(m).filter(isEligible).map((s) => ({ ...s, league: m.league }))).sort((a, b) => b.ev - a.ev).slice(0, 5);
    return { ...source, leagues: DAILY_LEAGUES, matches: published, radar, counts: {
      total: matches.length, omitted: scoped.length - published.length,
      live: matches.filter((m) => m.state === "in" && m.analysis).length,
      completed: matches.filter((m) => m.state === "post" && m.analysis).length,
    } };
  }),

  match: base.input(z.object({ id: z.string().regex(/^(?:ol-)?\d{1,20}$/), league: z.string().optional(), day: dateSchema.optional(), zone: zoneSchema })).handler(async ({ input }) => {
    const [r] = await db.select().from(s.matches).where(eq(s.matches.id, input.id));
    const previous = r ? view(r) : undefined;
    const league = previous?.league ?? input.league;
    const today = localDay(Date.now(), input.zone);
    const day = input.day ?? (previous ? localDay(previous.kickoff, input.zone) : undefined);
    const source = day && league && DAILY_LEAGUES.some((l) => l.slug === league) && day >= shiftDay(today, -7) && day <= shiftDay(today, 3)
      ? (await readDay(day, input.zone, league, input.id.startsWith("ol-"))).matches.find((m) => m.id === input.id) : undefined;
    if (!previous && !source) throw new ORPCError("NOT_FOUND", { message: "Match introuvable ou source indisponible" });
    const m = source ? mergeMatch(source, previous) : previous!;
    const certified = !!source && !source.stale && betReady(m) && sameMarket(m.odds, previous?.odds ?? null) && m.state === "pre" && m.kickoff > Date.now();
    const shown = publishedAnalysis(m.analysis, m.kickoff);
    if (!shown || m.state === "other") throw new ORPCError("NOT_FOUND", { message: "Aucun pronostic complet pour ce match" });
    const live = liveForecast({ ...m, stale: !source || source.stale || source.source !== "ESPN", sourceAt: source?.sourceAt ?? null }, shown);
    const prices = [m.odds?.home ?? null, m.odds?.draw ?? null, m.odds?.away ?? null];
    const market = m.state === "pre" && m.kickoff > Date.now() && source && !source.stale && m.odds?.marketVerified && Date.now() - m.odds.fetchedAt <= STALE_MS
      ? devig(prices) : null;
    const matrix = market ? [m.homeName, "Match nul", m.awayName].map((label, i) => {
      const p = certified ? [shown.final.home, shown.final.draw, shown.final.away][i] : null;
      const odds = prices[i]!;
      return { label, odds, fair: 1 / market[i], market: market[i], model: p, ev: p === null ? null : p * odds - 1, kelly: p === null ? null : kellyStake(p, odds) };
    }) : [];
    const form = async (team: string) => {
      const rows = await db.select().from(s.history)
        .where(and(eq(s.history.league, m.league), or(eq(s.history.homeId, team), eq(s.history.awayId, team)), sql`${s.history.date} < ${m.kickoff}`))
        .orderBy(desc(s.history.date)).limit(6);
      return rows.map((h) => {
        const home = h.homeId === team;
        const gf = home ? h.homeGoals : h.awayGoals, ga = home ? h.awayGoals : h.homeGoals;
        return { date: h.date, venue: home ? "D" : "E", gf, ga, res: gf > ga ? "V" : gf === ga ? "N" : "D" };
      });
    };
    const h2h = await db.select().from(s.history)
      .where(and(sql`${s.history.date} < ${m.kickoff}`, or(and(eq(s.history.homeId, m.homeId), eq(s.history.awayId, m.awayId)), and(eq(s.history.homeId, m.awayId), eq(s.history.awayId, m.homeId)))))
      .orderBy(desc(s.history.date)).limit(5);
    const [pred] = await db.select().from(s.predictions).where(eq(s.predictions.matchId, m.id)).limit(1);
    const [res] = await db.select().from(s.results).where(eq(s.results.matchId, m.id));
    return {
      match: { ...m, analysis: shown },
      certified, live, matrix,
      stale: !source || source.stale,
      source: source?.source ?? "ESPN",
      homeForm: await form(m.homeId),
      awayForm: await form(m.awayId),
      h2h: h2h.map((h) => ({ date: h.date, homeIsHome: h.homeId === m.homeId, homeGoals: h.homeGoals, awayGoals: h.awayGoals })),
      selections: (certified ? selectionsFor(m) : []).map((x) => ({ ...x, eligible: isEligible(x), kelly: kellyStake(x.prob, x.odds) })),
      frozen: pred ? { ...pred, topScores: JSON.parse(pred.topScores) as { h: number; a: number; p: number }[], odds: JSON.parse(pred.odds) as OddsSnapshot } : null,
      result: res ?? null,
    };
  }),

  coupons: base.input(dailyInput).handler(async ({ input }) => {
    const source = await dayWithAnalysis(resolveDay(input), input.zone);
    const all = source.matches.filter((m) => m.certified).flatMap(selectionsFor);
    const eligible = all.filter(isEligible).sort((a, b) => confRank[b.confidence] - confRank[a.confidence] || b.prob - a.prob || b.ev - a.ev);
    return {
      day: source.day, zone: source.zone, unavailable: source.unavailable, metadataUnavailable: source.metadataUnavailable,
      eligible: eligible.map((x) => ({ ...x, kelly: kellyStake(x.prob, x.odds) })),
      combos: buildCombos(all, 6), scanned: all.length,
      categories: COUPON_CATEGORIES.map((c) => {
        const candidates = all.filter((s) => s.category === c.id);
        return { ...c, scanned: candidates.length, combos: buildCombos(candidates, 6) };
      }),
    };
  }),

  live: base.input(z.object({ zone: zoneSchema })).handler(async ({ input }) => {
    const now = Date.now();
    const today = localDay(now, input.zone);
    const days = await Promise.all([readDay(today, input.zone), readDay(shiftDay(today, -1), input.zone)]);
    const liveNow = days.flatMap((d) => d.matches).filter((m) => m.source === "ESPN" && m.state === "in" && m.kickoff <= now && now - m.kickoff < 6 * 3600_000);
    const metadata = await matchMetadata(liveNow.map((m) => m.id)).catch(() => null);
    const matches = liveNow.flatMap((m) => {
      const merged = mergeMatch(m, metadata?.stored.get(m.id));
      const a = merged.analysis;
      return a ? [{ ...merged, analysis: a, day: localDay(m.kickoff, input.zone), ...liveForecast(m, a), stale: m.stale }] : [];
    }).sort((a, b) => confidenceOrder(a.analysis, b.analysis) || strongest(b.probs ?? b.analysis.final) - strongest(a.probs ?? a.analysis.final));
    const sourceTimes = days.flatMap((d) => d.sourceAt === null ? [] : [d.sourceAt]);
    const unavailable = [...new Set(days.flatMap((d) => d.unavailable))];
    return { fetchedAt: sourceTimes.length ? Math.min(...sourceTimes) : null, matches, observed: liveNow.length, omitted: liveNow.length - matches.length,
      recalculated: matches.filter((m) => m.probs).length, unavailable, metadataUnavailable: !metadata, leagueCount: DAILY_LEAGUES.length };
  }),

  history: base.handler(async () => {
    const preds = await db.select().from(s.predictions);
    const ids = preds.map((p) => p.matchId);
    const res = ids.length ? await db.select().from(s.results).where(inArray(s.results.matchId, ids)) : [];
    // filet de sécurité : résultats manquants retrouvés dans l'historique ESPN
    const have = new Set(res.map((r) => r.matchId));
    const missing = ids.filter((i) => !have.has(i));
    const fromHist = missing.length ? await db.select().from(s.history).where(inArray(s.history.eventId, missing)) : [];
    const finals = [
      ...res.map((r) => ({ matchId: r.matchId, homeGoals: r.homeGoals, awayGoals: r.awayGoals, finalizedAt: r.finalizedAt })),
      ...fromHist.map((h) => ({ matchId: h.eventId, homeGoals: h.homeGoals, awayGoals: h.awayGoals, finalizedAt: h.date })),
    ];
    const fp: FrozenPrediction[] = preds.map((p) => ({ ...p, topScores: JSON.parse(p.topScores), odds: JSON.parse(p.odds) }));
    const pending = preds.filter((p) => !finals.some((f) => f.matchId === p.matchId)).length;
    return { ...buildHistory(fp, finals), pending, totalFrozen: preds.length };
  }),

  system: base.handler(async () => {
    const logs = await db.select().from(s.syncLogs).orderBy(desc(s.syncLogs.startedAt)).limit(25);
    const [{ n: hist }] = await db.select({ n: sql<number>`count(*)` }).from(s.history);
    const [{ n: m }] = await db.select({ n: sql<number>`count(*)` }).from(s.matches);
    const [{ n: p }] = await db.select({ n: sql<number>`count(*)` }).from(s.predictions);
    const [{ n: r }] = await db.select({ n: sql<number>`count(*)` }).from(s.results);
    return {
      status: await status(),
      counts: { history: Number(hist), matches: Number(m), predictions: Number(p), results: Number(r) },
      cronConfigured: !!(process.env as Record<string, string | undefined>).CRON_SECRET,
      logs: logs.map(({ startedAt, durationMs, ok, trigger, counts }) => ({ startedAt, durationMs, ok, trigger, counts: JSON.parse(counts) as Record<string, number> })),
      leagues: MODEL_LEAGUES,
      trackedLeagues: DAILY_LEAGUES,
    };
  }),

  syncNow: base.handler(async () => {
    throw new ORPCError("UNAUTHORIZED", { message: "Synchronisation manuelle réservée au serveur." });
  }),
};
