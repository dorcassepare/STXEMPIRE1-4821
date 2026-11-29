import { devig, type OddsSnapshot } from "./model";

export const MIN_RESULTS_FOR_RATE = 50;

export type FrozenPrediction = {
  matchId: string;
  league: string;
  kickoff: number;
  homeName: string;
  awayName: string;
  pHome: number;
  pDraw: number;
  pAway: number;
  topScores: { h: number; a: number; p: number }[];
  odds: OddsSnapshot;
  confidence: string;
  createdAt: number;
};
export type FinalResult = { matchId: string; homeGoals: number; awayGoals: number; finalizedAt: number };

export type HistoryRow = {
  matchId: string;
  league: string;
  kickoff: number;
  homeName: string;
  awayName: string;
  predicted: "1" | "N" | "2";
  predictedProb: number;
  predictedOdds: number | null;
  actual: "1" | "N" | "2";
  score: string;
  outcomeWon: boolean;
  exactPredicted: string;
  exactProb: number;
  exactWon: boolean;
  confidence: string;
  frozenAt: number;
};

const outcome = (h: number, a: number): "1" | "N" | "2" => (h > a ? "1" : h === a ? "N" : "2");

export function buildHistory(preds: FrozenPrediction[], res: FinalResult[]) {
  const rmap = new Map(res.map((r) => [r.matchId, r]));
  const rows: HistoryRow[] = [];
  let brier = 0, logloss = 0, staked = 0, returned = 0, oddsBets = 0;
  let paired = 0, pairedModelBrier = 0, pairedMarketBrier = 0, pairedModelLog = 0, pairedMarketLog = 0;
  const exactBuckets = new Map<string, { n: number; hits: number; sumP: number }>();

  for (const p of preds) {
    const r = rmap.get(p.matchId);
    if (!r) continue; // aucun pronostic sans résultat final dans l'historique
    if (p.createdAt >= p.kickoff) continue; // pronostic non figé avant coup d'envoi : exclu
    const probs = { "1": p.pHome, N: p.pDraw, "2": p.pAway } as const;
    const predicted = (Object.keys(probs) as ("1" | "N" | "2")[]).reduce((a, b) => (probs[b] > probs[a] ? b : a));
    const actual = outcome(r.homeGoals, r.awayGoals);
    const o = { "1": p.odds.home, N: p.odds.draw, "2": p.odds.away }[predicted];
    const top = p.topScores[0];
    const exactPredicted = `${top.h}-${top.a}`;
    const exactWon = top.h === r.homeGoals && top.a === r.awayGoals;

    for (const k of ["1", "N", "2"] as const) brier += (probs[k] - (k === actual ? 1 : 0)) ** 2;
    logloss += -Math.log(Math.max(1e-12, probs[actual]));
    const market = p.odds.marketVerified && devig([p.odds.home, p.odds.draw, p.odds.away]);
    if (market) {
      paired++;
      (["1", "N", "2"] as const).forEach((k, i) => {
        const target = k === actual ? 1 : 0;
        pairedModelBrier += (probs[k] - target) ** 2;
        pairedMarketBrier += (market[i] - target) ** 2;
        if (target) {
          pairedModelLog -= Math.log(Math.max(1e-12, probs[k]));
          pairedMarketLog -= Math.log(Math.max(1e-12, market[i]));
        }
      });
    }
    if (o) {
      oddsBets++; staked += 1;
      if (predicted === actual) returned += o;
    }
    const b = exactBuckets.get(exactPredicted) ?? { n: 0, hits: 0, sumP: 0 };
    b.n++; b.sumP += top.p; if (exactWon) b.hits++;
    exactBuckets.set(exactPredicted, b);

    rows.push({
      matchId: p.matchId, league: p.league, kickoff: p.kickoff, homeName: p.homeName, awayName: p.awayName,
      predicted, predictedProb: probs[predicted], predictedOdds: o ?? null, actual,
      score: `${r.homeGoals}-${r.awayGoals}`, outcomeWon: predicted === actual,
      exactPredicted, exactProb: top.p, exactWon, confidence: p.confidence, frozenAt: p.createdAt,
    });
  }
  rows.sort((a, b) => b.kickoff - a.kickoff);
  const n = rows.length;
  const wins = rows.filter((r) => r.outcomeWon).length;
  const exactWins = rows.filter((r) => r.exactWon).length;
  const enough = n >= MIN_RESULTS_FOR_RATE;
  const calibration = [...exactBuckets.entries()]
    .map(([score, b]) => {
      const freq = b.hits / b.n, avgP = b.sumP / b.n;
      // écart signalé si > 2 écarts-types binomiaux et au moins 10 occurrences
      const sd = Math.sqrt((avgP * (1 - avgP)) / b.n);
      return { score, n: b.n, hits: b.hits, frequency: freq, avgProb: avgP, flagged: b.n >= 10 && Math.abs(freq - avgP) > 2 * sd };
    })
    .sort((a, b) => b.n - a.n);

  return {
    rows,
    stats: {
      n,
      progress: `${Math.min(n, MIN_RESULTS_FOR_RATE)}/${MIN_RESULTS_FOR_RATE}`,
      enough,
      hitRate: enough ? wins / n : null,
      exactRate: enough ? exactWins / n : null,
      brier: n ? brier / n : null,
      logloss: n ? logloss / n : null,
      roi: oddsBets ? (returned - staked) / staked : null,
      flatBets: oddsBets,
    },
    calibration,
    benchmark: { n: paired, modelBrier: paired ? pairedModelBrier / paired : null, marketBrier: paired ? pairedMarketBrier / paired : null, modelLogloss: paired ? pairedModelLog / paired : null, marketLogloss: paired ? pairedMarketLog / paired : null },
  };
}
