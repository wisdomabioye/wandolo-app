import { describe, expect, it } from "vitest";
import { parseCatalog } from "../schemas/catalog";
import { XP_RULES } from "../xp/rules";
import { answerPuzzle } from "./engine";
import {
  PUZZLE_TRIES,
  newPuzzle,
  puzzleCountry,
  puzzleShareText,
  puzzleStage,
} from "./puzzle";
import { ProgressStateSchema, emptyProgress, type ProgressState } from "./state";

const catalog = parseCatalog(
  {
    schemaVersion: 1,
    contentVersion: "test",
    countries: [],
    questions: [],
    achievements: [],
    paths: [],
    credits: [],
    taxonomy: { topics: [] },
    collections: [],
    themes: [],
    files: { index: "index.json", countries: {} },
  },
  "https://content.test/v1/",
);
const date = "2027-01-05";
const now = new Date(`${date}T12:00:00Z`);

const guess = (state: ProgressState, ...codes: string[]) =>
  codes.reduce(
    (s, g) => answerPuzzle(catalog, s, { date, code: "NG", guess: g }, now).state,
    state,
  );

describe("daily puzzle", () => {
  const codes = ["NG", "EG", "KE", "GH", "ZA", "MA", "JP"];

  it("gives everyone the same country for a day, whatever the list order", () => {
    expect(puzzleCountry(codes, date)).toBe(puzzleCountry([...codes].reverse(), date));
    expect(puzzleCountry([], date)).toBeNull();
  });

  it("goes through every country before repeating one", () => {
    const start = Math.ceil(Date.parse("2027-01-01") / 86_400_000 / codes.length) * codes.length;
    const seen = codes.map((_, i) =>
      puzzleCountry(codes, new Date((start + i) * 86_400_000).toISOString().slice(0, 10)),
    );
    expect(new Set(seen).size).toBe(codes.length);
  });

  it("moves from the flag to the map once solved or out of tries", () => {
    const solved = guess(emptyProgress(), "NG");
    expect(puzzleStage(solved.puzzles[date]!)).toBe("map");
    const out = guess(emptyProgress(), "EG", "KE", "GH");
    expect(out.puzzles[date]!.flag).toHaveLength(PUZZLE_TRIES);
    expect(puzzleStage(out.puzzles[date]!)).toBe("map");
    expect(puzzleStage(guess(out, "NG").puzzles[date]!)).toBe("done");
  });

  it("ignores a repeated guess and anything after the end", () => {
    expect(guess(emptyProgress(), "EG", "EG").puzzles[date]!.flag).toEqual(["EG"]);
    const done = guess(emptyProgress(), "NG", "NG");
    expect(guess(done, "KE")).toBe(done);
  });

  it("pays for each step solved and counts for the streak", () => {
    const missed = guess(emptyProgress(), "EG");
    expect(missed.xpTotal).toBe(0);
    expect(missed.streakDays).toBe(1);
    expect(guess(missed, "NG", "NG").xpTotal).toBe(2 * XP_RULES.puzzleStep);
  });

  it("takes a flag's twin for the flag, but not for the place", () => {
    const flag = answerPuzzle(catalog, emptyProgress(), { date, code: "TD", guess: "RO" }, now);
    expect(puzzleStage(flag.state.puzzles[date]!)).toBe("map");
    const place = answerPuzzle(catalog, flag.state, { date, code: "TD", guess: "RO" }, now);
    expect(puzzleStage(place.state.puzzles[date]!)).toBe("map");
  });

  it("shares how it went without saying which country", () => {
    const record = guess(emptyProgress(), "EG", "NG", "KE", "GH", "ZA").puzzles[date]!;
    expect(puzzleShareText(date, record)).toBe(
      `Wandolo daily puzzle ${date}\n🚩 🟥🟩⬜\n🌍 🟥🟥🟥`,
    );
    expect(puzzleStage(newPuzzle("NG"))).toBe("flag");
  });

  it("reads progress saved before there were puzzles", () => {
    const { puzzles: _, ...old } = emptyProgress();
    expect(ProgressStateSchema.parse(old).puzzles).toEqual({});
  });
});
