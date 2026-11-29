import { ArrowUpRight, Check, Crown, Gem, MessageCircle } from "lucide-react";
import { VIP_CONTACT, VIP_LABEL, VIP_PHONE } from "../components/vip-offer";

const perks = ["Accès à l’offre Elite pendant 33 jours", "Analyses de matchs détaillées : scénarios et niveaux de confiance", "Sélection de coupons selon les seuils STX, quand les cotes sont vérifiables"];

export default function Vip() {
  return <div className="space-y-5">
    <section className="vip-band panel rise relative overflow-hidden p-5 sm:p-10">
      <div className="vip-emblem" aria-hidden><Gem /></div>
      <div className="relative max-w-lg">
        <div className="eyebrow">STX Empire / Club privé</div>
        <h1 className="score-shine mt-2 text-4xl font-semibold tracking-tight sm:text-6xl">STX Elite</h1>
        <p className="mt-3 text-sm text-bone/80">{VIP_LABEL}</p>
        <div className="num mt-6 text-3xl text-gold-soft sm:text-4xl">22 000 <span className="text-xl">FCFA</span></div>
        <p className="mt-1 text-sm text-mute">Pour 33 jours</p>
        <ul className="mt-6 space-y-3 text-sm text-bone">{perks.map((p) => <li className="flex gap-2" key={p}><Check size={17} className="mt-0.5 shrink-0 text-gold-soft" />{p}</li>)}</ul>
        <a href={VIP_CONTACT} target="_blank" rel="noopener noreferrer" className="gold-action mt-6 inline-flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold"><MessageCircle size={17} className="shrink-0" />{VIP_LABEL}<ArrowUpRight size={17} className="shrink-0" /></a>
        <p className="mt-3 text-sm">WhatsApp / Orange Money : <b className="num text-gold-soft">{VIP_PHONE}</b></p>
        <p className="mt-2 text-xs leading-relaxed text-mute">Contactez STX pour vérifier les modalités. Aucun paiement ni accès automatique sur ce site.</p>
      </div>
    </section>
    <section className="panel flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6"><div className="flex items-center gap-3"><Crown size={22} className="text-gold-soft" /><div><h2 className="font-semibold">STX Suprématie</h2><p className="mt-1 text-xs text-mute">Disponibilité sur demande</p></div></div><div className="num text-gold-soft">50 000 FCFA <span className="text-xs text-mute">/ 33 jours</span></div></section>
  </div>;
}
