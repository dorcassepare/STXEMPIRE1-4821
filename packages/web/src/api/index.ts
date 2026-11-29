import type { RouterClient } from "@orpc/server";
import { sql } from "drizzle-orm";
import { createApp } from "./__core/app";
import { ping } from "./routes/ping";
import { data } from "./routes/data";
import { db } from "./database";
import { runSync } from "./services/sync";
import { pingEspn } from "./services/espn";

export const router = {
  ping,
  data,
};

export type AppRouter = typeof router;
/** Typed client for the router — used by the web and mobile api clients. */
export type AppRouterClient = RouterClient<AppRouter>;

const app = createApp(router);

// Synchronisation externe : POST /api/cron/sync, en-tête x-cron-secret.
const cron = async (c: any) => {
  const secret = (process.env as Record<string, string | undefined>).CRON_SECRET;
  const key = c.req.header("x-cron-secret");
  if (!secret || key !== secret) return c.json({ error: "unauthorized" }, 401);
  try {
    const r = await runSync("cron");
    return c.json(r, 200);
  } catch {
    return c.json({ error: "sync_failed" }, 500);
  }
};
app.post("/api/cron/sync", cron);

// Santé complète : base de données + ESPN (3 tentatives)
app.get("/api/system/health", async (c) => {
  const out: Record<string, unknown> = { checkedAt: new Date().toISOString() };
  let ok = true;
  try { await db.run(sql`select 1`); out.database = "ok"; }
  catch { ok = false; out.database = "indisponible"; }
  try { out.espn = "ok"; out.espnLatencyMs = await pingEspn(); }
  catch { ok = false; out.espn = "indisponible"; }
  return c.json({ status: ok ? "ok" : "degraded", ...out }, ok ? 200 : 503);
});

export default app;
