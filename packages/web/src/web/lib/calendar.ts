import { DEFAULT_ZONE, localDay } from "../../shared/calendar";
export const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_ZONE;
export const ZONES = [...new Set([browserZone, DEFAULT_ZONE, "Africa/Dakar", "Europe/Paris", "America/Montreal", "UTC"])];
export function preferenceZone() {
  try { const zone = localStorage.getItem("stx-zone"); if (zone && ZONES.includes(zone)) return zone; } catch { /* storage optional */ }
  return browserZone;
}
export const longDay = (day: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
export const matchHour = (at: number, zone: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: zone, hour: "2-digit", minute: "2-digit" }).format(at);
export const detailLink = (id: string, league: string, day: string, zone: string) => `/match/${id}?${new URLSearchParams({ league, day, zone })}`;
export { localDay };
