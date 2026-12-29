import { describe, expect, it } from "vitest";
import { parseCatalog } from "../schemas/catalog";
import { answerTrainer } from "./engine";
import { emptyProgress } from "./state";
import {
  TRAINER_ROUND_SIZE,
  buildTrainerRound,
  isCountryLearned,
  isRightAnswer,
  trainerProgress,
  type TrainerCountry,
  type TrainerKind,
} from "./trainer";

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
const day = (n: number) => new Date(Date.UTC(2027, 0, n, 12));

const pool: TrainerCountry[] = [
  ...["NG", "EG", "KE", "GH", "ZA", "MA"].map((code) => ({
    code,
    continent: "Africa" as const,
  })),
  ...["JP", "CN", "IN", "TH", "VN", "NP"].map((code) => ({
    code,
    continent: "Asia" as const,
  })),
];

const answer = (
  state: ReturnType<typeof emptyProgress>,
  code: string,
  kind: TrainerKind,
  correct: boolean,
  now = day(1),
) => answerTrainer(catalog, state, { code, kind, correct }, now);

describe("buildTrainerRound", () => {
  it("asks about ten different countries", () => {
    const round = buildTrainerRound(pool, emptyProgress(), day(1));
    expect(round).toHaveLength(TRAINER_ROUND_SIZE);
    expect(new Set(round.map((q) => q.code)).size).toBe(TRAINER_ROUND_SIZE);
  });

  it("offers names from the answer’s own continent", () => {
    for (let i = 0; i < 20; i++) {
      for (const q of buildTrainerRound(pool, emptyProgress(), day(1))) {
        if (q.kind !== "flag-to-name") {
          expect(q.options).toEqual([]);
          continue;
        }
        const continentOf = (code: string) =>
          pool.find((c) => c.code === code)!.continent;
        expect(new Set(q.options).size).toBe(4);
        expect(q.options).toContain(q.code);
        expect(new Set(q.options.map(continentOf)).size).toBe(1);
      }
    }
  });

  it("brings a missed one back the same way, even before it is due", () => {
    const { state } = answer(emptyProgress(), "NP", "name-to-map", false);
    for (let i = 0; i < 20; i++) {
      expect(buildTrainerRound(pool, state, day(1))).toContainEqual({
        kind: "name-to-map",
        code: "NP",
        options: [],
      });
    }
  });
});

describe("answerTrainer", () => {
  it("learns a country once it is right all three ways", () => {
    let state = emptyProgress();
    for (const kind of ["flag-to-name", "name-to-map"] as const) {
      state = answer(state, "JP", kind, true).state;
    }
    expect(isCountryLearned(state, "JP")).toBe(false);
    state = answer(state, "JP", "flag-to-map", true).state;
    expect(isCountryLearned(state, "JP")).toBe(true);
    expect(trainerProgress(state, ["JP", "CN"])).toEqual({
      learned: 1,
      missed: 0,
      total: 2,
    });
  });

  it("pays for a new or due answer only, and keeps the streak", () => {
    const first = answer(emptyProgress(), "JP", "flag-to-map", true);
    expect(first.response.xpEarned).toBeGreaterThan(0);
    expect(first.state.streakDays).toBe(1);
    expect(
      answer(first.state, "JP", "flag-to-map", true).response.xpEarned,
    ).toBe(0);
    expect(
      answer(first.state, "JP", "flag-to-map", true, day(5)).response.xpEarned,
    ).toBeGreaterThan(0);
    expect(
      answer(first.state, "CN", "flag-to-map", false).response.xpEarned,
    ).toBe(0);
  });
});

describe("a round after many misses", () => {
  it("still includes the latest one", () => {
    let state = emptyProgress();
    for (const { code } of pool.slice(0, 11)) {
      state = answer(state, code, "name-to-map", false).state;
    }
    state = answer(state, "NP", "name-to-map", false, day(2)).state;
    for (let i = 0; i < 20; i++) {
      expect(buildTrainerRound(pool, state, day(2)).map((q) => q.code)).toContain("NP");
    }
  });
});

describe("isRightAnswer", () => {
  it("accepts a look-alike only when the question shows the flag", () => {
    expect(isRightAnswer("flag-to-map", "ID", "MC")).toBe(true);
    expect(isRightAnswer("flag-to-name", "RO", "TD")).toBe(true);
    expect(isRightAnswer("name-to-map", "ID", "MC")).toBe(false);
    expect(isRightAnswer("flag-to-map", "ID", "TD")).toBe(false);
  });
});
