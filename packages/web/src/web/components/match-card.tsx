import { Link } from "wouter";
import { Lock } from "lucide-react";
import type { MatchView } from "../../api/routes/data";
import { Bar1N2, Conf, Crest, dec, dt } from "./kit";

export function MatchCard({ m, frozen, delay = 0 }: { m: MatchView; frozen?: boolean; delay?: number }) {
  const a = m.analysis!;
  const o = m.odds!;
  return (
    <Link href={`/match/${m.id}`} className="panel rise block p-4 transition-colors hover:border-gold/30" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-center justify-between gap-2 text-[11px] text-mute">
        <span className="truncate">{m.leagueName} · {dt(m.kickoff)}</span>
        <span className="flex items-center gap-2">
          {frozen && <span className="flex items-center gap-1 text-cyan" title="Pronostic figé avant le coup d'envoi"><Lock className="h-3 w-3" />figé</span>}
          <Conf level={a.confidence} />
        </span>
      </div>
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex min-w-0 items-center gap-2"><Crest src={m.homeLogo} name={m.homeName} /><span className="truncate text-sm font-medium">{m.homeName}</span></div>
        <div className="num rounded-md border border-white/10 px-2 py-1 text-[11px] text-mute">xG {dec(a.xgHome, 1)}–{dec(a.xgAway, 1)}</div>
        <div className="flex min-w-0 flex-row-reverse items-center gap-2 text-right"><Crest src={m.awayLogo} name={m.awayName} /><span className="truncate text-sm font-medium">{m.awayName}</span></div>
      </div>
      <div className="mt-4"><Bar1N2 p={a.final} /></div>
      <div className="mt-3 flex justify-between font-mono text-[11px] text-mute">
        <span>Cotes {o.provider}</span>
        <span className="text-bone">{dec(o.home)} · {dec(o.draw)} · {dec(o.away)}</span>
      </div>
    </Link>
  );
}
