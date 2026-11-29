import { sqliteTable, text, integer, real, uniqueIndex } from "drizzle-orm/sqlite-core";

/** Matches du calendrier ESPN (fenêtre glissante J-1 → J+3). */
export const matches = sqliteTable("matches", {
  id: text("id").primaryKey(), // ESPN event id
  league: text("league").notNull(),
  leagueName: text("league_name").notNull(),
  kickoff: integer("kickoff").notNull(), // ms epoch
  state: text("state").notNull(), // pre | in | post
  statusDetail: text("status_detail").notNull(),
  clock: text("clock"),
  homeId: text("home_id").notNull(),
  homeName: text("home_name").notNull(),
  homeLogo: text("home_logo"),
  awayId: text("away_id").notNull(),
  awayName: text("away_name").notNull(),
  awayLogo: text("away_logo"),
  homeScore: integer("home_score"),
  awayScore: integer("away_score"),
  odds: text("odds"), // JSON OddsSnapshot | null
  analysis: text("analysis"), // JSON Analysis (dernier calcul, non figé)
  updatedAt: integer("updated_at").notNull(),
});

/** Résultats historiques (référence du modèle), issus des calendriers d'équipes ESPN. */
export const history = sqliteTable("history", {
  eventId: text("event_id").primaryKey(),
  league: text("league").notNull(),
  date: integer("date").notNull(),
  homeId: text("home_id").notNull(),
  awayId: text("away_id").notNull(),
  homeGoals: integer("home_goals").notNull(),
  awayGoals: integer("away_goals").notNull(),
});

export const teamSync = sqliteTable("team_sync", {
  key: text("key").primaryKey(), // league:teamId:season
  syncedAt: integer("synced_at").notNull(),
});

/** Pronostics figés : écrits une seule fois avant le coup d'envoi, jamais modifiés. */
export const predictions = sqliteTable(
  "predictions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    matchId: text("match_id").notNull(),
    engineVersion: text("engine_version").notNull(),
    league: text("league").notNull(),
    kickoff: integer("kickoff").notNull(),
    homeName: text("home_name").notNull(),
    awayName: text("away_name").notNull(),
    pHome: real("p_home").notNull(),
    pDraw: real("p_draw").notNull(),
    pAway: real("p_away").notNull(),
    pOver25: real("p_over25").notNull(),
    pBtts: real("p_btts").notNull(),
    xgHome: real("xg_home").notNull(),
    xgAway: real("xg_away").notNull(),
    topScores: text("top_scores").notNull(), // JSON [{h,a,p}]
    odds: text("odds").notNull(), // JSON OddsSnapshot
    confidence: text("confidence").notNull(),
    confidenceScore: real("confidence_score").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [uniqueIndex("pred_match_version").on(t.matchId, t.engineVersion)],
);

/** Résultats finaux ESPN des matchs suivis. */
export const results = sqliteTable("results", {
  matchId: text("match_id").primaryKey(),
  homeGoals: integer("home_goals").notNull(),
  awayGoals: integer("away_goals").notNull(),
  source: text("source").notNull(),
  finalizedAt: integer("finalized_at").notNull(),
});

export const syncLogs = sqliteTable("sync_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  trigger: text("trigger").notNull(),
  startedAt: integer("started_at").notNull(),
  durationMs: integer("duration_ms").notNull(),
  ok: integer("ok", { mode: "boolean" }).notNull(),
  counts: text("counts").notNull(), // JSON
  errors: text("errors").notNull(), // JSON string[]
});
