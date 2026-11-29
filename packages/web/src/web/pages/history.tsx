import { shiftDay } from "../../shared/calendar";
import { localDay, longDay, preferenceZone } from "../lib/calendar";
import { FixtureCard } from "../components/fixture";
import { Link, useSearchParams } from "wouter";
import { useDaily, useHistory } from "../queries/data";
import { PageTitle } from "../components/layout";
import { Empty, ErrorBox, Loading, Outcome, Panel, pct, dec, Stat } from "../components/kit";
import { cn } from "../lib/utils";

export default function History() {
  const [params, setParams] = useSearchParams();
  const zone = preferenceZone();
  const today = localDay(Date.now(), zone), min = shiftDay(today, -7);
  const selected = params.get("jour") ?? today;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(selected) && Number.isFinite(Date.parse(selected)) && shiftDay(selected, 0) === selected && selected >= min && selected <= today ? selected : today;
  const completed = useDaily(day, zone, true);
  const q = useHistory();
  return (
    <>
      <PageTitle eyebrow="STX Track Record" title="Historique / Matchs terminés">
        Comparez les résultats officiels aux estimations d’avant-match. Les statistiques de performance utilisent uniquement les pronostics figés avant le coup d’envoi.
      </PageTitle>
      <section className="mb-6 space-y-3" aria-label="Matchs terminés du jour">
        <div className="panel flex flex-wrap items-center justify-between gap-3 p-4"><div><div className="eyebrow">Résultats · {zone}</div><h2 className="mt-1 font-semibold capitalize">{longDay(day)}</h2></div><label className="text-xs text-mute">Date <input aria-label="Date des matchs terminés" type="date" className="filter-field ml-2" min={min} max={today} value={day} onChange={(e) => setParams({ jour: e.target.value }, { replace: true })} /></label></div>
        {completed.isLoading ? <Loading rows={2} /> : completed.error ? <ErrorBox error={completed.error} /> : completed.data && <>
          <p className="text-xs text-mute">{completed.data.matches.length} terminés avec prévision · {completed.data.counts.omitted} masqués faute de prévision.</p>
          {completed.data.unavailable.length > 0 && <p className="text-xs text-gold-soft">Couverture partielle : {completed.data.unavailable.join(", ")}.</p>}
          {completed.data.matches.length ? <div className="grid gap-3 xl:grid-cols-2">{completed.data.matches.map((m) => <FixtureCard key={m.id} m={m} day={day} zone={zone} />)}</div> : <Empty title="Aucun match terminé avec un pronostic complet" />}
        </>}
      </section>
      {q.isLoading ? <Loading rows={5} /> : q.error ? <ErrorBox error={q.error} /> : q.data && (() => {
        const { stats, rows, calibration, pending, totalFrozen, benchmark } = q.data;
        const progress = `En cours (${stats.progress})`;
        return (
          <div className="space-y-5">
            <Panel title="Performance · pronostics figés">
              <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-6">
                <Stat label="Réussite 1N2" value={stats.enough ? pct(stats.hitRate) : <span className="text-base">{progress}</span>} accent />
                <Stat label="Réussite score exact" value={stats.enough ? pct(stats.exactRate) : <span className="text-base">{progress}</span>} />
                <Stat label="Brier (1N2)" value={dec(stats.brier, 3)} hint="Plus bas = mieux" />
                <Stat label="Log-loss" value={dec(stats.logloss, 3)} hint="Plus bas = mieux" />
                <Stat label="ROI mise fixe" value={stats.roi === null ? "Non disponible" : pct(stats.roi)} hint={`${stats.flatBets} paris à 1 unité`} />
                <Stat label="En attente" value={pending} hint={`${totalFrozen} pronostics figés`} />
              </div>
              {!stats.enough && <p className="mt-4 text-[11px] text-mute">Le taux de réussite n'est affiché qu'à partir de 50 résultats pour éviter les chiffres trompeurs sur un petit échantillon.</p>}
            </Panel>

            <Panel title="STX face au marché sans marge · 1X2" tag={<span className="text-xs text-mute">{benchmark.n} matchs comparables</span>}>
              <p className="mb-3 text-xs text-mute">Comparaison sur les mêmes pronostics figés et les trois cotes vérifiées au moment de l’enregistrement. Plus bas = meilleur. {benchmark.n < 50 ? "Échantillon trop petit pour conclure." : "Ce bilan rétrospectif n’est pas une garantie."}</p>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat label="Brier STX" value={dec(benchmark.modelBrier, 3)} accent /><Stat label="Brier marché" value={dec(benchmark.marketBrier, 3)} /><Stat label="Log loss STX" value={dec(benchmark.modelLogloss, 3)} accent /><Stat label="Log loss marché" value={dec(benchmark.marketLogloss, 3)} /></div>
            </Panel>

            <Panel title={`Registre des pronostics figés (${rows.length})`}>
              {rows.length === 0 ? (
                <Empty title="Aucun pronostic figé n'est encore terminé">{pending} pronostic(s) en attente du coup de sifflet final.</Empty>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead className="text-left text-[11px] text-mute"><tr><th className="py-2 font-normal">Date</th><th className="font-normal">Match</th><th className="font-normal">Score</th><th className="font-normal">1N2</th><th className="font-normal">Proba · cote</th><th className="font-normal">Résultat</th><th className="font-normal">Score exact</th><th className="font-normal">Résultat</th></tr></thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.matchId} className="border-t border-white/5">
                          <td className="py-2 text-mute">{new Date(r.kickoff).toLocaleDateString("fr-FR", { timeZone: zone })}</td>
                          <td><Link href={`/match/${r.matchId}`} className="hover:text-gold-soft">{r.homeName} – {r.awayName}</Link></td>
                          <td className="num">{r.score}</td>
                          <td className="num">{r.predicted}</td>
                          <td className="num text-mute">{pct(r.predictedProb, 0)} · {dec(r.predictedOdds)}</td>
                          <td><Outcome state={r.outcomeWon ? "won" : "lost"} /></td>
                          <td className="num">{r.exactPredicted} <span className="text-mute">({pct(r.exactProb, 0)})</span><span className="block text-[10px] text-mute">Confiance {r.confidence}</span></td>
                          <td><Outcome state={r.exactWon ? "won" : "lost"} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <Panel title="Calibration des scores exacts">
              {calibration.length === 0 ? <div className="text-xs text-mute">Non disponible tant qu'aucun résultat n'est enregistré.</div> : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-sm">
                    <thead className="text-left text-[11px] text-mute"><tr><th className="py-2 font-normal">Score prédit</th><th className="font-normal">Occurrences</th><th className="font-normal">Proba moyenne</th><th className="font-normal">Fréquence réelle</th><th className="font-normal">Écart</th></tr></thead>
                    <tbody className="num">
                      {calibration.map((c) => (
                        <tr key={c.score} className="border-t border-white/5">
                          <td className="py-2">{c.score}</td><td>{c.n}</td><td>{pct(c.avgProb)}</td><td>{pct(c.frequency)}</td>
                          <td className={cn("font-sans text-[11px]", c.flagged ? "text-loss" : "text-mute")}>{c.flagged ? "Écart significatif" : c.n < 10 ? "Échantillon insuffisant" : "Cohérent"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        );
      })()}
    </>
  );
}
