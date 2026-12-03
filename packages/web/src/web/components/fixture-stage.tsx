import type { ReactNode } from "react";
import { Crest } from "./kit";

export function FixtureStage({ m, children, detail = false }: {
  m: { homeLogo: string | null; awayLogo: string | null; homeName: string; awayName: string };
  children: ReactNode;
  detail?: boolean;
}) {
  return <div className={`fixture-stage mt-3 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-center ${detail ? "fixture-stage-detail p-3 sm:p-5" : "px-2 py-4"}`}>
    <div aria-hidden="true" className="fixture-backdrop">
      <div className="fixture-tint fixture-tint-home"><Crest src={m.homeLogo} name={m.homeName} /></div>
      <div className="fixture-tint fixture-tint-away"><Crest src={m.awayLogo} name={m.awayName} /></div>
    </div>
    <div className="fixture-team"><Crest src={m.homeLogo} name={m.homeName} /><span>{m.homeName}</span></div>
    <div className="fixture-score">{children}</div>
    <div className="fixture-team"><Crest src={m.awayLogo} name={m.awayName} /><span>{m.awayName}</span></div>
  </div>;
}
