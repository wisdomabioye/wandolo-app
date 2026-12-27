import { describe, expect, it } from 'vitest';
import { parseCatalog } from '../schemas/catalog';
import { UNANSWERED_ANSWER } from '../schemas/api/challenge';
import * as game from './engine';
import { decodeCountry, decodeOrder, encodeCountry, encodeOrder } from './answers';
import { reviewQueue, topicMastery } from './mastery';
import { pickDaily, pickChallengeQuestions, isoWeekId } from './picker';
import { emptyProgress, type ProgressState } from './state';
import { exportProgress, parseBackup } from './transfer';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const country = (n: number, code: string, name: string, continent: string) => ({
  id: uuid(n),
  code,
  code3: `${code}X`,
  name,
  officialName: null,
  tagline: null,
  continent,
  region: null,
  capital: null,
  population: null,
  areaKm2: null,
  flagUrl: `https://flags.test/${code}.svg`,
  heroImageUrl: `images/${code}/hero.webp?v=abc`,
  mapImageUrl: null,
  facts: [{ id: 'f', title: 't', content: `${name} fact`, topic: 'history' }],
  culture: null,
  gallery: null,
  whyVisit: null,
  etiquetteTip: null,
  languages: null,
  currencies: null,
  timezones: null,
  difficultyLevel: 1,
  isActive: true,
});

const question = (n: number, countryN: number, difficulty: number) => ({
  id: uuid(100 + n),
  countryId: uuid(countryN),
  slug: `q${n}`,
  type: 'multiple_choice',
  difficulty,
  topic: 'geography',
  status: 'draft',
  question: '?',
  options: ['a', 'b'],
  correctIndex: 1,
  imageUrl: null,
  explanation: null,
  isActive: true,
});

const achievement = (n: number, slug: string, type: string, threshold: number) => ({
  id: uuid(200 + n),
  slug,
  title: slug,
  description: slug,
  iconUrl: null,
  xpReward: 25,
  criteria: { type, threshold },
  category: 'exploration',
  tier: 'bronze',
  isSecret: false,
  sortOrder: n,
});

const raw = {
  schemaVersion: 1,
  contentVersion: 'test',
  countries: [country(1, 'JP', 'Japan', 'Asia'), country(2, 'PE', 'Perú', 'South America')],
  questions: [1, 1, 1, 2, 2, 2, 3, 3, 3, 3].map((d, i) => question(i, 1, d)),
  achievements: [
    achievement(1, 'first_steps', 'countries_explored', 1),
    achievement(2, 'perfect', 'perfect_scores', 1),
    achievement(3, 'from_the_future', 'teleports', 1),
  ],
  paths: [
    {
      id: uuid(300),
      slug: 'tour',
      title: 'Tour',
      description: 'd',
      coverImageUrl: null,
      countryIds: [uuid(1), uuid(2)],
      estimatedMinutes: 5,
      difficulty: 'beginner',
      isPremium: false,
      isActive: true,
      sortOrder: 1,
    },
  ],
  credits: [],
  taxonomy: { topics: [{ slug: 'geography', title: 'Geography' }] },
  collections: [],
  themes: [],
  files: { index: 'index.json', countries: {} },
};

const catalog = parseCatalog(raw, 'https://content.test/v1/');
const day = (n: number) => new Date(Date.UTC(2027, 0, n, 12));

function answer(state: ProgressState, correct: number) {
  const served = game.startChallenge(catalog, state, 'JP');
  return served.questions.map((q, i) => ({
    questionId: q.id,
    answer: i < correct ? 1 : UNANSWERED_ANSWER,
  }));
}

describe('parseCatalog', () => {
  it('resolves relative images against the base and leaves absolute URLs', () => {
    expect(catalog.countries[0]!.heroImageUrl).toBe('https://content.test/v1/images/JP/hero.webp?v=abc');
    expect(catalog.countries[0]!.flagUrl).toBe('https://flags.test/JP.svg');
  });

  it('skips an entry it does not understand instead of failing', () => {
    expect(catalog.achievements.map((a) => a.slug)).toEqual(['first_steps', 'perfect']);
  });

  it('rejects a catalog from another schema version', () => {
    expect(() => parseCatalog({ ...raw, schemaVersion: 2 }, 'x')).toThrow();
  });
});

describe('explore', () => {
  it('awards XP, the achievement and a streak once', () => {
    const first = game.explore(catalog, emptyProgress(), { countryId: 'jp' }, day(1));
    expect(first.response.xpEarned).toBe(35);
    expect(first.response.unlockedAchievements.map((a) => a.slug)).toEqual(['first_steps']);
    expect(first.response.currentStreak).toBe(1);

    const again = game.explore(catalog, first.state, { countryId: 'JP' }, day(1));
    expect(again.response.xpEarned).toBe(0);
    expect(again.response.unlockedAchievements).toEqual([]);
  });

  it('does not mutate the previous state', () => {
    const before = emptyProgress();
    game.explore(catalog, before, { countryId: 'JP' }, day(1));
    expect(before).toEqual(emptyProgress());
  });

  it('awards a path once every country in it is completed', () => {
    const a = game.explore(catalog, emptyProgress(), { countryId: 'JP', completed: true }, day(1));
    expect(a.state.paths).toEqual({});
    const b = game.explore(catalog, a.state, { countryId: 'PE', completed: true }, day(2));
    expect(Object.keys(b.state.paths)).toEqual(['tour']);
    // 10 new + 5 completed + 100 path
    expect(b.response.xpEarned).toBe(115);
    expect(game.listPaths(catalog, b.state).items[0]!.completed).toBe(true);
  });

  it('throws for an unknown country', () => {
    expect(() => game.explore(catalog, emptyProgress(), { countryId: 'ZZ' }, day(1))).toThrow(game.GameError);
  });
});

describe('streak', () => {
  it('grows on consecutive days and reads 0 once a day is missed', () => {
    let state = game.explore(catalog, emptyProgress(), { countryId: 'JP' }, day(1)).state;
    state = game.explore(catalog, state, { countryId: 'JP' }, day(2)).state;
    expect(game.progressStats(catalog, state, day(3)).streakDays).toBe(2);
    expect(game.progressStats(catalog, state, day(4)).streakDays).toBe(0);
  });
});

describe('challenge', () => {
  it('does not expose correct answers when serving questions', () => {
    const served = game.startChallenge(catalog, emptyProgress(), 'JP');
    expect(served.questions).toHaveLength(5);
    expect(served.questions[0]).not.toHaveProperty('correctIndex');
  });

  it('scores, records the attempt and unlocks on a perfect run', () => {
    const state = emptyProgress();
    const out = game.submitChallenge(catalog, state, 'JP', { answers: answer(state, 5), timeSeconds: 90 }, day(1));
    expect(out.response.score).toBe(5);
    expect(out.response.stars).toBe(3);
    expect(out.response.xpEarned).toBe(55);
    expect(out.state.attempts[0]!.xpEarned).toBe(55);
    expect(game.progressStats(catalog, out.state, day(1)).totalTimeExploringMinutes).toBe(1);
    expect(game.recentChallengeResults(catalog, out.state).results).toHaveLength(1);
    expect(game.countryDetail(catalog, game.explore(catalog, out.state, { countryId: 'JP' }, day(1)).state, 'JP').userProgress?.challengeBestScore).toBe(5);
  });

  it('rejects answers for another country', () => {
    const state = emptyProgress();
    expect(() =>
      game.submitChallenge(catalog, state, 'PE', { answers: answer(state, 0), timeSeconds: 1 }, day(1)),
    ).toThrow(game.GameError);
  });

  it('prefers questions not seen recently', () => {
    const pool = catalog.questions;
    const seen = new Set(['q0', 'q3', 'q6', 'q7']);
    const picked = pickChallengeQuestions(pool, seen)!;
    expect(picked.filter((q) => seen.has(q.slug))).toEqual([]);
  });
});

describe('journal', () => {
  it('requires exploring first and pays XP only on the first ever save', () => {
    expect(() => game.toggleJournal(catalog, emptyProgress(), { countryId: 'JP' }, day(1))).toThrow();
    const explored = game.explore(catalog, emptyProgress(), { countryId: 'JP' }, day(1)).state;
    const saved = game.toggleJournal(catalog, explored, { countryId: 'JP', note: 'hi' }, day(1));
    expect(saved.response.xpEarned).toBe(3);
    const removed = game.toggleJournal(catalog, saved.state, { countryId: 'JP', remove: true }, day(2));
    expect(game.listJournal(catalog, removed.state).total).toBe(0);
    const resaved = game.toggleJournal(catalog, removed.state, { countryId: 'JP' }, day(3));
    expect(resaved.response.xpEarned).toBe(0);
  });
});

describe('weekly challenge', () => {
  it('serves the same set all week and allows one attempt', () => {
    // 4 and 10 January 2027 are the Monday and Sunday of one ISO week.
    const monday = game.weeklyChallenge(catalog, emptyProgress(), day(4));
    const sunday = game.weeklyChallenge(catalog, emptyProgress(), day(10));
    expect(sunday.questions).toEqual(monday.questions);

    const answers = monday.questions.map((q) => ({ questionId: q.id, answer: 1 }));
    const out = game.submitWeeklyChallenge(catalog, emptyProgress(), { answers }, day(4));
    expect(out.response.score).toBe(10);
    expect(game.weeklyChallenge(catalog, out.state, day(5)).result?.score).toBe(10);
    expect(() => game.submitWeeklyChallenge(catalog, out.state, { answers }, day(5))).toThrow();
  });

  it('numbers ISO weeks across a year boundary', () => {
    expect(isoWeekId(new Date('2027-01-01T00:00:00Z'))).toBe('2026-W53');
    expect(isoWeekId(new Date('2027-01-04T00:00:00Z'))).toBe('2027-W01');
  });
});

describe('daily', () => {
  it('never runs out and visits every country once per pass', () => {
    const list = ['AA', 'BB', 'CC'].map((code) => ({ code }));
    for (let pass = 0; pass < 40; pass++) {
      const picks = [0, 1, 2].map((i) => pickDaily(list, new Date((pass * 3 + i) * 86_400_000))!.code);
      expect(new Set(picks).size).toBe(3);
    }
  });
});

describe('listCountries', () => {
  it('searches without accents and filters by continent', () => {
    expect(game.listCountries(catalog, { search: 'peru' }).items.map((c) => c.code)).toEqual(['PE']);
    expect(game.listCountries(catalog, { continent: ['Asia'] }).total).toBe(1);
  });
});

describe('backup', () => {
  it('round-trips and rejects anything else', () => {
    const state = game.explore(catalog, emptyProgress(), { countryId: 'JP' }, day(1)).state;
    expect(parseBackup(exportProgress(state, day(1)))).toEqual(state);
    expect(parseBackup('{"app":"other"}')).toBeNull();
    expect(parseBackup('not json')).toBeNull();
  });
});

describe('answer encodings', () => {
  it('match what the content build writes', () => {
    expect(encodeOrder([2, 0, 3, 1])).toBe(141);
    expect(decodeOrder(141, 4)).toEqual([2, 0, 3, 1]);
    expect(encodeCountry('NG')).toBe(344);
    expect(decodeCountry(344)).toBe('NG');
  });
});

describe('levels', () => {
  const harder = parseCatalog(
    { ...raw, questions: [...raw.questions, ...[4, 4, 5].map((d, i) => question(20 + i, 1, d))] },
    'https://content.test/v1',
  );

  it('lists only levels with enough questions, locked until the one before is passed', () => {
    expect(game.countryLevels(catalog, emptyProgress(), 'JP').map((l) => l.level)).toEqual([
      'standard',
    ]);
    expect(game.countryLevels(harder, emptyProgress(), 'JP').map((l) => l.unlocked)).toEqual([
      true,
      false,
    ]);
    expect(() =>
      game.startChallenge(harder, emptyProgress(), 'JP', { level: 'hard' }),
    ).toThrow(game.GameError);
  });

  it('opens Hard after 4 out of 5 and serves only difficulty 3 and 4', () => {
    const passed = game.submitChallenge(
      harder,
      emptyProgress(),
      'JP',
      { timeSeconds: 10, answers: answer(emptyProgress(), 4) },
      day(1),
    ).state;
    const served = game.startChallenge(harder, passed, 'JP', { level: 'hard' });
    expect(served.questions.every((q) => q.difficulty === 3 || q.difficulty === 4)).toBe(true);
  });
});

describe('review and practice', () => {
  const missAll = () =>
    game.submitChallenge(
      catalog,
      emptyProgress(),
      'JP',
      { timeSeconds: 10, answers: answer(emptyProgress(), 0) },
      day(1),
    ).state;

  const play = (state: ProgressState, ref: string, now: Date) => {
    const served = game.startChallenge(catalog, state, ref, { now });
    return game.submitChallenge(
      catalog,
      state,
      ref,
      { timeSeconds: 10, answers: served.questions.map((q) => ({ questionId: q.id, answer: 1 })) },
      now,
    );
  };

  it('brings missed questions back the next day and drops them once learned', () => {
    let state = missAll();
    expect(reviewQueue(catalog, state, day(1))).toHaveLength(0);
    expect(reviewQueue(catalog, state, day(2))).toHaveLength(5);
    for (const d of [2, 5, 12]) state = play(state, 'review', day(d)).state;
    expect(reviewQueue(catalog, state, day(30))).toHaveLength(0);
  });

  it('keeps practice and review out of stars, and pays only for due questions', () => {
    const state = missAll();
    const first = play(state, 'review', day(2));
    expect(first.state.attempts).toEqual(state.attempts);
    expect(first.response.xpEarned).toBe(10);

    const practice = play(emptyProgress(), 'topic-geography', day(1));
    const known = new Set(Object.keys(practice.state.answers));
    expect(known.size).toBe(5);
    expect(topicMastery(catalog, practice.state)[0]).toMatchObject({ known: 5, total: 10 });
    // The next set starts with the five not yet answered.
    const next = game.startChallenge(catalog, practice.state, 'topic-geography');
    expect(next.questions.every((q) => !known.has(q.slug))).toBe(true);
  });

  it('refuses an empty review', () => {
    expect(() => game.startChallenge(catalog, emptyProgress(), 'review')).toThrow(game.GameError);
  });
});

describe('weekly themes', () => {
  it('uses the theme when it can fill the set and falls back when it cannot', () => {
    const themed = (topics: string[]) =>
      parseCatalog({ ...raw, themes: [{ slug: 't', title: 'Themed', topics }] }, 'x');
    expect(game.weeklyChallenge(themed(['geography']), emptyProgress(), day(4)).title).toBe('Themed');
    expect(game.weeklyChallenge(themed(['history']), emptyProgress(), day(4)).title).toBe(
      'World Mix',
    );
  });
});
