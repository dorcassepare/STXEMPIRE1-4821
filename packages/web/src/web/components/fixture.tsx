import { ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import type { Analysis, Markets, OddsSnapshot } from "../../api/engine/model";
import { detailLink, matchHour } from "../lib/calendar";
import { FeaturedMove, PriceCharts } from "./market-lab";
import { Conf, Crest, dec, pct } from "./kit";

type Score = Markets["topScores"][number];
type Fixture = { id: string; league: string; leagueName: string; state: string; kickoff: number; homeName: string; awayName: string; homeLogo: string | null; awayLogo: string | null; homeScore: number | null; awayScore: number | null; analysis: Analysis; odds: OddsSnapshot | null; stale: boolean };
export function phase(state: string, kickoff: number) {
  return state === "post" ? "Terminé" : state === "in" ? "En direct" : state === "pre" && kickoff > Date.now() ? "À venir" : "Statut à confirmer";
}

export function marketGroups(p: Markets) {
  const complementary = (n: number) => Math.max(0, Math.min(1, n));
  return [
    { label: "1X2", picks: [{ label: "1", p: p.home }, { label: "N", p: p.draw }, { label: "2", p: p.away }] },
    { label: "Total 2,5", picks: [{ label: "Plus", p: p.over25 }, { label: "Moins", p: complementary(1 - p.over25) }] },
    { label: "BTTS", picks: [{ label: "Oui", p: p.btts }, { label: "Non", p: complementary(1 - p.btts) }] },
    { label: "Double chance", picks: [{ label: "1N", p: complementary(p.home + p.draw) }, { label: "12", p: complementary(p.home + p.away) }, { label: "N2", p: complementary(p.draw + p.away) }] },
  ];
}
export function projected(a: Analysis): Markets {
  return { ...a.final, over25: a.over25, btts: a.btts, topScores: a.topScores };
}
export function MarketGrid({ p }: { p: Markets }) {
  return <div className="market-grid">{marketGroups(p).map((g) => <div key={g.label} className="market-row"><span>{g.label}</span><div>{g.picks.map((x) => <span key={x.label}>{x.label} <b className="num">{pct(x.p, 1)}</b></span>)}</div></div>)}</div>;
}
export function OddsMoves({ odds }: { odds: OddsSnapshot | null }) {
  const rows = (odds?.moves ?? []).filter((m) => !["Domicile", "Nul", "Extérieur"].includes(m.label));
  if (!rows.length) return null;
  return <div className="space-y-2 pt-3">{rows.map((m) => {
    const lineChanged = m.fromLine !== m.toLine;
    const direction = lineChanged ? "Ligne modifiée" : m.to > m.from ? "Hausse" : m.to < m.from ? "Baisse" : "Stable";
    const sign = lineChanged ? "⇄" : m.to > m.from ? "↑" : m.to < m.from ? "↓" : "→";
    return <div key={m.label} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-white/8 py-2 text-xs"><span>{m.label}</span><span className="num text-mute">{m.fromLine ? `${m.fromLine} · ` : ""}{dec(m.from, 3)} → {m.toLine ? `${m.toLine} · ` : ""}{dec(m.to, 3)}</span><b className={lineChanged || m.from === m.to ? "text-gold-soft" : m.to < m.from ? "text-loss" : "text-win"}>{sign} {direction}</b></div>;
  })}</div>;
}
export function ExactScore({ score, live }: { score: Score; live?: boolean }) {
  return <><div className="text-[10px] font-medium text-gold-soft">{live ? "Score final estimé" : "Score exact estimé"}</div><div className="num score-shine text-3xl font-semibold sm:text-4xl">{score.h}–{score.a}</div><div className="num text-[11px] text-gold-soft">{pct(score.p)}</div></>;
}
export function FixtureCard({ m, day, zone, probs, clock }: { m: Fixture; day: string; zone: string; probs?: Markets | null; clock?: string | null }) {
  const p = probs ?? projected(m.analysis);
  const best1X2 = [...marketGroups(p)[0].picks].sort((a, b) => b.p - a.p)[0];
  const realScore = m.homeScore !== null && m.awayScore !== null ? `${m.homeScore} – ${m.awayScore}` : null;
  return <Link href={detailLink(m.id, m.league, day, zone)} className="fixture panel block min-w-0 p-4 hover:border-cyan/50" data-fixture-state={m.state}>
    <div className="flex flex-wrap items-start justify-between gap-2 text-xs"><span className="font-medium text-bone">{m.leagueName}</span><span className={m.state === "in" ? "text-cyan" : "text-mute"}>{phase(m.state, m.kickoff)} · {matchHour(m.kickoff, zone)}</span></div>
    <div className="fixture-stage mt-3 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-2 py-4 text-center">
      <div className="grid min-w-0 justify-items-center gap-2"><Crest src={m.homeLogo} name={m.homeName} /><span className="break-words text-xs font-semibold">{m.homeName}</span></div>
      <div><ExactScore score={p.topScores[0]} live={!!probs} /></div>
      <div className="grid min-w-0 justify-items-center gap-2"><Crest src={m.awayLogo} name={m.awayName} /><span className="break-words text-xs font-semibold">{m.awayName}</span></div>
    </div>
    {m.state !== "pre" && <p className="mt-2 text-center text-xs text-cyan">{m.state === "post" ? "Score final réel" : "Score réel"} : {realScore ?? "indisponible"}{m.state === "in" && clock ? ` · ${clock}` : ""}</p>}
    <div className="my-3 flex flex-wrap items-center justify-between gap-2"><Conf level={m.analysis.confidence} /><span className="text-[10px] text-mute">{probs ? "Recalcul live · confiance avant-match" : m.state === "in" ? "Estimation avant-match · live en attente" : m.analysis.market ? "Modèle + marché selon le type de pari" : "Modèle seul"}</span></div>
    <p className="mb-2 text-[11px] text-gold-soft">Issue 1X2 la plus probable : {best1X2.label === "1" ? m.homeName : best1X2.label === "2" ? m.awayName : "Match nul"} <b className="num">{pct(best1X2.p)}</b></p>
    <MarketGrid p={p} />
    {m.state === "pre" && <div className="mt-3 space-y-2 border-t border-white/8 pt-2"><FeaturedMove odds={m.odds} /><PriceCharts odds={m.odds} compact /></div>}
    <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-mute"><span>{m.stale ? "Dernier relevé · non actualisé" : "Estimations STX · sans garantie"}</span><span className="flex shrink-0 items-center gap-1 text-gold-soft">Fiche <ArrowUpRight size={13} /></span></div>
  </Link>;
}
