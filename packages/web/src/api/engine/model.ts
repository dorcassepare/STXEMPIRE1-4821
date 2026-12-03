/**
 * STX EMPIRE — moteur statistique.
 * Poisson bivarié avec correction Dixon-Coles, forces attaque/défense estimées
 * par itérations multiplicatives pondérées dans le temps, avec rétrécissement
 * vers la moyenne de la ligue. Aucune donnée aléatoire.
 */
export const ENGINE_VERSION = "stx-consensus-2.0";

export const RHO = -0.06; // corrélation Dixon-Coles (scores faibles), fixée
const HALF_LIFE_DAYS = 180;
export const RECENT_HALF_LIFE_DAYS = 75;
const PRIOR_GAMES = 4; // pseudo-matchs de rétrécissement
export const MODEL_WEIGHT = 0.65; // pondération modèle vs marché (consensus)
export const PROB_CAP = 0.95;
export const MIN_REF_GAMES = 5;

export type HistRow = {
  date: number;
  homeId: string;
  awayId: string;
  homeGoals: number;
  awayGoals: number;
};

export type OddsMove = { label: string; from: number; to: number; fromLine?: string; toLine?: string };

export type OddsSnapshot = {
  provider: string;
  home: number | null;
  draw: number | null;
  away: number | null;
  line: number | null;
  over: number | null;
  under: number | null;
  fetchedAt: number;
  moves?: OddsMove[];
  handicap?: { line: number; home: number; away: number };
  marketVerified?: boolean;
};

export type TeamStrength = { att: number; def: number; n: number };
export type LeagueModel = {
  homeAvg: number;
  awayAvg: number;
  teams: Map<string, TeamStrength>;
  sample: number;
};

export function fitLeague(rows: HistRow[], now = Date.now(), halfLifeDays = HALF_LIFE_DAYS): LeagueModel {
  const weights = rows.map((r) => Math.pow(0.5, Math.max(0, now - r.date) / 86400000 / halfLifeDays));
  let sw = 0, sh = 0, sa = 0;
  const n = new Map<string, number>();
  for (const [i, r] of rows.entries()) {
    const k = weights[i];
    sw += k; sh += k * r.homeGoals; sa += k * r.awayGoals;
    n.set(r.homeId, (n.get(r.homeId) ?? 0) + 1);
    n.set(r.awayId, (n.get(r.awayId) ?? 0) + 1);
  }
  const homeAvg = sw > 0 ? sh / sw : 1.45;
  const awayAvg = sw > 0 ? sa / sw : 1.15;
  const teams = new Map<string, TeamStrength>();
  for (const id of n.keys()) teams.set(id, { att: 1, def: 1, n: n.get(id)! });

  for (let it = 0; it < 25; it++) {
    const acc = new Map<string, { gf: number; ef: number; ga: number; ea: number }>();
    const get = (id: string) => {
      let a = acc.get(id);
      if (!a) acc.set(id, (a = { gf: 0, ef: 0, ga: 0, ea: 0 }));
      return a;
    };
    for (const [i, r] of rows.entries()) {
      const k = weights[i];
      const h = teams.get(r.homeId)!, a = teams.get(r.awayId)!;
      const ah = get(r.homeId), aa = get(r.awayId);
      ah.gf += k * r.homeGoals; ah.ef += k * homeAvg * a.def;
      ah.ga += k * r.awayGoals; ah.ea += k * awayAvg * a.att;
      aa.gf += k * r.awayGoals; aa.ef += k * awayAvg * h.def;
      aa.ga += k * r.homeGoals; aa.ea += k * homeAvg * h.att;
    }
    for (const [id, t] of teams) {
      const a = acc.get(id)!;
      const avgE = (a.ef + a.ea) / 2 / Math.max(1, t.n) || 1.3;
      const prior = PRIOR_GAMES * avgE;
      t.att = (a.gf + prior) / (a.ef + prior);
      t.def = (a.ga + prior) / (a.ea + prior);
    }
    // normalisation : moyenne géométrique = 1
    const ids = [...teams.keys()];
    const ga = Math.exp(ids.reduce((s, id) => s + Math.log(teams.get(id)!.att), 0) / ids.length);
    const gd = Math.exp(ids.reduce((s, id) => s + Math.log(teams.get(id)!.def), 0) / ids.length);
    for (const t of teams.values()) { t.att /= ga; t.def /= gd; }
  }
  return { homeAvg, awayAvg, teams, sample: rows.length };
}

function poisson(k: number, l: number) {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return (Math.exp(-l) * Math.pow(l, k)) / f;
}

function tau(h: number, a: number, lh: number, la: number, rho: number) {
  if (h === 0 && a === 0) return 1 - lh * la * rho;
  if (h === 0 && a === 1) return 1 + lh * rho;
  if (h === 1 && a === 0) return 1 + la * rho;
  if (h === 1 && a === 1) return 1 - rho;
  return 1;
}

export const MAX_GOALS = 10;

/** Matrice des scores normalisée (somme = 1). */
export function scoreMatrix(lh: number, la: number, rho = RHO): number[][] {
  const m: number[][] = [];
  let s = 0;
  for (let h = 0; h <= MAX_GOALS; h++) {
    m[h] = [];
    for (let a = 0; a <= MAX_GOALS; a++) {
      const p = Math.max(0, poisson(h, lh) * poisson(a, la) * tau(h, a, lh, la, rho));
      m[h][a] = p; s += p;
    }
  }
  for (let h = 0; h <= MAX_GOALS; h++) for (let a = 0; a <= MAX_GOALS; a++) m[h][a] /= s;
  return m;
}

export type ScoreHypothesis = { home: number; away: number; rho: number; weight: number };
export type ScoreConsensus = { agreed: number; total: number };

export type Markets = {
  home: number; draw: number; away: number;
  over25: number; btts: number;
  topScores: { h: number; a: number; p: number }[];
  scoreConsensus?: ScoreConsensus;
};

export function marketsFromMatrix(m: number[][], offsetH = 0, offsetA = 0): Markets {
  let home = 0, draw = 0, away = 0, over25 = 0, btts = 0;
  const scores: { h: number; a: number; p: number }[] = [];
  for (let h = 0; h < m.length; h++)
    for (let a = 0; a < m[h].length; a++) {
      const p = m[h][a];
      const fh = h + offsetH, fa = a + offsetA;
      if (fh > fa) home += p; else if (fh === fa) draw += p; else away += p;
      if (fh + fa > 2.5) over25 += p;
      if (fh > 0 && fa > 0) btts += p;
      scores.push({ h: fh, a: fa, p });
    }
  scores.sort((x, y) => y.p - x.p);
  return { home, draw, away, over25, btts, topScores: scores.slice(0, 3) };
}

const outcome = (h: number, a: number) => h > a ? 0 : h === a ? 1 : 2;

function mixture(hypotheses: ScoreHypothesis[], remaining = 1) {
  const variants = hypotheses.map((v) => ({
    weight: v.weight,
    matrix: scoreMatrix(Math.max(0.001, v.home * remaining), Math.max(0.001, v.away * remaining), remaining > 0.05 ? v.rho : 0),
  }));
  return {
    variants,
    matrix: variants[0].matrix.map((row, h) => row.map((_, a) => variants.reduce((sum, v) => sum + v.weight * v.matrix[h][a], 0))),
  };
}

function agreement(variants: ReturnType<typeof mixture>["variants"], best: Markets["topScores"][number], h = 0, a = 0): ScoreConsensus {
  // Les variantes utilisent le même historique. L'accord n'est pas une probabilité.
  const agreed = variants.filter((v) => {
    const target = v.matrix[best.h - h][best.a - a];
    return v.matrix.every((row) => row.every((p) => p <= target + 1e-12));
  }).length;
  return { agreed, total: variants.length };
}

// Repondération d'une seule matrice : masses 1X2 fixées, et si disponible,
// même facteur de cote interne « plus de 2,5 » dans chaque issue. La
// bissection est monotone et ne change pas l'ordre interne des sous-groupes.
function conditionMatrix(matrix: number[][], target: number[], total: number | null) {
  const under = [0, 0, 0], over = [0, 0, 0];
  matrix.forEach((row, h) => row.forEach((p, a) => { (h + a >= 3 ? over : under)[outcome(h, a)] += p; }));
  const fraction = (i: number, tilt: number) => tilt * over[i] / (under[i] + tilt * over[i]);
  let tilt = 1;
  if (total !== null) {
    let lower = -32, upper = 32;
    for (let j = 0; j < 44; j++) {
      const mid = (lower + upper) / 2;
      const mass = target.reduce((s, p, i) => s + p * fraction(i, Math.exp(mid)), 0);
      if (mass < total) lower = mid; else upper = mid;
    }
    tilt = Math.exp((lower + upper) / 2);
  }
  return matrix.map((row, h) => row.map((p, a) => {
    const i = outcome(h, a);
    return p * target[i] * (h + a >= 3 ? tilt : 1) / (under[i] + tilt * over[i]);
  }));
}

/** Plafonne chaque probabilité à `cap` et renormalise (somme = 1). */
export function capProbs(ps: number[], cap = PROB_CAP): number[] {
  let p = normalize(ps);
  for (let i = 0; i < 10; i++) {
    const over = p.findIndex((x) => x > cap);
    if (over < 0) break;
    const excess = p[over] - cap;
    const rest = p.reduce((s, x, j) => (j === over ? s : s + x), 0);
    p = p.map((x, j) => (j === over ? cap : rest > 0 ? x + (excess * x) / rest : x + excess / (p.length - 1)));
  }
  return p;
}

export function normalize(ps: number[]): number[] {
  const s = ps.reduce((a, b) => a + b, 0);
  return s > 0 ? ps.map((x) => x / s) : ps.map(() => 1 / ps.length);
}

/** Probabilités implicites du marché après retrait de la marge (normalisation proportionnelle). */
export function devig(odds: (number | null)[]): number[] | null {
  if (odds.some((o) => o === null || !Number.isFinite(o) || o <= 1)) return null;
  return normalize(odds.map((o) => 1 / (o as number)));
}

export function americanToDecimal(s: string | number | null | undefined): number | null {
  if (s === null || s === undefined || s === "" || s === "OFF" || s === "EVEN") return s === "EVEN" ? 2 : null;
  const v = typeof s === "number" ? s : parseFloat(String(s));
  if (!isFinite(v) || v === 0) return null;
  return Math.round((v > 0 ? 1 + v / 100 : 1 + 100 / Math.abs(v)) * 1000) / 1000;
}

export type Confidence = "élevée" | "moyenne" | "faible";

export type Analysis = {
  engineVersion: string;
  computedAt: number;
  xgHome: number;
  xgAway: number;
  model: { home: number; draw: number; away: number };
  market: { home: number; draw: number; away: number } | null;
  marketOver: number | null;
  final: { home: number; draw: number; away: number };
  over25: number;
  btts: number;
  topScores: { h: number; a: number; p: number }[];
  scoreConsensus?: ScoreConsensus;
  scoreHypotheses?: ScoreHypothesis[];
  matrix: number[][]; // 0..5 x 0..5 pour l'affichage
  nHome: number;
  nAway: number;
  leagueSample: number;
  confidence: Confidence;
  confidenceScore: number;
  eligible: boolean;
  rejectReasons: string[];
};

export function analyse(
  lm: LeagueModel,
  homeId: string,
  awayId: string,
  odds: OddsSnapshot | null,
  now = Date.now(),
  recent?: LeagueModel,
): Analysis {
  const nHome = lm.teams.get(homeId)?.n ?? 0, nAway = lm.teams.get(awayId)?.n ?? 0;
  const rates = (m: LeagueModel) => {
    const h = m.teams.get(homeId), a = m.teams.get(awayId);
    return {
      home: m.homeAvg * (h?.att ?? 1) * (a?.def ?? 1),
      away: m.awayAvg * (a?.att ?? 1) * (h?.def ?? 1),
    };
  };
  const long = rates(lm);
  const short = recent ? rates(recent) : long;
  const scoreHypotheses: ScoreHypothesis[] = recent ? [
    { ...long, rho: RHO, weight: 0.50 },
    { ...short, rho: RHO, weight: 0.30 },
    { ...long, rho: 0, weight: 0.20 },
  ] : [{ ...long, rho: RHO, weight: 1 }];
  const xgHome = scoreHypotheses.reduce((s, v) => s + v.weight * v.home, 0);
  const xgAway = scoreHypotheses.reduce((s, v) => s + v.weight * v.away, 0);
  const { matrix: base, variants } = mixture(scoreHypotheses);
  const mk = marketsFromMatrix(base);
  const market = odds?.marketVerified === true ? devig([odds.home, odds.draw, odds.away]) : null;
  const mod = normalize([mk.home, mk.draw, mk.away]);
  const blended = market ? mod.map((x, i) => MODEL_WEIGHT * x + (1 - MODEL_WEIGHT) * market[i]) : mod;
  const fin = capProbs(blended);
  // ESPN ne fournit ces prix que si les deux lignes de clôture coïncident.
  const marketOver = market && odds?.line === 2.5 ? devig([odds.over, odds.under])?.[0] ?? null : null;
  const targetOver = marketOver !== null ? MODEL_WEIGHT * mk.over25 + (1 - MODEL_WEIGHT) * marketOver : null;
  const needsTotalCap = targetOver === null && mk.over25 > PROB_CAP;
  let m = conditionMatrix(base, fin, targetOver !== null ? Math.min(PROB_CAP, targetOver) : needsTotalCap ? PROB_CAP : null);
  let adjusted = marketsFromMatrix(m);
  if (adjusted.over25 > PROB_CAP + 1e-9) {
    m = conditionMatrix(base, fin, PROB_CAP);
    adjusted = marketsFromMatrix(m);
  }
  const scoreConsensus = recent ? agreement(variants, adjusted.topScores[0]) : undefined;

  // Confiance : taille d'échantillon, accord modèle/marché, netteté de la distribution
  const sampleScore = Math.min(1, Math.min(nHome, nAway) / 20);
  const agree = market ? 1 - Math.min(1, mod.reduce((s, x, i) => s + Math.abs(x - market[i]), 0) / 0.5) : 0.3;
  const sharp = Math.max(...fin);
  const confidenceScore = Math.round((0.45 * sampleScore + 0.35 * agree + 0.2 * Math.min(1, (sharp - 0.33) / 0.4)) * 100) / 100;
  const confidence: Confidence = confidenceScore >= 0.7 ? "élevée" : confidenceScore >= 0.45 ? "moyenne" : "faible";

  const rejectReasons: string[] = [];
  if (!market) rejectReasons.push("Cotes réelles non disponibles");
  const sum = fin.reduce((a, b) => a + b, 0);
  if (Math.abs(sum - 1) > 1e-6) rejectReasons.push("Somme des probabilités ≠ 1");
  if (fin.some((p) => p > PROB_CAP + 1e-9)) rejectReasons.push("Probabilité > 95 %");
  if (nHome < MIN_REF_GAMES || nAway < MIN_REF_GAMES) rejectReasons.push(`Moins de ${MIN_REF_GAMES} matchs de référence`);

  const mini = m.slice(0, 6).map((r) => r.slice(0, 6));
  return {
    engineVersion: ENGINE_VERSION,
    computedAt: now,
    xgHome, xgAway,
    model: { home: mod[0], draw: mod[1], away: mod[2] },
    market: market ? { home: market[0], draw: market[1], away: market[2] } : null,
    marketOver,
    final: { home: fin[0], draw: fin[1], away: fin[2] },
    over25: adjusted.over25,
    btts: adjusted.btts,
    topScores: adjusted.topScores,
    ...(scoreConsensus && { scoreConsensus, scoreHypotheses }),
    matrix: mini,
    nHome, nAway,
    leagueSample: lm.sample,
    confidence, confidenceScore,
    eligible: rejectReasons.length === 0,
    rejectReasons,
  };
}

/** Reconstruction à partir du calcul publié; les archives gardent leur méthode. */
export function publishedScoreMatrix(a: Analysis) {
  if (!a.scoreHypotheses?.length) return scoreMatrix(a.xgHome, a.xgAway);
  const { matrix } = mixture(a.scoreHypotheses);
  return conditionMatrix(matrix, [a.final.home, a.final.draw, a.final.away], a.over25);
}

/** Recalcul en direct : buts restants ~ Poisson(λ × temps restant), score réel ajouté. */
export function liveMarkets(xgHome: number, xgAway: number, minute: number, scoreH: number, scoreA: number, hypotheses?: ScoreHypothesis[]): Markets {
  const rem = Math.max(0, (90 - Math.min(90, minute)) / 90);
  if (hypotheses?.length) {
    const { variants, matrix } = mixture(hypotheses, rem);
    const p = marketsFromMatrix(matrix, scoreH, scoreA);
    return { ...p, scoreConsensus: agreement(variants, p.topScores[0], scoreH, scoreA) };
  }
  const m = scoreMatrix(Math.max(0.001, xgHome * rem), Math.max(0.001, xgAway * rem), rem > 0.05 ? RHO : 0);
  return marketsFromMatrix(m, scoreH, scoreA);
}
