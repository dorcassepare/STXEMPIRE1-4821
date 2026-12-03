import { useSyncExternalStore } from "react";
import { Timer } from "lucide-react";
import { matchHour } from "../lib/calendar";
import { KICKOFF_DUE, kickoffCountdown, subscribeKickoff } from "../lib/kickoff-clock";

function Countdown({ kickoff }: { kickoff: number }) {
  const value = useSyncExternalStore(subscribeKickoff, () => kickoffCountdown("pre", kickoff, Date.now()));
  const due = value === KICKOFF_DUE;
  const near = !due && value?.includes(":");
  return <span className="kickoff-countdown" data-tone={due ? "due" : near ? "near" : "normal"}>
    <Timer size={13} aria-hidden="true" />
    {due ? <span>{value}</span> : <span role="timer" aria-live="off" aria-label={`Coup d’envoi dans ${near ? `${Number(value?.split(":")[0])} minutes et ${Number(value?.split(":")[1])} secondes` : value}`}><span aria-hidden="true">Dans <b className="num">{value}</b></span></span>}
  </span>;
}

export function Kickoff({ kickoff, state, zone, }: { kickoff: number; state: string; zone: string }) {
  if (!Number.isFinite(kickoff)) return null;
  const label = state === "in" ? "En direct" : state === "post" ? "Terminé" : "Statut à confirmer";
  return <span className="kickoff-meta">
    <time dateTime={new Date(kickoff).toISOString()} title={`Coup d’envoi programmé · ${zone}`}>{state !== "pre" && <>{label} · </>}{matchHour(kickoff, zone)}</time>
    {state === "pre" && <Countdown kickoff={kickoff} />}
  </span>;
}