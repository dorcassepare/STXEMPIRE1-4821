import { useState } from "react";
import type { CouponCategory } from "../../shared/coupon-categories";
import { Link } from "wouter";
import { useCoupons } from "../queries/data";
import { longDay, preferenceZone } from "../lib/calendar";
import { PageTitle } from "../components/layout";
import { Conf, dec, Empty, ErrorBox, Loading, Panel, pct, signedPct } from "../components/kit";
import { Competition } from "../components/competition";
import { Kickoff } from "../components/kickoff";

export default function Coupons() {
  const zone = preferenceZone();
  const q = useCoupons(zone);
  const [filter, setFilter] = useState<CouponCategory | "all">("all");
  const category = q.data?.categories.find((c) => c.id === filter);
  const combos = category?.combos ?? q.data?.combos ?? [];
  const eligible = q.data?.eligible.filter((s) => filter === "all" || s.category === filter) ?? [];
  return (
    <>
      <PageTitle eyebrow="STX Value" title="Coupons">
        Règles : cote ≥ 1,40 (cotes &lt; 1,30 exclues), espérance ≥ 5 %, avantage ≥ 3 pts, confiance au moins moyenne, un seul marché par match, 2 à 4 sélections, mise Kelly ¼ plafonnée à 2 %, tri par confiance, puis probabilité et espérance.
      </PageTitle>
      {q.isLoading ? <Loading rows={5} /> : q.error ? <ErrorBox error={q.error} /> : q.data && (
        <div className="space-y-6">
          <p className="text-xs capitalize text-mute">{longDay(q.data.day)} · {zone}</p>
          {(q.data.unavailable.length > 0 || q.data.metadataUnavailable) && <p className="text-xs text-gold-soft">Sources partielles : seuls les matchs vérifiés sont pris en compte.</p>}
          <section>
            <h2 className="eyebrow mb-3">Catégories du jour</h2>
            <fieldset className="mb-4 flex flex-wrap gap-2" aria-label="Marché du coupon">
              <button className="filter-field tab-control" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Tous</button>
              {q.data.categories.map((c) => <button key={c.id} className="filter-field tab-control" aria-pressed={filter === c.id} onClick={() => setFilter(c.id)}>{c.label} <span className="text-mute">· {c.supported && c.scanned ? c.combos.length : "N/D"}</span></button>)}
            </fieldset>
            {combos.length === 0 ? (
              <Empty title={category && !category.scanned ? "Cotes vérifiables indisponibles" : "Aucun combiné ne respecte les règles actuellement"}>{category && !category.scanned ? "Ce marché reste sans ticket tant qu’aucun prix exploitable n’est disponible." : "Il faut au moins deux sélections éligibles sur des matchs différents. Aucune sélection n’est forcée."}</Empty>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {combos.map((c, i) => (
                  <Panel key={i} delay={i * 40} title={`#${i + 1} · ${c.selections.length} sélections`} tag={<span className="num text-lg text-gold-soft">@ {dec(c.totalOdds)}</span>}>
                    <div className="mb-3 flex flex-wrap items-center gap-2"><Conf level={c.confidence} /><span className="text-[11px] text-mute">{c.selections[0]?.provider} via ESPN</span></div>
                    <div className="space-y-2">
                      {c.selections.map((s) => (
                        <Link key={s.matchId} href={`/match/${s.matchId}`} className="flex items-center justify-between gap-3 rounded-lg border border-white/5 px-3 py-2 text-sm hover:border-gold/30">
                          <span className="grid min-w-0 justify-items-start gap-1">{s.league && s.leagueName && <Competition slug={s.league} name={s.leagueName} compact />}<span className="break-words">{s.marketLabel}</span><span className="break-words text-[11px] text-mute">{s.label}</span><Kickoff kickoff={s.kickoff} state="pre" zone={zone} /></span>
                          <span className="num shrink-0">{dec(s.odds)} · {pct(s.prob)}</span>
                        </Link>
                      ))}
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 border-t sm:grid-cols-3 border-white/5 pt-4">
                      <div><div className="text-[11px] text-mute">Probabilité de tout gagner</div><div className="num mt-1 text-xl text-bone">{pct(c.probAll)}</div></div>
                      <div><div className="text-[11px] text-mute">Espérance</div><div className="num mt-1 text-xl text-win">{pct(c.ev)}</div></div>
                      <div><div className="text-[11px] text-mute">Mise Kelly ¼</div><div className="num mt-1 text-xl">{pct(c.kelly, 2)}</div></div>
                    </div>
                  </Panel>
                ))}
              </div>
            )}
            <p className="mt-3 text-[11px] text-mute">La cote totale est le produit des cotes relevées chez le même fournisseur, pas un prix garanti. La probabilité suppose l’indépendance des matchs.</p>
          </section>

          <Panel title={`Sélections éligibles (${eligible.length} sur ${category?.scanned ?? q.data.scanned} analysées)`}>
            {eligible.length === 0 ? <div className="text-xs text-mute">Aucune sélection ne passe les filtres pour le moment.</div> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="text-left text-[11px] text-mute"><tr><th className="py-2 font-normal">Match</th><th className="font-normal">Sélection</th><th className="font-normal">Cote</th><th className="font-normal">Proba</th><th className="font-normal">Avantage</th><th className="font-normal">Espérance</th><th className="font-normal">Kelly ¼</th><th className="font-normal">Confiance</th></tr></thead>
                  <tbody className="num">
                    {eligible.map((s) => (
                      <tr key={s.matchId + s.market} className="border-t border-white/5">
                        <td className="py-2 pr-3 font-sans"><Link href={`/match/${s.matchId}`} className="grid justify-items-start gap-1 hover:text-gold-soft">{s.league && s.leagueName && <Competition slug={s.league} name={s.leagueName} compact />}<span>{s.label}</span><Kickoff kickoff={s.kickoff} state="pre" zone={zone} /></Link></td>
                        <td className="font-sans">{s.marketLabel}</td>
                        <td>{dec(s.odds)}</td><td>{pct(s.prob)}</td>
                        <td className="text-win">{signedPct(s.edge)}</td><td className="text-win">{pct(s.ev)}</td><td>{pct(s.kelly, 2)}</td>
                        <td className="font-sans"><Conf level={s.confidence} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
