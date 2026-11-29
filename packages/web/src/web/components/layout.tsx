import { useState, type CSSProperties, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Activity, BarChart3, Gauge, Gem, Layers, Radio, ServerCog, Swords } from "lucide-react";
import { cn } from "../lib/utils";
import { useStatus } from "../queries/data";
import { ago } from "./kit";
import { ImperialBrand } from "./imperial-brand";

const NAV = [
  { href: "/", label: "Accueil", icon: Gauge },
  { href: "/matchs", label: "Matchs", icon: Swords },
  { href: "/coupons", label: "Coupons", icon: Layers },
  { href: "/direct", label: "Direct", icon: Radio },
  { href: "/historique", label: "Historique", icon: BarChart3 },
  { href: "/systeme", label: "Système", icon: ServerCog },
];

function motionPreference() {
  try { return window.localStorage.getItem("stx-motion") === "off"; } catch { return false; }
}

export function Layout({ children }: { children: ReactNode }) {
  const [loc] = useLocation();
  const st = useStatus();
  const [motionPaused, setMotionPaused] = useState(motionPreference);
  const active = (h: string) => h === "/" ? loc === "/" : loc.startsWith(h) || h === "/matchs" && loc.startsWith("/match/");
  const toggle = () => { try { localStorage.setItem("stx-motion", motionPaused ? "on" : "off"); } catch { /* optional preference */ } setMotionPaused(!motionPaused); };
  return (
    <div className="min-h-dvh lg:pl-60" data-motion={motionPaused ? "off" : "on"}>
      {!motionPaused && <div className="stx-particles" aria-hidden="true">{[6, 19, 33, 47, 61, 73, 86, 96].map((x, i) => <i key={x} className={i % 2 ? "stx-coin" : "stx-gem"} style={{ "--x": `${x}%`, "--d": `${13 + i % 4 * 3}s`, "--delay": `-${i * 3 + 2}s`, "--size": `${12 + i % 3 * 5}px` } as CSSProperties} />)}</div>}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-white/[0.06] bg-ink/70 p-5 backdrop-blur lg:flex">
        <Link href="/" className="brand-home" aria-label="STX Empire, accueil"><span className="brand-mark"><Gem size={23} /></span><span><strong>STX<span>.</span></strong><small>EMPIRE</small></span></Link>
        <nav className="mt-10 space-y-1" aria-label="Navigation principale">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors", active(n.href) ? "bg-gold/10 text-gold-soft" : "text-mute hover:bg-white/5 hover:text-bone")}>
              <n.icon className="h-4 w-4" /> {n.label}
            </Link>
          ))}
          <Link href="/vip" className="vip-nav mt-3 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold" aria-current={loc === "/vip" ? "page" : undefined}><Gem size={16} /> VIP · STX Elite</Link>
        </nav>
        <div className="mt-auto rounded-xl border border-white/[0.06] p-3 text-[11px] leading-relaxed text-mute">
          <div className="flex items-center gap-2 text-bone"><Activity className="h-3.5 w-3.5 text-cyan" /> Source : ESPN</div>
          Synchro {ago(st.data?.lastSyncAt)}{st.data?.running ? " · en cours" : ""}
          <div className="num mt-1 text-[10px]">Moteur {st.data?.engineVersion ?? "—"}</div>
        </div>
      </aside>

      <header className="mobile-head sticky top-0 z-30 lg:hidden">
        <div className="flex items-center justify-between gap-2 px-4 py-2.5"><Link href="/" className="brand-home" aria-label="STX Empire, accueil"><span className="brand-mark"><Gem size={18} /></span><span><strong>STX<span>.</span></strong><small>EMPIRE</small></span></Link><span className="hidden items-center gap-1.5 text-[11px] text-mute min-[370px]:flex"><Activity size={13} className="text-gold" /> Source ESPN</span><Link href="/vip" className="vip-nav inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold" aria-current={loc === "/vip" ? "page" : undefined}><Gem size={14} /> VIP</Link></div>
        <nav aria-label="Navigation mobile" className="mobile-nav grid grid-cols-6">
          {NAV.map((n) => <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}><n.icon size={16} />{n.label}</Link>)}
        </nav>
      </header>

      {st.data?.stale && (
        <div role="alert" className="border-b border-gold/30 bg-gold/10 px-4 py-2 text-center text-xs text-gold-soft">
          Analyse : données anciennes — dernière synchronisation {ago(st.data.lastSyncAt)}. {st.data.running ? "Resynchronisation en cours…" : "Le calendrier ESPN est actualisé séparément."}
        </div>
      )}

      <main className="mx-auto max-w-7xl px-3 pb-9 pt-4 sm:px-6 lg:pb-12 lg:pt-6">{loc === "/" && <ImperialBrand paused={motionPaused} toggle={toggle} />}{children}</main>

      <footer className="mx-auto max-w-7xl px-4 pb-8 text-[11px] leading-relaxed text-mute sm:px-6 lg:pb-10">
        <div className="border-t border-white/[0.06] pt-5">
          <strong className="text-bone">Estimations statistiques uniquement.</strong> Aucun gain n'est garanti. Les paris comportent un risque de perte. Réservé aux personnes majeures (18+). Jouez de façon responsable — en France : joueurs-info-service.fr · 09 74 75 13 13.
          <div className="mt-3 flex flex-wrap gap-2"><Link href="/vip" className="filter-field inline-flex items-center">Offres VIP</Link><button className="filter-field motion-control" aria-pressed={motionPaused} onClick={toggle}>{motionPaused ? "Réactiver les animations" : "Mettre les animations en pause"}</button></div>
          <div className="mt-2 font-mono text-[10px] tracking-widest text-gold/70">STX EMPIRE — BEYOND DATA. BEYOND PREDICTION. BEYOND LIMITS.</div>
        </div>
      </footer>

    </div>
  );
}

export function PageTitle({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="rise mb-6">
      <div className="eyebrow">{eyebrow}</div>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-bone sm:text-3xl">{title}</h1>
      {children && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mute">{children}</p>}
    </div>
  );
}
