import { describe, expect, test } from "bun:test";
import { KICKOFF_DUE, kickoffCountdown } from "../src/web/lib/kickoff-clock";

describe("kickoff countdown", () => {
  const now = Date.UTC(2026, 10, 30, 18);
  test("shows a compact duration at each scale", () => {
    expect(kickoffCountdown("pre", now + 370_000, now)).toBe("06:10");
    expect(kickoffCountdown("pre", now + 3_900_000, now)).toBe("1 h 05 min");
    expect(kickoffCountdown("pre", now + 183_600_000, now)).toBe("2 j 3 h");
  });
  test("never implies live play or shows a negative timer at the scheduled time", () => {
    expect(kickoffCountdown("pre", now + 1, now)).toBe("00:01");
    expect(kickoffCountdown("pre", now, now)).toBe(KICKOFF_DUE);
    expect(kickoffCountdown("pre", now - 60_000, now)).toBe(KICKOFF_DUE);
  });
  test("hides the timer for non-upcoming or invalid fixtures", () => {
    for (const state of ["in", "post", "other"]) expect(kickoffCountdown(state, now + 60_000, now)).toBeNull();
    expect(kickoffCountdown("pre", NaN, now)).toBeNull();
  });
});