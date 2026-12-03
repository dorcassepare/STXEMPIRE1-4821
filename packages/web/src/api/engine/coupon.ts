import type { CouponCategory } from "../../shared/coupon-categories";
import type { Confidence } from "./model";

export const MIN_ODDS_HARD = 1.3;
export const MIN_ODDS = 1.4;
export const MIN_EV = 0.05;
export const MIN_EDGE = 0.03;
export const KELLY_FRACTION = 0.25;
export const KELLY_CAP = 0.02;

export type Selection = {
  matchId: string;
  league?: string;
  leagueName?: string;
  label: string; // "Arsenal – Chelsea"
  category?: CouponCategory;
  provider?: string;
  market: string; // "1", "N", "2", "+2,5", "-2,5"
  marketLabel: string;
  odds: number;
  prob: number;
  marketProb: number;
  edge: number;
  ev: number;
  confidence: Confidence;
  kickoff: number;
};

export type Combo = {
  selections: Selection[];
  confidence: Confidence;
  totalOdds: number;
  probAll: number;
  ev: number;
  kelly: number;
};

export const confRank: Record<Confidence, number> = { faible: 0, moyenne: 1, élevée: 2 };

export function isEligible(s: Pick<Selection, "odds" | "ev" | "edge" | "confidence">): boolean {
  if (!(s.odds >= MIN_ODDS_HARD)) return false;
  return s.odds >= MIN_ODDS && s.ev >= MIN_EV && s.edge >= MIN_EDGE && confRank[s.confidence] >= 1;
}

/** Mise Kelly fractionnée 1/4, plafonnée à 2 % du capital. */
export function kellyStake(prob: number, odds: number): number {
  if (odds <= 1) return 0;
  const f = (prob * odds - 1) / (odds - 1);
  if (!(f > 0)) return 0;
  return Math.min(KELLY_CAP, f * KELLY_FRACTION);
}

export function makeCombo(sel: Selection[]): Combo {
  const totalOdds = sel.reduce((s, x) => s * x.odds, 1);
  const probAll = sel.reduce((s, x) => s * x.prob, 1);
  const confidence = sel.reduce<Confidence>((min, s) => confRank[s.confidence] < confRank[min] ? s.confidence : min, "élevée");
  return { selections: sel, confidence, totalOdds, probAll, ev: probAll * totalOdds - 1, kelly: kellyStake(probAll, totalOdds) };
}

/**
 * Combinés de 2 à 4 sélections, un seul marché par match, triés par confiance minimale, probabilité puis espérance.
 * Hypothèse explicite : indépendance entre matchs.
 */
export function buildCombos(selections: Selection[], limit = 12): Combo[] {
  const elig = selections.filter(isEligible);
  const groups = new Map<string, Selection[]>();
  for (const s of elig) {
    const provider = s.provider ?? "";
    const rows = groups.get(provider) ?? [];
    rows.push(s);
    groups.set(provider, rows);
  }
  return [...groups.values()].flatMap((group) => providerCombos(group))
    .filter((c) => c.ev > 0).sort((a, b) => confRank[b.confidence] - confRank[a.confidence] || b.probAll - a.probAll || b.ev - a.ev).slice(0, limit);
}

function providerCombos(elig: Selection[]) {
  // meilleure sélection par match (un seul marché par match)
  const best = new Map<string, Selection>();
  for (const s of elig) {
    const b = best.get(s.matchId);
    if (!b || s.prob > b.prob || s.prob === b.prob && s.ev > b.ev) best.set(s.matchId, s);
  }
  const pool = [...best.values()].sort((a, b) => confRank[b.confidence] - confRank[a.confidence] || b.prob - a.prob || b.ev - a.ev).slice(0, 14);
  const out: Combo[] = [];
  const rec = (start: number, cur: Selection[]) => {
    if (cur.length >= 2) out.push(makeCombo(cur));
    if (cur.length === 4) return;
    for (let i = start; i < pool.length; i++) rec(i + 1, [...cur, pool[i]]);
  };
  rec(0, []);
  return out;
}
