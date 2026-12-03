import { useSystem } from "../queries/data";
import { PageTitle } from "../components/layout";
import { ago, dt, ErrorBox, Loading, Panel, Stat } from "../components/kit";
import { Competition } from "../components/competition";

export default function System() {
  const q = useSystem();
  return (
    <>
      <PageTitle eyebrow="STX Core" title="Système">Sources, synchronisations et état de santé. Rien n'est simulé : chaque chiffre provient d'une source identifiée ou d'un calcul traçable.</PageTitle>
      {q.isLoading ? <Loading rows={4} /> : q.error ? <ErrorBox error={q.error} /> : q.data && (() => {
        const d = q.data;
        return (
          <div className="space-y-5">
            <Panel title="État du moteur">
              <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-6">
                <Stat label="Dernière synchro" value={<span className="text-base">{ago(d.status.lastSyncAt)}</span>} hint={d.status.lastSyncOk === false ? "Avec erreurs" : d.status.stale ? "Données anciennes" : "À jour"} />
                <Stat label="Matchs suivis" value={d.counts.matches} />
                <Stat label="Matchs de référence" value={d.counts.history} />
                <Stat label="Pronostics figés" value={d.counts.predictions} accent />
                <Stat label="Résultats" value={d.counts.results} />
                <Stat label="Moteur" value={<span className="text-base">{d.status.engineVersion}</span>} />
              </div>
            </Panel>

            <div className="grid gap-5 lg:grid-cols-2">
              <Panel title="Sources">
                <ul className="space-y-2 text-sm">
                  <li><span className="text-bone">ESPN API publique</span> <span className="text-mute">— calendrier, scores, direct, historique des équipes</span></li>
                  <li><span className="text-bone">OpenLigaDB</span> <span className="text-mute">— secours Bundesliga, sans direct ni cotes</span></li>
                  <li><span className="text-bone">DraftKings (via ESPN)</span> <span className="text-mute">— cotes 1N2 et plus/moins de buts avant-match</span></li>
                  <li><span className="text-bone">Moteur STX</span> <span className="text-mute">— Dixon-Coles à deux horizons + Poisson indépendant; ajustement 65/35 avec les cotes vérifiées avant le coup d’envoi, si disponibles</span></li>
                </ul>
                <p className="mt-4 text-xs text-gold-soft">{d.trackedLeagues.length} compétitions ESPN surveillées · {d.leagues.length} championnats éligibles au modèle si l’historique suffit.</p>
                <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Compétitions surveillées">{d.trackedLeagues.map((l) => <li key={l.slug} className="rounded-lg border border-white/10 px-2 py-1"><Competition slug={l.slug} name={l.name} compact /></li>)}</ul>
              </Panel>
              <Panel title="Automatisation">
                <p className="mb-3 text-xs text-mute">En consultation, actualisation automatique. Sans visiteur, une tâche externe est nécessaire pour continuer les synchronisations d’avant-match.</p>
                <div className="text-sm">Clé de contrôle cron (ne confirme pas la planification) : {d.cronConfigured ? <span className="text-win">configuré</span> : <span className="text-loss">absent</span>}</div>
                <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-mute">
                  <li>Créez une tâche HTTP POST toutes les 15 minutes.</li>
                  <li>URL : <code className="text-bone break-all">{location.origin}/api/cron/sync</code></li>
                  <li>Utilisez l’en-tête <code className="text-bone">x-cron-secret</code>. Le secret n'est jamais affiché ici.</li>
                </ol>
                <a href="/api/system/health" target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs text-gold-soft hover:underline">Contrôle de santé → /api/system/health</a>
              </Panel>
            </div>

            <Panel title="Journal des synchronisations">
              {d.logs.length === 0 ? <div className="text-xs text-mute">Aucune synchronisation enregistrée.</div> : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead className="text-left text-[11px] text-mute"><tr><th className="py-2 font-normal">Début</th><th className="font-normal">Déclencheur</th><th className="font-normal">Durée</th><th className="font-normal">Statut</th><th className="font-normal">Compteurs</th></tr></thead>
                    <tbody>
                      {d.logs.map((l) => (
                        <tr key={l.id} className="border-t border-white/5 align-top">
                          <td className="py-2 text-mute">{dt(l.startedAt)}</td>
                          <td>{l.trigger}</td>
                          <td className="num">{(l.durationMs / 1000).toFixed(1).replace(".", ",")} s</td>
                          <td className={l.ok ? "text-win" : "text-loss"}>{l.ok ? "OK" : "Erreurs"}</td>
                          <td className="font-mono text-[11px] text-mute">
                            {Object.entries(l.counts).map(([k, v]) => `${k} ${v}`).join(" · ")}
                          </td>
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
