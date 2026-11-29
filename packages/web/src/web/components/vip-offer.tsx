import { ArrowUpRight, Gem } from "lucide-react";
import { Link } from "wouter";

export const VIP_LABEL = "Rejoins STX EMPIRE – Accès VIP 33 jours";
export const VIP_PHONE = "+226 74 82 33 24";
export const VIP_CONTACT = "https://wa.me/22674823324";
export function VipOffer() {
  return <section className="vip-band panel flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6">
    <div className="flex min-w-0 items-center gap-3"><Gem className="shrink-0 text-gold-soft" size={26} /><div><div className="eyebrow">Club privé / STX Elite</div><h2 className="mt-1 font-semibold">22 000 FCFA <span className="text-sm font-normal text-mute">/ 33 jours</span></h2></div></div>
    <Link href="/vip" className="gold-action inline-flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-xs font-semibold">{VIP_LABEL} <ArrowUpRight size={16} className="shrink-0" /></Link>
  </section>;
}
