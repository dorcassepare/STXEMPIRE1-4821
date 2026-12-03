export const KICKOFF_DUE = "Horaire atteint · statut à confirmer";

export function kickoffCountdown(state: string, kickoff: number, now: number): string | null {
  if (state !== "pre" || !Number.isFinite(kickoff)) return null;
  const remaining = Math.ceil((kickoff - now) / 1000);
  if (remaining <= 0) return KICKOFF_DUE;
  const days = Math.floor(remaining / 86_400);
  const hours = Math.floor(remaining / 3600) % 24;
  const minutes = Math.floor(remaining / 60) % 60;
  if (days) return `${days} j ${hours} h`;
  if (hours) return `${hours} h ${String(minutes).padStart(2, "0")} min`;
  return `${String(minutes).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;
}

const subscribers = new Set<() => void>();
let interval: number | undefined;

function tick() {
  subscribers.forEach((notify) => notify());
}

function visibility() {
  window.clearInterval(interval);
  interval = undefined;
  if (!document.hidden && subscribers.size) {
    interval = window.setInterval(tick, 1000);
    tick();
  }
}

export function subscribeKickoff(notify: () => void) {
  subscribers.add(notify);
  if (subscribers.size === 1) {
    document.addEventListener("visibilitychange", visibility);
    visibility();
  }
  return () => {
    subscribers.delete(notify);
    if (!subscribers.size) {
      document.removeEventListener("visibilitychange", visibility);
      visibility();
    }
  };
}