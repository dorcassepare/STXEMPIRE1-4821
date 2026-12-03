import { PageTitle } from "../components/layout";
import { ago, Empty, ErrorBox, Loading, Panel, Stat } from "../components/kit";
import { FixtureCard } from "../components/fixture";
import { preferenceZone } from "../lib/calendar";
import { useLiveClock } from "../lib/use-live-clock";
import { useLive } from "../queries/data";
import { freshLiveSource, LIVE_MAX_AGE_MS, LIVE_POLL_MS } from "../../shared/live-policy";

export default function Live() {
  const zone = preferenceZone();
  const q = useLive(zone);
  const now = Math.max(useLiveClock(!!q.data?.matches.length), Date.now());
  const rows = q.data?.matches.map((m) => freshLiveSource(m.sourceAt, now) ? m : { ...m, probs: null, clock: null, stale: true }) ?? [];
  return <><PageTitle eyebrow="STX Live / Relevés ESPN" title="En direct">Vérification toutes les {LIVE_POLL_MS / 1000} secondes quand la page est active. Le délai de publication dépend d’ESPN. Le recalcul exige une prévision d’avant-match, le score, la minute réglementaire et un relevé de moins de {LIVE_MAX_AGE_MS / 1000} secondes.</PageTitle>
    {q.isLoading ? <Loading /> : !q.data ? <ErrorBox error={q.error} /> : <div className="space-y-4">
      <Panel title="État du flux direct" tag={<span className="text-[10px] text-mute">{q.isFetching ? "Actualisation…" : `${q.data.leagueCount} compétitions surveillées`}</span>}>
        <div className="live-state"><Stat label="Matchs en cours observés" value={q.data.observed} /><Stat label="Pronostics recalculés" value={rows.filter((m) => m.probs).length} accent /><Stat label="Avant-match seulement" value={rows.filter((m) => !m.probs).length} /><Stat label="Masqués : aucun pronostic" value={q.data.omitted} /></div>
        <p className="mt-3 text-[11px] text-mute">Plus ancien des relevés ESPN réussis : {q.data.fetchedAt ? ago(q.data.fetchedAt) : "indisponible"}. Couverture limitée aux compétitions suivies.</p>
      </Panel>
      {q.error && <output className="block text-xs text-gold-soft">Actualisation momentanément indisponible. Les estimations live expirent automatiquement.</output>}
      {q.data.unavailable.length > 0 && <p className="text-xs text-gold-soft">Couverture partielle : {q.data.unavailable.join(", ")}.</p>}
      {q.data.metadataUnavailable && <p className="text-xs text-gold-soft">Prévisions d’avant-match momentanément indisponibles.</p>}
      {rows.length ? <div className="grid gap-3 xl:grid-cols-2">{rows.map((m) => <FixtureCard key={m.id} m={m} day={m.day} zone={zone} probs={m.probs} clock={m.clock} />)}</div> : <Empty title="Aucun match en direct avec un pronostic complet" />}
    </div>}
  </>;
}
