import { freshLiveSource } from "../../shared/live-policy";
import { liveMarkets, MIN_REF_GAMES, PROB_CAP, type Analysis } from "./model";

const probability = (p: number) => Number.isFinite(p) && p >= 0 && p <= 1;
export function publishedAnalysis(a: Analysis | null, kickoff: number) {
  if (!a || !(a.computedAt > 0 && a.computedAt < kickoff) || !(a.nHome >= MIN_REF_GAMES && a.nAway >= MIN_REF_GAMES)) return null;
  const { home, draw, away } = a.final;
  if (![home, draw, away, a.over25, a.btts].every(probability) || Math.max(home, draw, away) > PROB_CAP + 1e-9 || Math.abs(home + draw + away - 1) > 1e-6) return null;
  if (![a.xgHome, a.xgAway].every((x) => Number.isFinite(x) && x > 0) || !["élevée", "moyenne", "faible"].includes(a.confidence)) return null;
  if (!a.topScores.length || !a.topScores.every(({ h, a, p }) => [h, a].every((g) => Number.isInteger(g) && g >= 0) && probability(p) && p > 0)) return null;
  return a;
}

export function liveForecast(m: { state: string; stale: boolean; sourceAt: number | null; clock: string | null; statusDetail: string; homeScore: number | null; awayScore: number | null }, a: Analysis, now = Date.now()) {
  const { homeScore: h, awayScore: aw } = m;
  const detail = m.statusDetail.trim();
  const clock = m.clock?.trim() ?? "";
  const match = /^(\d{1,3})(?:\s*['’′]?\s*\+\s*(\d{1,2}))?\s*['’′]$/.exec(clock)
    ?? /^(45|90)\s*['’′]?\s*\+\s*(\d{1,2})$/.exec(clock);
  const half = /^(?:half[ -]?time|ht|mi-temps)$/i.test(detail);
  const minute = half ? 45 : match ? Number(match[1]) : null;
  const regulation = minute !== null && minute > 0 && minute <= 90 && !/extra.time|penalt|shootout|aet|prolongation|delay|suspend|interrupt/i.test(detail);
  const reason = m.state !== "in" ? "not-live" : m.stale || !freshLiveSource(m.sourceAt, now) ? "stale" : !regulation ? "clock" : !Number.isInteger(h) || !Number.isInteger(aw) || h! < 0 || aw! < 0 ? "score" : null;
  // No calibrated time remaining at 90′ or during second-half added time.
  const late = regulation && minute >= 90;
  return { minute: m.state === "in" && regulation ? minute : null, clock: m.state === "in" && regulation ? (half ? "Mi-temps" : clock) : null,
    reason: reason ?? (late ? "stoppage" : null), sourceAt: m.sourceAt,
    probs: !reason && !late ? liveMarkets(a.xgHome, a.xgAway, minute!, h!, aw!, a.scoreHypotheses) : null };
}
