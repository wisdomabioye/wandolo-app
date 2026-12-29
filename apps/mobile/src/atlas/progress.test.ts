import { describe, expect, it } from "vitest";
import {
  emptyProgress,
  parseCatalog,
  trainerKey,
  TRAINER_KINDS,
} from "@wandolo/shared";
import { countryStates } from "./progress";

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
    atlas: [
      {
        code: "TG",
        name: "Togo",
        continent: "Africa",
        flagUrl: "https://flags.test/tg.svg",
      },
    ],
  },
  "https://content.test/v1/",
);
const record = {
  lastCorrect: true,
  missed: false,
  box: 1,
  dueAt: "2027-01-02T00:00:00.000Z",
};

describe("countryStates", () => {
  it("paints a country without a story from the trainer", () => {
    const progress = emptyProgress();
    expect(countryStates(catalog, progress)).toEqual({});
    progress.trainer[trainerKey("TG", "flag-to-map")] = record;
    expect(countryStates(catalog, progress)).toEqual({ TG: "seen" });
    for (const kind of TRAINER_KINDS)
      progress.trainer[trainerKey("TG", kind)] = record;
    expect(countryStates(catalog, progress)).toEqual({ TG: "mastered" });
  });
});
