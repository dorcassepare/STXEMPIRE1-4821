import { useEffect, useState } from "react";
import { Link, useSearchParams } from "wouter";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Globe2, Search } from "lucide-react";
import { shiftDay } from "../../shared/calendar";
import { useDaily } from "../queries/data";
import { detailLink, localDay, longDay, preferenceZone, ZONES } from "../lib/calendar";
import { FixtureCard } from "../components/fixture";
import { Competition } from "../components/competition";
import { VipOffer } from "../components/vip-offer";
import { ago, dec, Empty, ErrorBox, Loading, Panel, signedPct, Stat } from "../components/kit";

export default function Matches({ home = false }: { home?: boolean }) {
  const [params, setParams] = useSearchParams();
  const [zone, setZone] = useState(preferenceZone);
  const [today, setToday] = useState(() => localDay(Date.now(), zone));
  useEffect(() => {
    const update = () => setToday(localDay(Date.now(), zone));
    update();
    const id = setInterval(update, 15_000);
    window.addEventListener("focus", update);
    return () => { clearInterval(id); window.removeEventListener("focus", update); };
  }, [zone]);
  const min = shiftDay(today, -7), max = shiftDay(today, 3), tomorrow = shiftDay(today, 1);
  const selected = params.get("jour") ?? "";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(selected) && Number.isFinite(Date.parse(selected)) && shiftDay(selected, 0) === selected && selected >= min && selected <= max ? selected : today;
  const select = (d: string) => setParams(d ? { jour: d } : {}, { replace: true });
  const [league, setLeague] = useState("");
  const [search, setSearch] = useState("");
  const q = useDaily(day, zone);
  const d = q.data;
  const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr-FR");
  const rows = (d?.matches ?? []).filter((m) => (!league || league === m.league) && normalize(`${m.homeName} ${m.awayName} ${m.leagueName}`).includes(normalize(search.trim())));
  const leagueCounts = new Map<string, number>();
  for (const m of d?.matches ?? []) leagueCounts.set(m.league, (leagueCounts.get(m.league) ?? 0) + 1);
  const activeLeagues = d?.leagues.filter((l) => leagueCounts.has(l.slug)) ?? [];
  const list = home ? rows.slice(0, 8) : rows;
  function changeZone(z: string) {
    setZone(z); setToday(localDay(Date.now(), z));
    try { localStorage.setItem("stx-zone", z); } catch { /* storage optional */ }
  }
  return <div className="space-y-5">
    {!home && <section className="omni-hero panel rise relative overflow-hidden px-5 py-7 sm:px-8 sm:py-10">
      <img className="omni-art" src="/images/omni-pitch.svg" alt="" fetchPriority="high" />
      <div className="relative z-10 max-w-[36rem]">
        <div className="eyebrow mb-3">STX EMPIRE / Terminal quantitatif</div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">Pronostics football</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-bone/80">Scores exacts estimés, probabilités et cotes vérifiables lorsqu’elles sont disponibles. Seuls les matchs avec un pronostic calculé sont affichés.</p>
        <a href="#programme" className="omni-action mt-5 inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold">Voir les pronostics <ArrowRight size={15} /></a>
      </div>
    </section>}
    <VipOffer />
    <section className="panel p-4 sm:p-5" aria-label="Date et filtres" id="programme">
      <nav aria-label="Vues du programme" className="mb-5 flex flex-wrap gap-2">
        <button aria-pressed={day === today} className="filter-field tab-control" onClick={() => select("")}>Aujourd’hui</button>
        <button aria-pressed={day === tomorrow} className="filter-field tab-control" onClick={() => select(tomorrow)}>Demain</button>
        <Link href="/direct" className="filter-field tab-control">En direct</Link>
        <Link href={`/historique?jour=${day}`} className="filter-field tab-control">Terminés</Link>
      </nav>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><div className="eyebrow">Coup d’envoi local</div><h2 className="mt-1 text-lg font-semibold capitalize sm:text-2xl">{longDay(day)}</h2></div>
        <label className="flex items-center gap-2 text-xs text-mute"><Globe2 size={15} /><span className="sr-only">Fuseau horaire</span><select value={zone} onChange={(e) => changeZone(e.target.value)} className="filter-field max-w-[13rem]">{ZONES.map((z) => <option key={z}>{z}</option>)}</select></label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button aria-label="Jour précédent" className="filter-field" disabled={day <= min} onClick={() => select(shiftDay(day, -1))}><ChevronLeft size={16} /></button>
        <label className="flex items-center gap-2"><CalendarDays size={15} className="hidden text-gold-soft sm:block" /><input aria-label="Date des matchs" type="date" min={min} max={max} value={day} onChange={(e) => select(e.target.value)} className="filter-field" /></label>
        <button aria-label="Jour suivant" className="filter-field" disabled={day >= max} onClick={() => select(shiftDay(day, 1))}><ChevronRight size={16} /></button>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="filter-field flex items-center gap-2"><Search size={15} /><input aria-label="Rechercher une équipe ou une compétition" className="w-full min-w-0 bg-transparent outline-none" placeholder="Équipe ou compétition" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <select aria-label="Compétition" className="filter-field" value={league} onChange={(e) => setLeague(e.target.value)}><option value="">Toutes les compétitions</option>{(d?.leagues ?? []).map((l) => <option key={l.slug} value={l.slug}>{l.name}</option>)}</select>
      </div>
      {activeLeagues.length > 0 && <fieldset className="league-strip" aria-label="Compétitions avec pronostics">
        <button type="button" aria-pressed={!league} onClick={() => setLeague("")}>Toutes <b className="num">{d?.matches.length}</b></button>
        {activeLeagues.map((l) => <button key={l.slug} type="button" aria-pressed={league === l.slug} onClick={() => setLeague(league === l.slug ? "" : l.slug)}><Competition slug={l.slug} name={l.name} compact /><b className="num">{leagueCounts.get(l.slug)}</b></button>)}
      </fieldset>}
    </section>
    {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : d && <>
      <div className="panel grid grid-cols-2 gap-4 p-4 sm:grid-cols-4 sm:p-5">
        <Stat label="Pronostics à venir" value={d.matches.length} accent /><Stat label="À venir sans pronostic" value={d.counts.omitted} />
        <Link href="/direct"><Stat label="En direct avec pronostic" value={d.counts.live} /></Link><Link href={`/historique?jour=${day}`}><Stat label="Terminés avec pronostic" value={d.counts.completed} /></Link>
        <p className="col-span-full border-t border-white/8 pt-2 text-[11px] text-mute">{d.counts.total} rencontres recensées · {d.leagues.length} compétitions suivies · {d.sourceAt ? `relevé ${ago(d.sourceAt)}` : "relevé indisponible"}. Les matchs sans prévision complète restent masqués.</p>
      </div>
      {d.unavailable.length > 0 && <p className="rounded-lg border border-gold/30 p-3 text-xs text-gold-soft">Couverture partielle : {d.unavailable.join(", ")}. Les relevés en cache sont signalés.</p>}
      {d.metadataUnavailable && <p className="rounded-lg border border-gold/30 p-3 text-xs text-gold-soft">Moteur d’analyse momentanément indisponible.</p>}
      <section className="space-y-3"><div className="flex flex-wrap items-end justify-between gap-2"><div><div className="eyebrow">Watchlist · par confiance, puis probabilité 1X2</div><h2 className="mt-1 text-xl font-semibold">Pronostics à venir</h2></div>{home && rows.length > list.length && <Link href={`/matchs?jour=${day}`} className="inline-flex items-center gap-1 text-xs text-gold-soft">Voir les {rows.length} pronostics <ArrowRight size={14} /></Link>}</div>
        {list.length ? <div className="grid gap-3 xl:grid-cols-2">{list.map((m) => <FixtureCard key={m.id} m={m} day={day} zone={zone} />)}</div> : <Empty title="Aucun pronostic à venir pour cette sélection">
          <span className="block">Changez de date ou de filtre, ou consultez les matchs terminés dans l’historique.</span>
          {day === today && !league && !search.trim() && <button type="button" className="mt-3 inline-flex items-center gap-1 text-gold-soft hover:underline" onClick={() => select(tomorrow)}>Voir le programme de demain <ArrowRight size={14} /></button>}
        </Empty>}
      </section>
      <Panel title="Radar · Écarts vérifiés" tag={<Link href="/coupons" className="text-xs text-gold-soft">Coupons →</Link>}>
        {d.radar.length ? <div className="divide-y divide-white/8">{d.radar.map((r) => <Link className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs hover:text-gold-soft" key={r.matchId + r.market} href={detailLink(r.matchId, r.league, day, zone)}><span>{r.label} · {r.marketLabel}</span><span className="num text-gold-soft">{dec(r.odds)} · {signedPct(r.edge)}</span></Link>)}</div> : <p className="text-xs text-mute">Aucun écart ne passe actuellement les seuils de sélection.</p>}
      </Panel>
    </>}
  </div>;
}
