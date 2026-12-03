import { Link, useSearchParams } from "wouter";
import { ArrowLeft, Gem, Lock } from "lucide-react";
import { freshLiveSource } from "../../shared/live-policy";
import { useLiveClock } from "../lib/use-live-clock";
import { FeaturedMove, ForecastSummary, MarketCalculator, PriceCharts, Watchlist } from "../components/market-lab";
import { useMatch } from "../queries/data";
import { Bar1N2, Conf, dec, dt, Empty, ErrorBox, Loading, Outcome, Panel, pct, signedPct, Source, Stat } from "../components/kit";
import { cn } from "../lib/utils";
import { longDay, localDay, preferenceZone, ZONES } from "../lib/calendar";
import { ExactScore, marketGroups, MarketGrid, OddsMoves, projected } from "../components/fixture";
import { Competition } from "../components/competition";
import { Kickoff } from "../components/kickoff";
import { FixtureStage } from "../components/fixture-stage";

type Form = { date: number; venue: string; gf: number; ga: number; res: string }[];

function FormRow({ name, form }: { name: string; form: Form }) {
  return (
    <div>
      <div className="mb-2 text-xs text-mute">{name}</div>
      {form.length === 0 ? <div className="text-xs text-mute">Non disponible</div> : (
        <div className="flex flex-wrap gap-1.5">
          {form.map((f, i) => (
            <div key={i} title={`${new Date(f.date).toLocaleDateString("fr-FR")} · ${f.venue === "D" ? "Domicile" : "Extérieur"}`}
              className={cn("num rounded-md border px-2 py-1 text-[11px]", f.res === "V" ? "border-win/30 text-win" : f.res === "N" ? "border-white/15 text-bone" : "border-loss/30 text-loss")}>
              {f.res} {f.gf}-{f.ga}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function MatchDetail({ id }: { id: string }) {
  const [params] = useSearchParams();
  const zoneParam = params.get("zone");
  const zone = zoneParam && ZONES.includes(zoneParam) ? zoneParam : preferenceZone();
  const dayParam = params.get("day");
  const day = dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam) && Number.isFinite(Date.parse(dayParam)) && new Date(dayParam).toISOString().slice(0, 10) === dayParam ? dayParam : undefined;
  const q = useMatch(id, zone, day, params.get("league") ?? undefined);
  const now = useLiveClock(q.data?.match.state === "in");
  if (q.isLoading) return <Loading rows={5} />;
  if (q.error && (!q.data || ("code" in q.error && q.error.code === "NOT_FOUND"))) return "code" in q.error && q.error.code === "NOT_FOUND" ? <Empty title="Aucun pronostic complet disponible"><Link href="/matchs" className="text-gold-soft">Retour aux pronostics</Link></Empty> : <ErrorBox error={q.error} />;
  if (!q.data) return <Empty title="Match introuvable" />;
  const { match: m, certified, live, homeForm, awayForm, h2h, selections, frozen, result, stale, source, matrix } = q.data;
  const a = m.analysis, o = m.odds;
  const liveSourceFresh = !stale && freshLiveSource(live.sourceAt, Math.max(now, Date.now()));
  const liveProbs = liveSourceFresh ? live.probs : null;
  const p = liveProbs ?? projected(a);
  const ranked = marketGroups(p).slice(1).flatMap((g) => g.picks.map((x) => ({ ...x, market: g.label }))).sort((x, y) => y.p - x.p).slice(0, 4);
  const modelName = a.scoreConsensus ? "Consensus statistique" : "Modèle Dixon-Coles";
  const maxCell = a ? Math.max(...a.matrix.flat()) : 1;

  return (
    <div className="space-y-5">
      <Link href={m.state === "in" ? "/direct" : m.state === "post" ? `/historique${day ? `?jour=${day}` : ""}` : day ? `/matchs?jour=${day}` : "/matchs"} className="inline-flex items-center gap-1.5 text-xs text-mute hover:text-bone"><ArrowLeft className="h-3.5 w-3.5" />{m.state === "in" ? "En direct" : m.state === "post" ? "Historique" : "Matchs"}</Link>

      {m.state === "pre" && m.kickoff > Date.now() && <Watchlist id={id} day={localDay(m.kickoff, zone)} zone={zone} />}
      <section className="match-feature panel rise p-4 sm:p-6">
        <div className="fixture-heading">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1"><Competition slug={m.league} name={m.leagueName} /><span className="text-[11px] text-mute">{longDay(localDay(m.kickoff, zone))} · {zone}</span></div>
          <Kickoff kickoff={m.kickoff} state={m.state} zone={zone} />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><h1 className="text-xl font-semibold sm:text-3xl">{m.homeName} <span className="text-gold">contre</span> {m.awayName}</h1>{a && <Conf level={a.confidence} />}</div>
        <FixtureStage m={m} detail><ExactScore p={p} live={!!liveProbs} historic={m.state !== "pre"} /></FixtureStage>
        <div className="mt-4 space-y-3"><FeaturedMove odds={o} /><ForecastSummary a={a} p={projected(a)} home={m.homeName} away={m.awayName} odds={o} showPrices={m.state === "pre" && !stale && !!o?.marketVerified} /></div>
      </section>

      {(stale || (m.state === "in" && !liveSourceFresh)) && <p className="rounded-lg border border-gold/30 p-3 text-xs text-gold-soft">Dernier relevé conservé · score et statut non actualisés.</p>}
      {m.state === "post" && <Panel title="Résultat officiel"><p className="num text-2xl text-cyan">{m.homeScore !== null && m.awayScore !== null ? `${m.homeScore} – ${m.awayScore}` : result ? `${result.homeGoals} – ${result.awayGoals}` : "Score final indisponible"}</p></Panel>}
      {m.state === "in" && <Panel title="Suivi en direct" tag={<Source kind="real">ESPN</Source>}>
        <p className="num text-2xl text-cyan">{m.homeScore !== null && m.awayScore !== null ? `${m.homeScore} – ${m.awayScore}` : "Score indisponible"}{liveSourceFresh && live.clock ? ` · ${live.clock}` : ""}</p>
        <p className="mt-2 text-xs text-mute">{liveProbs ? "Projection à partir du score ESPN et de la minute publiée, sans anticiper les événements ni extrapoler le chronomètre. La confiance affichée est celle d’avant-match." : live.reason === "stoppage" ? "Recalcul suspendu : temps additionnel de fin de match non modélisé." : "Recalcul indisponible : score, minute réglementaire ou fraîcheur du relevé insuffisants. Les probabilités ci-dessous restent celles d’avant-match."}</p>
        {live.sourceAt && <p className="mt-2 text-[11px] text-mute">Relevé ESPN : {dt(live.sourceAt)}</p>}
      </Panel>}
      {m.state === "pre" && !certified && <p className="rounded-lg border border-gold/25 p-3 text-xs text-gold-soft">Aucune sélection proposée : cotes vérifiées absentes, périmées ou non concordantes avec le calcul.</p>}
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={liveProbs ? "Pronostics recalculés" : "Marchés avant-match"}><MarketGrid p={p} /><p className="mt-3 text-[11px] text-mute">1 : domicile · N : nul · 2 : extérieur · BTTS : les deux équipes marquent.</p></Panel>
        <Panel title="Prévisions les plus probables" tag={<Conf level={a.confidence} />}>
          <ol className="space-y-2 text-xs">{ranked.map((x) => <li key={`${x.market}-${x.label}`}><div className="mb-1 flex justify-between gap-2"><span>{x.market} · {x.label}</span><span className="num text-gold-soft">{pct(x.p)}</span></div><div className="prob-track" aria-hidden><span style={{ width: `${x.p * 100}%` }} /></div></li>)}</ol>
          <p className="mt-3 text-[11px] text-mute">Classement par probabilité, pas par rentabilité. Ces événements peuvent se recouper.</p>
        </Panel>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Mouvements de cotes" tag={o ? <Source kind="real">ESPN</Source> : undefined}><PriceCharts odds={o} /><OddsMoves odds={o} /><p className="mt-3 text-[11px] text-mute">{o?.provider ?? "Fournisseur non disponible"} · ouverture → dernier relevé ESPN{m.state !== "pre" ? " disponible, pas une cote live" : ""}. Deux points réels, pas une série temporelle. Une ligne modifiée ne représente plus le même pari.</p></Panel>
        <Panel title="Flux d’argent / Smart Money" tag={<Source kind="na">Non disponible</Source>}><p className="text-xs text-mute">Aucun volume de mises ni répartition vérifiable. Un mouvement de cote ne permet pas de conclure qu’un flux d’argent a été observé.</p></Panel>
      </div>

      {m.state === "pre" && <MarketCalculator key={id} rows={matrix} provider={o?.provider} />}

      {a && (
        <div className="grid gap-5 lg:grid-cols-3">
          <Panel title="Analyse & justification · avant-match" className="lg:col-span-2" tag={<Source kind="calc">Calculé</Source>}>
            <div className="space-y-5">
              {[
                { k: a.market ? `${modelName} (65 %)` : `${modelName} sans cotes`, p: a.model },
                { k: `Marché sans marge — ${o?.provider ?? "Non disponible"} (35 %)`, p: a.market },
                { k: "Probabilité combinée", p: a.market ? a.final : null },
              ].filter((r) => a.market || r.p).map((r) => (
                <div key={r.k}>
                  <div className="mb-2 text-xs text-mute">{r.k}</div>
                  {r.p ? <Bar1N2 p={r.p} labels={["Dom.", "Nul", "Ext."]} /> : <div className="text-xs text-mute">Non disponible</div>}
                </div>
              ))}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/5 pt-5 sm:grid-cols-4">
              <Stat label={`xG ${m.homeName}`} value={dec(a.xgHome)} />
              <Stat label={`xG ${m.awayName}`} value={dec(a.xgAway)} />
              <Stat label="Plus de 2,5 buts" value={pct(a.over25)} hint={a.marketOver !== null ? `Marché ${pct(a.marketOver)}` : "Marché non disponible"} />
              <Stat label="Les deux marquent" value={pct(a.btts)} hint="Cotes non disponibles" />
            </div>
            <p className="mt-4 text-[11px] text-mute">Échantillon : {a.nHome} matchs ({m.homeName}), {a.nAway} matchs ({m.awayName}), {a.leagueSample} matchs de ligue · score de confiance {dec(a.confidenceScore)} · moteur {a.engineVersion}</p>
          </Panel>

          <Panel title={liveProbs ? "Scores finaux estimés · direct" : "Scores possibles · avant-match"} tag={<Source kind="calc">Calculé</Source>}>
            <div className="space-y-2">
              {p.topScores.slice(0, 3).map((s, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg border border-white/5 px-3 py-2">
                  <span><span className="text-[10px] text-mute">{i === 0 ? "Principal" : `Alternative ${i}`} · </span><span className="num text-base">{s.h} – {s.a}</span></span>
                  <span className="num text-sm text-gold-soft">{pct(s.p)}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-mute">Couverture du trio : <b className="num">{pct(p.topScores.reduce((sum, s) => sum + s.p, 0), 1)}</b>{p.topScores[1] && <> · Écart entre les deux premiers : <b className="num">{((p.topScores[0].p - p.topScores[1].p) * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} pt</b></>}.</p>
            {p.scoreConsensus && <p className="mt-2 text-[11px] text-mute">L’accord compte les variantes qui placent le score principal en tête, avant ajustement éventuel aux cotes. Elles partagent le même historique : ce n’est ni une probabilité ni une garantie.</p>}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center gap-1 text-[10px] text-mute"><Gem size={12} />Matrice avant-match (domicile ↓ / extérieur →)</div>
              <div className="grid grid-cols-[auto_repeat(6,1fr)] gap-0.5 font-mono text-[9px]">
                <div />
                {a.matrix[0]?.map((_, j) => <div key={j} className="text-center text-mute">{j}</div>)}
                {a.matrix.map((row, i) => [
                  <div key={`l${i}`} className="pr-1 text-mute">{i}</div>,
                  ...row.map((v, j) => (
                    <div key={`${i}-${j}`} title={`${i}-${j} : ${pct(v)}`} className="aspect-square rounded-sm" style={{ background: `rgba(212,175,55,${(v / maxCell) * 0.9 + 0.04})` }} />
                  )),
                ])}
              </div>
            </div>
          </Panel>
        </div>
      )}

      <Panel title="Sélections" tag={selections.length ? <Source kind="real">Cotes réelles</Source> : <Source kind="na">Non disponible</Source>}>
        {selections.length === 0 ? <div className="text-xs text-mute">Non disponible</div> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-[11px] text-mute">
                <tr><th className="py-2 font-normal">Marché</th><th className="font-normal">Cote</th><th className="font-normal">Proba STX</th><th className="font-normal">Marché</th><th className="font-normal">Avantage</th><th className="font-normal">Espérance</th><th className="font-normal">Kelly ¼</th><th className="font-normal">Statut</th></tr>
              </thead>
              <tbody className="num">
                {selections.map((s) => (
                  <tr key={s.market} className="border-t border-white/5">
                    <td className="py-2 font-sans">{s.marketLabel}</td>
                    <td>{dec(s.odds)}</td><td>{pct(s.prob)}</td><td className="text-mute">{pct(s.marketProb)}</td>
                    <td className={s.edge >= 0 ? "text-win" : "text-loss"}>{signedPct(s.edge)}</td>
                    <td className={s.ev >= 0 ? "text-win" : "text-loss"}>{pct(s.ev)}</td>
                    <td>{s.kelly > 0 ? pct(s.kelly, 2) : "—"}</td>
                    <td className="font-sans text-[11px]">{s.eligible ? <span className="text-gold-soft">Éligible</span> : <span className="text-mute">Non retenue</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Forme récente" tag={<Source kind="real">ESPN</Source>}>
          <div className="space-y-4"><FormRow name={m.homeName} form={homeForm} /><FormRow name={m.awayName} form={awayForm} /></div>
        </Panel>
        <Panel title="Confrontations directes" tag={<Source kind="real">ESPN</Source>}>
          {h2h.length === 0 ? <div className="text-xs text-mute">Non disponible</div> : (
            <div className="space-y-1.5">
              {h2h.map((h, i) => (
                <div key={i} className="flex justify-between border-b border-white/5 py-1.5 text-sm last:border-0">
                  <span className="text-mute">{new Date(h.date).toLocaleDateString("fr-FR")}</span>
                  <span>{h.homeIsHome ? `${m.homeName} ${h.homeGoals}-${h.awayGoals} ${m.awayName}` : `${m.awayName} ${h.homeGoals}-${h.awayGoals} ${m.homeName}`}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Pronostic figé" tag={frozen ? <span className="flex items-center gap-1 text-[11px] text-cyan"><Lock className="h-3 w-3" />Enregistré</span> : undefined}>
        {!frozen ? <div className="text-xs text-mute">Aucun pronostic figé pour ce match (enregistrement unique avant le coup d'envoi, uniquement pour les matchs affichables).</div> : (
          <div className="grid gap-4 sm:grid-cols-4">
            <Stat label="Figé le" value={<span className="text-base">{dt(frozen.createdAt)}</span>} hint={`Moteur ${frozen.engineVersion}`} />
            <Stat label="1 / N / 2" value={<span className="text-base">{pct(frozen.pHome, 0)} · {pct(frozen.pDraw, 0)} · {pct(frozen.pAway, 0)}</span>} />
            <Stat label={`Cotes ${frozen.odds.provider}`} value={<span className="text-base">{dec(frozen.odds.home)} · {dec(frozen.odds.draw)} · {dec(frozen.odds.away)}</span>} />
            <div>
              <div className="text-[11px] text-mute">Résultat</div>
              <div className="mt-2 flex items-center gap-2">
                {result ? (() => {
                  const ps = { "1": frozen.pHome, N: frozen.pDraw, "2": frozen.pAway } as Record<string, number>;
                  const pick = Object.keys(ps).reduce((x, y) => (ps[y] > ps[x] ? y : x));
                  const act = result.homeGoals > result.awayGoals ? "1" : result.homeGoals === result.awayGoals ? "N" : "2";
                  return <><span className="num">{result.homeGoals}-{result.awayGoals}</span><Outcome state={pick === act ? "won" : "lost"} /></>;
                })() : <Outcome state="pending" />}
              </div>
            </div>
          </div>
        )}
      </Panel>

      <p className="text-[11px] text-mute">
        Provenance : calendrier et résultats {source}{o ? ` · cotes ${o.provider} via ESPN (${dt(o.fetchedAt)})` : ""} · probabilités calculées par STX EMPIRE {a ? `le ${dt(a.computedAt)}` : ""}.
      </p>
    </div>
  );
}
