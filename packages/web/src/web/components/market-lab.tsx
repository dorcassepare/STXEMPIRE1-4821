import { useState } from "react";
import { Gem, ListFilter, TrendingDown, TrendingUp } from "lucide-react";
import { Link } from "wouter";
import type { Analysis, Markets, OddsMove, OddsSnapshot } from "../../api/engine/model";
import { detailLink } from "../lib/calendar";
import { useDaily } from "../queries/data";
import { dec, Panel, pct, signedPct } from "./kit";
import { Competition } from "./competition";
import { Kickoff } from "./kickoff";

const directions = ["Domicile", "Nul", "Extérieur"];
const tone = (m: OddsMove) => m.to < m.from ? "var(--price-down)" : m.to > m.from ? "var(--price-up)" : "var(--price-flat)";
export function PriceCharts({ odds, compact = false }: { odds: OddsSnapshot | null; compact?: boolean }) {
  const moves = (odds?.moves ?? []).filter((m) => directions.includes(m.label) && m.fromLine === m.toLine);
  if (!moves.length) return <p className="text-[11px] text-mute">Paires de cotes 1X2 non publiées.</p>;
  const relative = (m: OddsMove) => (m.to - m.from) / m.from;
  const range = Math.max(.15, ...moves.map((m) => Math.abs(relative(m))));
  const y = (m: OddsMove) => 32 - (relative(m) / range) * 23;
  return <div className={compact ? "price-preview" : "price-charts"}>
    {moves.map((m) => <div key={m.label} className="price-chart"><div className="price-chart-heading"><span>{m.label}</span><strong className="num" style={{ color: tone(m) }}>{dec(m.from)} → {dec(m.to)}</strong></div>
      {!compact && <svg viewBox="0 0 150 60" className="w-full" aria-hidden="true"><path d="M12 7V53H138M138 7V53" fill="none" stroke="currentColor" strokeOpacity=".2" /><path d={`M12 32L138 ${y(m)}`} stroke={tone(m)} strokeWidth="2.6" /><circle cx="12" cy="32" r="3" fill="currentColor" /><circle cx="138" cy={y(m)} r="4" fill={tone(m)} /></svg>}
      <div className="price-legend"><span>{compact ? "Variation" : "Ouverture"}</span><span>{compact ? pct(relative(m)) : "Dernier relevé"}</span></div>
    </div>)}
  </div>;
}

export function ForecastSummary({ a, p, home, away, odds, showPrices }: { a: Analysis; p: Markets; home: string; away: string; odds: OddsSnapshot | null; showPrices: boolean }) {
  const [best] = [{ name: home, p: p.home }, { name: "Match nul", p: p.draw }, { name: away, p: p.away }].sort((x, y) => y.p - x.p);
  const [first, ...other] = p.topScores.slice(0, 3);
  return <div className="forecast-paper">
    <div className="forecast-main"><div><small>Issue 1X2 la plus probable</small><strong>{best.name}</strong><span className="num">{pct(best.p)}</span></div><div><small>Score modal avant-match</small><strong className="num"><Gem size={17} /> {first.h} – {first.a}</strong><span className="num">{pct(first.p)}</span></div></div>
    <dl className="forecast-metrics"><div><dt>Couverture des 3 scores</dt><dd className="num">{pct(p.topScores.slice(0, 3).reduce((sum, s) => sum + s.p, 0))}</dd><dd>{other.map((s) => `${s.h}–${s.a} · ${pct(s.p)}`).join(" / ")}</dd></div><div><dt>Buts attendus (modèle)</dt><dd className="num">{dec(a.xgHome + a.xgAway)}</dd><dd className="num">{dec(a.xgHome)} / {dec(a.xgAway)}</dd></div></dl>
    <dl className="market-1x2">{[p.home, p.draw, p.away].map((v, i) => <div key={directions[i]}><dt>{directions[i]}</dt><dd className="num">{pct(v)}</dd>{showPrices && [odds?.home, odds?.draw, odds?.away][i] != null && <dd>Cote <span className="num">{dec([odds?.home, odds?.draw, odds?.away][i])}</span></dd>}</div>)}</dl>
  </div>;
}

export function FeaturedMove({ odds }: { odds: OddsSnapshot | null }) {
  const move = (odds?.moves ?? []).filter((m) => directions.includes(m.label) && m.fromLine === m.toLine).map((m) => ({ ...m, diff: 1 / m.to - 1 / m.from })).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0];
  if (!move || Math.abs(move.diff) < .03) return null;
  const Mark = move.diff > 0 ? TrendingDown : TrendingUp;
  return <p className="featured-move"><Mark size={17} className="shrink-0" /><span><strong>{move.label} · mouvement marqué</strong> — {dec(move.from)} → {dec(move.to)} · probabilité implicite brute {signedPct(move.diff)}.</span></p>;
}

export type MatrixRow = { label: string; odds: number; fair: number; market: number; model: number | null; ev: number | null; kelly: number | null };
export function MarketCalculator({ rows, provider }: { rows: MatrixRow[]; provider?: string }) {
  const [index, setIndex] = useState(0);
  const selected = rows[index];
  return <Panel title="Matrice 1X2 · Sans marge / EV / Kelly" tag={provider && rows.length ? <span className="text-[10px] text-mute">{provider} · ESPN</span> : undefined}>
    {!selected ? <p className="text-xs text-mute">Les trois prix vérifiables du même fournisseur sont nécessaires avant le coup d’envoi.</p> : <div className="forecast-paper">
      <fieldset className="calculator-issues"><legend className="sr-only">Issue 1X2</legend>{rows.map((r, i) => <button key={r.label} type="button" aria-pressed={index === i} onClick={() => setIndex(i)}><span>{r.label}</span><b className="num">{dec(r.odds)}</b></button>)}</fieldset>
      <dl className="calculator-values" aria-live="polite"><div><dt>Marché sans marge</dt><dd className="num">{pct(selected.market)}</dd></div><div><dt>Cote sans marge</dt><dd className="num">{dec(selected.fair)}</dd></div><div><dt>Espérance STX</dt><dd className="num">{selected.ev === null ? "—" : pct(selected.ev)}</dd></div><div><dt>Kelly ¼ (max. 2 %)</dt><dd className="num">{selected.kelly === null ? "—" : pct(selected.kelly, 2)}</dd></div></dl>
      <p className="text-[11px] leading-relaxed">La cote sans marge décrit le marché, pas un avantage indépendant. {selected.model === null ? "EV et Kelly masqués : la cote a changé depuis le calcul ou n’est pas certifiée." : `EV et Kelly utilisent la probabilité STX (${pct(selected.model)}). Ce sont des indicateurs, pas une recommandation de mise.`}</p>
    </div>}
  </Panel>;
}

export function Watchlist({ id, day, zone }: { id: string; day: string; zone: string }) {
  const [search, setSearch] = useState("");
  const q = useDaily(day, zone);
  const normalize = (s: string) => s.toLocaleLowerCase("fr-FR").normalize("NFD").replace(/\p{M}/gu, "");
  const rows = q.data?.matches.filter((m) => normalize(`${m.homeName} ${m.awayName} ${m.leagueName}`).includes(normalize(search.trim()))) ?? [];
  return <div className="watchlist panel p-3 sm:p-4">
    <label className="flex flex-wrap items-center justify-between gap-2"><span className="eyebrow flex items-center gap-1.5"><ListFilter size={14} /> Watchlist · {q.data?.matches.length ?? "—"} pronostics</span><input className="filter-field w-full sm:w-64" type="search" aria-label="Chercher dans la watchlist" placeholder="Équipe ou compétition…" value={search} onChange={(e) => setSearch(e.currentTarget.value)} /></label>
    {rows.length > 0 ? <nav className="watchlist-list" aria-label="Matchs de la watchlist">{rows.map((m) => <Link href={detailLink(m.id, m.league, day, zone)} key={m.id} aria-current={m.id === id ? "page" : undefined}><Competition slug={m.league} name={m.leagueName} compact /><strong>{m.homeName} – {m.awayName}</strong><Kickoff kickoff={m.kickoff} state={m.state} zone={zone} /></Link>)}</nav> : <p className="mt-2 text-xs text-mute">{q.isFetching ? "Chargement…" : q.error ? "Watchlist indisponible." : "Aucun match à venir pour cette recherche."}</p>}
  </div>;
}
