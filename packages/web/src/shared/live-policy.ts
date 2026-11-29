export const LIVE_POLL_MS = 30_000;
export const LIVE_MAX_AGE_MS = 90_000;

export function freshLiveSource(sourceAt: number | null | undefined, now = Date.now()) {
  return typeof sourceAt === "number" && sourceAt <= now && now - sourceAt <= LIVE_MAX_AGE_MS;
}
