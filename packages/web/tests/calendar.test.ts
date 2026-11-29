import { describe, expect, test } from "bun:test";
import { localDay, scoreboardDays, shiftDay } from "../src/shared/calendar";
import { parseEvent } from "../src/api/services/espn";

function fixture(status: Record<string, unknown>, home?: string, away?: unknown) {
  return { id: "123", date: "2026-11-28T00:20:00Z", competitions: [{ status: { type: status }, competitors: [
    { homeAway: "home", team: { id: "1", displayName: "Home" }, score: home },
    { homeAway: "away", team: { id: "2", displayName: "Away" }, score: away },
  ] }] };
}
const parse = (e: unknown) => parseEvent(e, "eng.1", "Premier League", 0);

describe("calendrier local", () => {
  test("un même match peut être la veille selon le fuseau", () => {
    const t = Date.parse("2026-11-28T00:20:00Z");
    expect(localDay(t, "Africa/Abidjan")).toBe("2026-11-28");
    expect(localDay(t, "America/Montreal")).toBe("2026-11-27");
    expect(scoreboardDays("2026-11-28", "Africa/Abidjan")).toEqual(["2026-11-27", "2026-11-28"]);
  });
  test("couvre le jour du passage à l’heure d’hiver", () => {
    expect(scoreboardDays("2026-10-25", "Europe/Paris")).toEqual(["2026-10-24", "2026-10-25"]);
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("provenance des scores ESPN", () => {
  test("un score manquant en direct n’est pas transformé en zéro", () => {
    const m = parse(fixture({ state: "in" }, "0"));
    expect(m?.homeScore).toBe(0);
    expect(m?.awayScore).toBeNull();
  });
  test("terminé et reporté ne sont pas confondus", () => {
    const result = parse(fixture({ state: "post", completed: true, name: "STATUS_FINAL" }, "0", { value: 2 }));
    expect([result?.state, result?.homeScore, result?.awayScore]).toEqual(["post", 0, 2]);
    const postponed = parse(fixture({ state: "post", completed: true, name: "STATUS_POSTPONED" }, "0", "0"));
    expect([postponed?.state, postponed?.homeScore, postponed?.awayScore]).toEqual(["other", null, null]);
  });
  test("horloge ESPN au niveau événement et format observé à la pause", () => {
    const e = fixture({ state: "in" }, "0", "0");
    const { status: _, ...competition } = e.competitions[0];
    const live = parse({ ...e, status: { displayClock: "45'+3'", type: { state: "in", shortDetail: "HT" } }, competitions: [competition] });
    expect(live?.clock).toBe("45'+3'");
    expect(live?.statusDetail).toBe("HT");
  });
  test("un score avant-match n’est pas un score réel", () => {
    const pre = parse(fixture({ state: "pre" }, "0", "0"));
    expect(pre?.homeScore).toBeNull();
    expect(pre?.awayScore).toBeNull();
  });
});

test("OpenLigaDB : ne confond pas score à la pause et résultat final", async () => {
  const { parseOpenLiga } = await import("../src/api/services/openliga");
  const fixture = { matchID: 1, matchIsFinished: true, matchDateTimeUTC: "2026-11-27T17:20:00Z", team1: { teamId: 2, teamName: "A" }, team2: { teamId: 3, teamName: "B" } };
  expect(parseOpenLiga({ ...fixture, matchResults: [{ resultTypeID: 1, pointsTeam1: 1, pointsTeam2: 0 }] })?.homeScore).toBeNull();
  expect(parseOpenLiga({ ...fixture, matchResults: [{ resultTypeID: 2, pointsTeam1: 0, pointsTeam2: 2 }] })?.homeScore).toBe(0);
  expect(parseOpenLiga({ ...fixture, matchIsFinished: false, matchResults: [{ resultTypeID: 2, pointsTeam1: 0, pointsTeam2: 2 }] })?.awayScore).toBeNull();
});
