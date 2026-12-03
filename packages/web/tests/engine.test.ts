import { describe, expect, test } from "bun:test";
import { liveForecast, publishedAnalysis } from "../src/api/engine/publication";
import { parseOdds } from "../src/api/services/espn";
import { analyse, capProbs, fitLeague, scoreMatrix, marketsFromMatrix, americanToDecimal, devig, MODEL_WEIGHT, publishedScoreMatrix, RECENT_HALF_LIFE_DAYS, type HistRow } from "../src/api/engine/model";
import { buildCombos, isEligible, kellyStake, makeCombo, type Selection } from "../src/api/engine/coupon";
import { buildHistory } from "../src/api/engine/stats";

const rows: HistRow[] = [];
const ids = ["a", "b", "c", "d"];
let t = Date.UTC(2026, 7, 1);
for (let r = 0; r < 4; r++) for (const h of ids) for (const a of ids) if (h !== a) rows.push({ date: (t += 86400000), homeId: h, awayId: a, homeGoals: h === "a" ? 3 : 1, awayGoals: a === "d" ? 0 : 1 });
const odds = { provider: "t", home: 1.9, draw: 3.6, away: 4.2, line: 2.5, over: 1.95, under: 1.9, fetchedAt: 0 };

describe("probabilités", () => {
  test("matrice des scores : somme = 1", () => {
    const m = scoreMatrix(1.6, 1.1);
    expect(m.flat().reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    const k = marketsFromMatrix(m);
    expect(k.home + k.draw + k.away).toBeCloseTo(1, 9);
  });
  test("analyse : somme 1N2 = 1 et plafond 95 %", () => {
    const a = analyse(fitLeague(rows, t), "a", "d", odds, t);
    const s = a.final.home + a.final.draw + a.final.away;
    expect(s).toBeCloseTo(1, 9);
    expect(Math.max(a.final.home, a.final.draw, a.final.away)).toBeLessThanOrEqual(0.95);
  });
  test("plafond à 95 % avec renormalisation", () => {
    const p = capProbs([0.99, 0.008, 0.002]);
    expect(p[0]).toBeCloseTo(0.95, 9);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
  });
  test("moins de 5 matchs de référence → non éligible", () => {
    const a = analyse(fitLeague(rows.slice(0, 3), t), "a", "b", odds, t);
    expect(a.eligible).toBe(false);
  });
  test("sans cotes réelles → non éligible", () => {
    expect(analyse(fitLeague(rows, t), "a", "b", null, t).eligible).toBe(false);
  });
  test("conversion cotes américaines", () => {
    expect(americanToDecimal("+150")).toBe(2.5);
    expect(americanToDecimal("-200")).toBe(1.5);
  });
});

const sel = (id: string, odds: number, prob: number, mp = prob - 0.05): Selection => ({
  matchId: id, label: id, market: "1", marketLabel: "1", odds, prob, marketProb: mp, edge: prob - mp, ev: prob * odds - 1, confidence: "moyenne", kickoff: 0,
});

describe("coupon", () => {
  test("Kelly 1/4 ≤ 2 %", () => {
    for (const [p, o] of [[0.9, 3], [0.6, 2.2], [0.3, 10]]) expect(kellyStake(p, o)).toBeLessThanOrEqual(0.02);
    expect(kellyStake(0.3, 2)).toBe(0);
  });
  test("cotes < 1,30 exclues ; < 1,40 non éligibles", () => {
    expect(isEligible(sel("x", 1.25, 0.95, 0.7))).toBe(false);
    expect(isEligible(sel("x", 1.35, 0.9, 0.7))).toBe(false);
    expect(isEligible(sel("x", 1.8, 0.62))).toBe(true);
  });
  test("combiné : produit des probabilités, espérance, 2 à 4 sélections, un marché par match", () => {
    const c = makeCombo([sel("a", 2, 0.6), sel("b", 1.8, 0.62)]);
    expect(c.totalOdds).toBeCloseTo(3.6);
    expect(c.probAll).toBeCloseTo(0.372);
    expect(c.ev).toBeCloseTo(0.372 * 3.6 - 1);
    const combos = buildCombos([sel("a", 2, 0.6), { ...sel("a", 2.1, 0.58), market: "2" }, sel("b", 1.8, 0.62), sel("c", 1.9, 0.6), sel("d", 2.2, 0.52), sel("e", 1.7, 0.66)]);
    for (const k of combos) {
      expect(k.selections.length).toBeGreaterThanOrEqual(2);
      expect(k.selections.length).toBeLessThanOrEqual(4);
      expect(new Set(k.selections.map((s) => s.matchId)).size).toBe(k.selections.length);
    }
    for (let i = 1; i < combos.length; i++) expect(combos[i - 1].probAll).toBeGreaterThanOrEqual(combos[i].probAll);
  });
});

describe("historique (bout en bout de la logique)", () => {
  const base = { league: "eng.1", homeName: "A", awayName: "B", topScores: [{ h: 1, a: 0, p: 0.12 }], odds, confidence: "moyenne" };
  test("benchmark : mêmes matchs pour STX et le marché vérifié", () => {
    const p = { ...base, matchId: "m", kickoff: 1000, createdAt: 500, pHome: .5, pDraw: .3, pAway: .2, odds: { ...odds, home: 2, draw: 2, away: 2, marketVerified: true } };
    const result = { matchId: "m", homeGoals: 1, awayGoals: 0, finalizedAt: 2000 };
    const h = buildHistory([p], [result]);
    expect(h.benchmark.n).toBe(1);
    expect(h.benchmark.modelBrier).toBeCloseTo(.38);
    expect(h.benchmark.marketBrier).toBeCloseTo(2 / 3);
    expect(h.benchmark.modelLogloss).toBeCloseTo(Math.log(2));
    expect(h.benchmark.marketLogloss).toBeCloseTo(Math.log(3));
    expect(buildHistory([{ ...p, odds: { ...p.odds, marketVerified: false } }], [result]).benchmark.n).toBe(0);
  });
  test("un match terminé avec pronostic figé apparaît avec le bon résultat", () => {
    const h = buildHistory(
      [
        { ...base, matchId: "m1", kickoff: 1000, createdAt: 500, pHome: 0.5, pDraw: 0.3, pAway: 0.2 },
        { ...base, matchId: "m2", kickoff: 1000, createdAt: 500, pHome: 0.5, pDraw: 0.3, pAway: 0.2 }, // sans résultat
        { ...base, matchId: "m3", kickoff: 1000, createdAt: 1500, pHome: 0.5, pDraw: 0.3, pAway: 0.2 }, // figé après coup d'envoi
      ],
      [{ matchId: "m1", homeGoals: 1, awayGoals: 0, finalizedAt: 2000 }, { matchId: "m3", homeGoals: 0, awayGoals: 2, finalizedAt: 2000 }],
    );
    expect(h.rows.length).toBe(1);
    expect(h.rows[0].predicted).toBe("1");
    expect(h.rows[0].outcomeWon).toBe(true);
    expect(h.rows[0].exactWon).toBe(true);
    expect(h.stats.hitRate).toBeNull(); // < 50 résultats
    expect(h.stats.progress).toBe("1/50");
  });
});

describe("publication des pronostics", () => {
  const a = analyse(fitLeague(rows, t), "a", "b", null, t);
  test("un vrai modèle sans cotes est affichable mais pas jouable", () => {
    expect(publishedAnalysis(a, t + 1000)).toBe(a);
    expect(a.eligible).toBe(false);
  });
  test("prévision absente, incomplète ou tardive non publiée", () => {
    expect(publishedAnalysis(null, t + 1)).toBeNull();
    expect(publishedAnalysis({ ...a, nHome: 4 }, t + 1)).toBeNull();
    expect(publishedAnalysis({ ...a, topScores: [] }, t + 1)).toBeNull();
    expect(publishedAnalysis({ ...a, final: { ...a.final, away: NaN } }, t + 1)).toBeNull();
    expect(publishedAnalysis(a, t)).toBeNull();
  });
  test("recalcul direct uniquement sur minute et score exploitables", () => {
    const m = { state: "in", stale: false, sourceAt: Date.now(), clock: "68′", statusDetail: "2nd Half", homeScore: 1, awayScore: 0 };
    const inPlay = liveForecast(m, a);
    expect(inPlay.minute).toBe(68);
    expect(inPlay.probs?.home).toBeGreaterThan(inPlay.probs?.away ?? 1);
    expect(liveForecast({ ...m, homeScore: null }, a).probs).toBeNull();
    expect(liveForecast({ ...m, clock: "20:00" }, a).probs).toBeNull();
    expect(liveForecast({ ...m, stale: true }, a).reason).toBe("stale");
    expect(liveForecast(m, a, m.sourceAt + 90_001).probs).toBeNull();
    expect(liveForecast({ ...m, clock: "45' + 2" }, a).minute).toBe(45);
    expect(liveForecast({ ...m, clock: "90+3′" }, a).reason).toBe("stoppage");
    expect(liveForecast({ ...m, clock: "90′" }, a).probs).toBeNull();
    expect(liveForecast({ ...m, homeScore: -1 }, a).reason).toBe("score");
    expect(liveForecast({ ...m, statusDetail: "Extra Time" }, a).probs).toBeNull();
    expect(liveForecast({ ...m, clock: "0′", statusDetail: "Halftime" }, a).minute).toBe(45);
  });
});

test("ESPN : relevés réels et distinction entre prix et changement de ligne", () => {
  const odds = parseOdds({ odds: [{ provider: { name: "ESPN test" }, moneyline: {
    home: { open: { odds: "-150" }, close: { odds: "-200" } }, draw: { close: { odds: "+310" } }, away: { close: { odds: "+450" } },
  }, overUnder: 3.5, total: { over: { open: { line: "o3.5", odds: "+110" }, close: { line: "o2.5", odds: "-110" } }, under: { close: { line: "u2.5", odds: "-110" } } },
  pointSpread: { home: { close: { line: "-1.5", odds: "+130" } }, away: { close: { line: "+1.5", odds: "-140" } } } }] }, 42);
  expect(odds?.marketVerified).toBe(true);
  expect(odds?.line).toBe(2.5);
  expect(odds?.moves).toEqual([{ label: "Domicile", from: 1.667, to: 1.5 }, { label: "Plus de buts", from: 2.1, to: 1.909, fromLine: "o3.5", toLine: "o2.5" }]);
  expect(odds?.handicap?.line).toBe(-1.5);
});

test("les combinés n’assemblent pas des cotes de deux fournisseurs", () => {
  expect(buildCombos([{ ...sel("a", 2, .65), provider: "A" }, { ...sel("b", 2, .65), provider: "B" }])).toEqual([]);
});

describe("consensus des scores exacts", () => {
  const changing = rows.map((r, i) => ({ ...r, date: r.date - (i < 24 ? 110 * 86_400_000 : 0), homeGoals: i < 24 ? r.homeGoals + 1 : r.homeGoals }));
  const long = fitLeague(changing, t), short = fitLeague(changing, t, RECENT_HALF_LIFE_DAYS);
  const plain = analyse(long, "a", "d", null, t, short);
  const verified = { ...odds, marketVerified: true };
  test("trois variantes réelles et vote sur le mode effectivement affiché", () => {
    const variants = plain.scoreHypotheses!;
    expect(variants).toHaveLength(3);
    expect(variants[0].home).not.toBeCloseTo(variants[1].home, 5);
    expect(variants[2].rho).toBe(0);
    const m = publishedScoreMatrix(plain);
    expect(m.flat().reduce((s, p) => s + p, 0)).toBeCloseTo(1, 9);
    expect(marketsFromMatrix(m).topScores.map(({ h, a }) => [h, a])).toEqual(plain.topScores.map(({ h, a }) => [h, a]));
    expect(plain.topScores[0].p).not.toBeCloseTo(analyse(long, "a", "d", null, t).topScores[0].p, 5);
    for (const a of [plain, analyse(long, "a", "d", verified, t, short)]) {
      const best = a.topScores[0];
      const votes = variants.map((v) => scoreMatrix(v.home, v.away, v.rho)).filter((m) => Math.max(...m.flat()) <= m[best.h][best.a] + 1e-12).length;
      expect(a.scoreConsensus).toEqual({ total: 3, agreed: votes });
    }
  });
  test("cotes non vérifiées ignorées; 1X2, total, BTTS et scores cohérents", () => {
    expect(analyse(long, "a", "d", { ...verified, marketVerified: false }, t, short)).toEqual(plain);
    const a = analyse(long, "a", "d", verified, t, short);
    const m = publishedScoreMatrix(a), markets = marketsFromMatrix(m);
    const prices = devig([odds.home, odds.draw, odds.away])!;
    for (const [i, k] of (["home", "draw", "away"] as const).entries()) {
      expect(markets[k]).toBeCloseTo(a.final[k], 9);
      expect(a.final[k]).toBeCloseTo(MODEL_WEIGHT * plain.model[k] + (1 - MODEL_WEIGHT) * prices[i], 9);
    }
    expect(markets.over25).toBeCloseTo(a.over25, 9);
    expect(a.over25).toBeCloseTo(MODEL_WEIGHT * plain.over25 + (1 - MODEL_WEIGHT) * devig([odds.over, odds.under])![0], 9);
    expect(markets.btts).toBeCloseTo(a.btts, 9);
    expect(a.topScores[0].p).not.toBeCloseTo(plain.topScores[0].p, 5);
    for (const { h, a: g, p } of a.topScores) {
      expect(m[h][g]).toBeCloseTo(p, 9);
      expect(a.matrix[h][g]).toBeCloseTo(p, 9);
    }
    expect(devig([Infinity, 2, 3])).toBeNull();
  });
  test("direct : n’ajoute que des buts futurs au score observé, pas de projection périmée", () => {
    const m = { state: "in", stale: false, sourceAt: t, clock: "70′", statusDetail: "2nd Half", homeScore: 2, awayScore: 1 };
    const p = liveForecast(m, plain, t + 1000).probs!;
    expect(p.scoreConsensus?.total).toBe(3);
    expect(p.home + p.draw + p.away).toBeCloseTo(1, 9);
    expect(p.over25).toBeCloseTo(1, 9);
    expect(p.topScores.every((s) => s.h >= 2 && s.a >= 1)).toBe(true);
    expect(liveForecast({ ...m, clock: "89′" }, plain, t + 1000).probs!.topScores[0].p).toBeGreaterThan(p.topScores[0].p);
    expect(liveForecast(m, plain, t - 1).probs).toBeNull();
    expect(liveForecast(m, plain, t + 90_001).probs).toBeNull();
    expect(liveForecast({ ...m, clock: "90+1′" }, plain, t).probs).toBeNull();
    expect(liveForecast(m, { ...plain, scoreHypotheses: undefined }, t).probs?.scoreConsensus).toBeUndefined();
  });
});
