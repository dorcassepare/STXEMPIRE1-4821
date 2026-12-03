import { useQuery } from "@tanstack/react-query";
import { LIVE_POLL_MS } from "../../shared/live-policy";
import { orpc } from "../lib/api";

const normal = { refetchInterval: 60_000, staleTime: 30_000 };
const live = { refetchInterval: LIVE_POLL_MS, staleTime: 12_000, refetchOnWindowFocus: "always" as const };

export const useStatus = () => useQuery({ ...orpc.data.status.queryOptions(), ...normal });
export const useDaily = (day: string, zone: string, completed = false) => useQuery({ ...orpc.data.daily.queryOptions({ input: { day, zone, completed } }), ...normal });
export const useMatch = (id: string, zone: string, day?: string, league?: string) => useQuery({
  ...orpc.data.match.queryOptions({ input: { id, zone, day, league } }), ...live,
  refetchInterval: (q) => {
    const m = q.state.data?.match;
    return m?.state === "post" ? false : m?.state === "in" || (m?.state === "pre" && Math.abs(m.kickoff - Date.now()) <= 120_000) ? LIVE_POLL_MS : 60_000;
  },
});
export const useCoupons = (zone: string) => useQuery({ ...orpc.data.coupons.queryOptions({ input: { zone } }), ...normal });
export const useLive = (zone: string) => useQuery({ ...orpc.data.live.queryOptions({ input: { zone } }), ...live });
export const useHistory = () => useQuery({ ...orpc.data.history.queryOptions(), staleTime: 60_000 });
export const useSystem = () => useQuery({ ...orpc.data.system.queryOptions(), refetchInterval: 30_000 });
