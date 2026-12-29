// Every rule the server used to own, as pure functions of
// (catalog, progress, now). Writers return the next progress state plus the
// response the screens render; nothing is mutated.

import { CONTINENTS } from '../enums/continent';
import type { AchievementsListResponse } from '../schemas/api/achievements';
import {
  CHALLENGE_QUESTION_COUNT,
  CHALLENGE_TIME_LIMIT_SECONDS,
  type ChallengeAnswerResult,
  type ChallengeQuestionPublic,
  type ChallengeResponse,
  type ChallengeSubmitRequest,
  type ChallengeSubmitResponse,
} from '../schemas/api/challenge';
import type { CountriesListResponse, CountryDetailResponse } from '../schemas/api/countries';
import type { CountrySummary } from '../schemas/api/country-summary';
import type { DailyResponse } from '../schemas/api/daily';
import type { PathCountry, PathDetailResponse, PathWithProgress, PathsListResponse } from '../schemas/api/paths';
import {
  JOURNAL_NOTE_MAX,
  RECENT_CHALLENGE_RESULTS_LIMIT,
  type ChallengeResultsResponse,
  type CountriesByContinent,
  type ExploreRequest,
  type ExploreResponse,
  type JournalListResponse,
  type JournalToggleRequest,
  type JournalToggleResponse,
  type ProgressStatsResponse,
} from '../schemas/api/progress';
import {
  WEEKLY_CHALLENGE_QUESTION_COUNT,
  type WeeklyChallengeResponse,
  type WeeklyChallengeResult,
  type WeeklyChallengeSubmitRequest,
  type WeeklyChallengeSubmitResponse,
} from '../schemas/api/weekly-challenge';
import type { Catalog } from '../schemas/catalog';
import type { Achievement } from '../schemas/entities/achievement';
import type { ChallengeQuestion } from '../schemas/entities/challengeQuestion';
import type { Country } from '../schemas/entities/country';
import type { LearningPath } from '../schemas/entities/learningPath';
import type { UserProgress } from '../schemas/entities/userProgress';
import { LEVEL_TABLE, MAX_LEVEL, calculateLevel, levelUpResult } from '../xp/level';
import { XP_RULES, challengeXp, weeklyChallengeXp } from '../xp/rules';
import { MAX_STARS, starsForScore, type StarRating } from '../xp/stars';
import { achievementProgress, isCriteriaMet, type PlayerStats } from './achievements';
import { isDue, recordAnswer, reviewQueue } from './mastery';
import {
  inLevel,
  isoWeekId,
  hashString,
  pickChallengeQuestions,
  pickDaily,
  pickWeekly,
  shuffled,
  utcDateString,
  type ChallengeLevel,
} from './picker';
import type { ChallengeAttempt, CountryProgress, ProgressState } from './state';
import { currentStreakDays, tickStreak } from './streak';
import { isPuzzleHit, newPuzzle, puzzleStage } from './puzzle';
import { trainerKey, type TrainerKind } from './trainer';

export class GameError extends Error {
  constructor(
    readonly code: 'NOT_FOUND' | 'VALIDATION_ERROR',
    message: string,
  ) {
    super(message);
  }
}

export interface Outcome<T> {
  state: ProgressState;
  response: T;
}

/** There are no accounts; response shapes still carry a user id. */
export const LOCAL_USER_ID = '00000000-0000-0000-0000-000000000000';

const HISTORY_DEPTH = 10;

// ─── lookups + derived facts ───────────────────────────────────────────────

/** `ref` is a catalog id or an ISO alpha-2 / alpha-3 code. */
export function findCountry(catalog: Catalog, ref: string): Country {
  const upper = ref.toUpperCase();
  const found = catalog.countries.find(
    (c) => c.isActive && (c.id === ref || c.code === upper || c.code3 === upper),
  );
  if (!found) throw new GameError('NOT_FOUND', `Country '${ref}' not found.`);
  return found;
}

const summary = (c: Country): CountrySummary => ({
  id: c.id,
  code: c.code,
  name: c.name,
  continent: c.continent,
  flagUrl: c.flagUrl,
  heroImageUrl: c.heroImageUrl,
});

function bestScores(state: ProgressState): Map<string, number> {
  const best = new Map<string, number>();
  for (const a of state.attempts) {
    best.set(a.countryCode, Math.max(best.get(a.countryCode) ?? 0, a.score));
  }
  return best;
}

const starsOf = (score: number | undefined): StarRating =>
  starsForScore(score ?? 0, CHALLENGE_QUESTION_COUNT);

export function playerStats(catalog: Catalog, state: ProgressState, now: Date): PlayerStats {
  const codes = Object.keys(state.countries);
  const stars = [...bestScores(state).values()].map(starsOf);
  return {
    countriesExplored: codes.length,
    challengesCompleted: state.attempts.length,
    perfectScores: state.attempts.filter((a) => a.score === a.totalQuestions).length,
    streakDays: currentStreakDays(toDate(state.streakLastDate), state.streakDays, now),
    continentsTouched: [
      ...new Set(
        catalog.countries.filter((c) => state.countries[c.code]).map((c) => c.continent),
      ),
    ],
    totalStars: stars.reduce<number>((sum, s) => sum + s, 0),
    countriesMastered: stars.filter((s) => s === MAX_STARS).length,
  };
}

function toDate(iso: string | null): Date | null {
  return iso ? new Date(iso) : null;
}

function progressRow(country: Country, state: ProgressState): UserProgress | null {
  const p = state.countries[country.code];
  if (!p) return null;
  const attempts = state.attempts.filter((a) => a.countryCode === country.code);
  return {
    id: country.id,
    userId: LOCAL_USER_ID,
    countryId: country.id,
    firstExploredAt: new Date(p.firstExploredAt),
    lastVisitedAt: new Date(p.lastVisitedAt),
    completed: p.completed,
    challengeAttempted: attempts.length > 0,
    challengeBestScore: attempts.length ? Math.max(...attempts.map((a) => a.score)) : null,
    challengeAttempts: attempts.length,
    lastChallengeAt: toDate(attempts.at(-1)?.completedAt ?? null),
    savedToJournal: p.savedToJournal,
    journalNote: p.journalNote,
    journalSavedAt: toDate(p.journalSavedAt),
    updatedAt: new Date(p.lastVisitedAt),
  };
}

/** Unlock whatever the new state satisfies and credit its XP. */
function unlock(
  catalog: Catalog,
  state: ProgressState,
  now: Date,
): { state: ProgressState; unlocked: Achievement[] } {
  const stats = playerStats(catalog, state, now);
  const unlocked = catalog.achievements.filter(
    (a) => !state.achievements[a.slug] && isCriteriaMet(a, stats),
  );
  if (unlocked.length === 0) return { state, unlocked };
  const at = now.toISOString();
  return {
    unlocked,
    state: {
      ...state,
      xpTotal: state.xpTotal + unlocked.reduce((sum, a) => sum + a.xpReward, 0),
      achievements: {
        ...state.achievements,
        ...Object.fromEntries(unlocked.map((a) => [a.slug, at])),
      },
    },
  };
}

function withStreak(state: ProgressState, now: Date) {
  const streak = tickStreak(toDate(state.streakLastDate), state.streakDays, now);
  return {
    ticked: streak.ticked,
    state: {
      ...state,
      streakDays: streak.streakDays,
      streakLastDate: streak.streakLastDate.toISOString(),
    },
  };
}

// ─── countries + daily ─────────────────────────────────────────────────────

/** A name as searched: without case or accents, and with plain apostrophes
 *  for the curly ones some keyboards type. */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[‘’]/g, "'")
    .toLowerCase();

export function listCountries(
  catalog: Catalog,
  query: { continent?: readonly string[]; search?: string; page?: number; limit?: number },
): CountriesListResponse {
  const { continent = [], search, page = 1, limit = 50 } = query;
  const needle = search ? fold(search) : '';
  const all = catalog.countries
    .filter((c) => c.isActive)
    .filter((c) => continent.length === 0 || continent.includes(c.continent))
    .filter((c) => !needle || fold(c.name).includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name));
  const offset = (page - 1) * limit;
  const items = all.slice(offset, offset + limit);
  return { items, total: all.length, page, limit, hasMore: offset + items.length < all.length };
}

export function countryDetail(
  catalog: Catalog,
  state: ProgressState,
  ref: string,
): CountryDetailResponse {
  const country = findCountry(catalog, ref);
  return { country, userProgress: progressRow(country, state) };
}

export function dailyDiscovery(catalog: Catalog, state: ProgressState, now: Date): DailyResponse {
  const country = pickDaily(
    catalog.countries.filter((c) => c.isActive),
    now,
  );
  if (!country) throw new GameError('NOT_FOUND', 'No countries available yet.');
  return {
    date: utcDateString(now),
    country,
    headline: null,
    previewFact: country.facts?.[0]?.content ?? `Discover ${country.name}.`,
    userExplored: Boolean(state.countries[country.code]),
  };
}

// ─── explore + journal ─────────────────────────────────────────────────────

/** Award each learning path whose countries are now all completed. */
function completePaths(catalog: Catalog, state: ProgressState, now: Date): ProgressState {
  let next = state;
  for (const path of catalog.paths) {
    if (!path.isActive || next.paths[path.slug]) continue;
    const { done, total } = pathCompletion(catalog, next, path);
    if (total === 0 || done < total) continue;
    next = {
      ...next,
      xpTotal: next.xpTotal + XP_RULES.completeLearningPath,
      paths: { ...next.paths, [path.slug]: now.toISOString() },
    };
  }
  return next;
}

export function explore(
  catalog: Catalog,
  state: ProgressState,
  request: ExploreRequest,
  now: Date,
): Outcome<ExploreResponse> {
  const country = findCountry(catalog, request.countryId);
  const existing = state.countries[country.code];
  const completedNow = Boolean(request.completed && !existing?.completed);
  const at = now.toISOString();

  const entry: CountryProgress = existing
    ? { ...existing, lastVisitedAt: at, completed: existing.completed || completedNow }
    : {
        firstExploredAt: at,
        lastVisitedAt: at,
        completed: completedNow,
        savedToJournal: false,
        journalNote: null,
        journalSavedAt: null,
      };

  const baseXp =
    (existing ? 0 : XP_RULES.exploreNewCountry) +
    (completedNow ? XP_RULES.completeCountryProfile : 0);

  const streak = withStreak(state, now);
  const { state: unlockedState, unlocked } = unlock(
    catalog,
    {
      ...streak.state,
      xpTotal: state.xpTotal + baseXp,
      countries: { ...state.countries, [country.code]: entry },
    },
    now,
  );
  const next = completedNow ? completePaths(catalog, unlockedState, now) : unlockedState;
  const { leveledUp, newLevel } = levelUpResult(state.xpTotal, next.xpTotal);

  return {
    state: next,
    response: {
      xpEarned: next.xpTotal - state.xpTotal,
      newXpTotal: next.xpTotal,
      newLevel,
      leveledUp,
      streakUpdated: streak.ticked,
      currentStreak: next.streakDays,
      unlockedAchievements: unlocked,
      progress: progressRow(country, next)!,
      dailyExplorationsRemaining: null,
    },
  };
}

export function toggleJournal(
  catalog: Catalog,
  state: ProgressState,
  request: JournalToggleRequest,
  now: Date,
): Outcome<JournalToggleResponse> {
  const country = findCountry(catalog, request.countryId);
  const existing = state.countries[country.code];
  if (!existing) {
    throw new GameError('VALIDATION_ERROR', 'Explore the country before saving it to your journal.');
  }
  if (request.note && request.note.length > JOURNAL_NOTE_MAX) {
    throw new GameError('VALIDATION_ERROR', `Notes are limited to ${JOURNAL_NOTE_MAX} characters.`);
  }

  const entry: CountryProgress = request.remove
    ? { ...existing, savedToJournal: false, journalNote: null }
    : {
        ...existing,
        savedToJournal: true,
        journalNote: request.note === undefined ? existing.journalNote : request.note,
        journalSavedAt: existing.journalSavedAt ?? now.toISOString(),
      };
  // XP only the first time a country is ever saved.
  const xpEarned = !request.remove && !existing.journalSavedAt ? XP_RULES.saveToJournal : 0;
  const next = {
    ...state,
    xpTotal: state.xpTotal + xpEarned,
    countries: { ...state.countries, [country.code]: entry },
  };
  const { leveledUp, newLevel } = levelUpResult(state.xpTotal, next.xpTotal);
  return {
    state: next,
    response: {
      progress: progressRow(country, next)!,
      xpEarned,
      newXpTotal: next.xpTotal,
      newLevel,
      leveledUp,
    },
  };
}

export function listJournal(
  catalog: Catalog,
  state: ProgressState,
  query: { page?: number; limit?: number } = {},
): JournalListResponse {
  const { page = 1, limit = 50 } = query;
  const all = catalog.countries
    .filter((c) => state.countries[c.code]?.savedToJournal)
    .sort((a, b) =>
      state.countries[b.code]!.journalSavedAt!.localeCompare(state.countries[a.code]!.journalSavedAt!),
    );
  const offset = (page - 1) * limit;
  const items = all
    .slice(offset, offset + limit)
    .map((c) => ({ progress: progressRow(c, state)!, country: summary(c) }));
  return { items, total: all.length, page, limit, hasMore: offset + items.length < all.length };
}

export function progressStats(
  catalog: Catalog,
  state: ProgressState,
  now: Date,
): ProgressStatsResponse {
  const stats = playerStats(catalog, state, now);
  const byContinent = Object.fromEntries(CONTINENTS.map((c) => [c, 0])) as CountriesByContinent;
  for (const c of catalog.countries) {
    if (state.countries[c.code]) byContinent[c.continent] += 1;
  }
  const level = calculateLevel(state.xpTotal);
  const next = level >= MAX_LEVEL ? undefined : LEVEL_TABLE[level];
  const attempts = state.attempts;
  return {
    xpTotal: state.xpTotal,
    level,
    xpToNextLevel: next ? Math.max(0, next.cumulativeXp - state.xpTotal) : 0,
    streakDays: stats.streakDays,
    countriesExplored: stats.countriesExplored,
    countriesByContinent: byContinent,
    challengesCompleted: stats.challengesCompleted,
    perfectScoresCount: stats.perfectScores,
    averageChallengeScore: attempts.length
      ? attempts.reduce((sum, a) => sum + a.score / a.totalQuestions, 0) / attempts.length
      : 0,
    totalTimeExploringMinutes: Math.floor(
      attempts.reduce((sum, a) => sum + a.timeSeconds, 0) / 60,
    ),
  };
}

export function listAchievements(
  catalog: Catalog,
  state: ProgressState,
  now: Date,
): AchievementsListResponse {
  const stats = playerStats(catalog, state, now);
  return {
    items: [...catalog.achievements]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((a) => {
        const unlockedAt = toDate(state.achievements[a.slug] ?? null);
        const unlocked = unlockedAt !== null;
        return { ...a, unlocked, unlockedAt, progress: achievementProgress(a, stats, unlocked) };
      }),
  };
}

// ─── country challenge ─────────────────────────────────────────────────────

/** `correctIndex` stays out of what the question screen holds. */
function toPublic({
  correctIndex: _correct,
  isActive: _active,
  createdAt: _created,
  status: _status,
  source: _source,
  factId: _fact,
  tags: _tags,
  ...question
}: ChallengeQuestion): ChallengeQuestionPublic {
  return question;
}

const LEVELS: ReadonlyArray<{ level: ChallengeLevel; title: string }> = [
  { level: 'standard', title: 'Standard' },
  { level: 'hard', title: 'Hard' },
  { level: 'expert', title: 'Expert' },
];
/** Score needed at one level to open the next. */
export const UNLOCK_SCORE = 4;

export interface LevelStatus {
  level: ChallengeLevel;
  title: string;
  unlocked: boolean;
  bestScore: number | null;
}

/** The levels a country has enough questions for. */
export function countryLevels(catalog: Catalog, state: ProgressState, ref: string): LevelStatus[] {
  const country = findCountry(catalog, ref);
  const pool = catalog.questions.filter((q) => q.countryId === country.id && q.isActive);
  const scores = (level: ChallengeLevel) =>
    state.attempts
      .filter((a) => a.countryCode === country.code && a.level === level)
      .map((a) => a.score);
  return LEVELS.flatMap(({ level, title }, i) => {
    if (pool.filter((q) => inLevel(q.difficulty, level)).length < CHALLENGE_QUESTION_COUNT) {
      return [];
    }
    const previous = LEVELS[i - 1]?.level;
    const unlocked = !previous || scores(previous).some((s) => s >= UNLOCK_SCORE);
    const mine = scores(level);
    return [{ level, title, unlocked, bestScore: mine.length ? Math.max(...mine) : null }];
  });
}

// A session is what one run of the question screens covers: a country, the
// review queue, or practice on one topic across every country.

export const REVIEW_SESSION = 'review';
export const topicSession = (topic: string): string => `topic-${topic}`;

/** Practice and review aren't tied to a country page. */
export const isPracticeSession = (ref: string): boolean =>
  ref === REVIEW_SESSION || ref.startsWith('topic-');

export type Session =
  | { kind: 'country'; country: Country }
  | { kind: 'review' }
  | { kind: 'topic'; topic: string; title: string };

export function findSession(catalog: Catalog, ref: string): Session {
  if (ref === REVIEW_SESSION) return { kind: 'review' };
  if (ref.startsWith('topic-')) {
    const topic = catalog.taxonomy.topics.find((t) => topicSession(t.slug) === ref);
    if (!topic) throw new GameError('NOT_FOUND', 'Unknown topic.');
    return { kind: 'topic', topic: topic.slug, title: topic.title };
  }
  return { kind: 'country', country: findCountry(catalog, ref) };
}

export function startChallenge(
  catalog: Catalog,
  state: ProgressState,
  ref: string,
  options: { level?: ChallengeLevel; now?: Date; random?: () => number } = {},
): ChallengeResponse {
  const { level = 'standard', now = new Date(), random = Math.random } = options;
  const session = findSession(catalog, ref);
  const respond = (countryId: string, countryName: string, picked: ChallengeQuestion[]) => ({
    countryId,
    countryName,
    questions: picked.map(toPublic),
    timeLimit: CHALLENGE_TIME_LIMIT_SECONDS as typeof CHALLENGE_TIME_LIMIT_SECONDS,
  });

  if (session.kind === 'review') {
    const due = reviewQueue(catalog, state, now).slice(0, CHALLENGE_QUESTION_COUNT);
    if (due.length === 0) throw new GameError('NOT_FOUND', 'Nothing to review right now.');
    return respond(LOCAL_USER_ID, 'Review', due);
  }

  if (session.kind === 'topic') {
    const pool = catalog.questions.filter((q) => q.isActive && q.topic === session.topic);
    // Unanswered first, then the ones last answered wrong, then the rest.
    const rank = (q: ChallengeQuestion) => {
      const r = state.answers[q.slug];
      return !r ? 0 : r.lastCorrect ? 2 : 1;
    };
    const picked = shuffled(pool, random)
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, CHALLENGE_QUESTION_COUNT);
    if (picked.length === 0) throw new GameError('NOT_FOUND', 'No questions on this topic yet.');
    return respond(LOCAL_USER_ID, `${session.title} practice`, picked);
  }

  const { country } = session;
  if (!countryLevels(catalog, state, country.code).some((l) => l.level === level && l.unlocked)) {
    throw new GameError('NOT_FOUND', 'No challenge available at this level yet.');
  }
  const pool = catalog.questions.filter((q) => q.countryId === country.id && q.isActive);
  const seen = new Set(
    state.attempts
      .filter((a) => a.countryCode === country.code)
      .slice(-HISTORY_DEPTH)
      .flatMap((a) => a.questionSlugs),
  );
  const picked = pickChallengeQuestions(pool, seen, random, level);
  if (!picked) throw new GameError('NOT_FOUND', 'No challenge available for this country yet.');
  return respond(country.id, country.name, picked);
}

function score(
  catalog: Catalog,
  answers: ReadonlyArray<{ questionId: string; answer: number }>,
): { results: ChallengeAnswerResult[]; questions: ChallengeQuestion[]; score: number } {
  const byId = new Map(catalog.questions.map((q) => [q.id, q]));
  const questions = answers.map((a) => {
    const q = byId.get(a.questionId);
    if (!q) throw new GameError('VALIDATION_ERROR', 'One or more questions are unknown.');
    return q;
  });
  const results = answers.map((a, i) => ({
    questionId: a.questionId,
    correct: questions[i]!.correctIndex === a.answer,
    correctAnswer: questions[i]!.correctIndex,
  }));
  return { results, questions, score: results.filter((r) => r.correct).length };
}

function recorded(
  state: ProgressState,
  scored: ReturnType<typeof score>,
  now: Date,
): ProgressState['answers'] {
  const answers = { ...state.answers };
  scored.questions.forEach((q, i) => {
    answers[q.slug] = recordAnswer(answers[q.slug], scored.results[i]!.correct, now);
  });
  return answers;
}

export function submitChallenge(
  catalog: Catalog,
  state: ProgressState,
  ref: string,
  request: ChallengeSubmitRequest & { level?: ChallengeLevel },
  now: Date,
): Outcome<ChallengeSubmitResponse> {
  const session = findSession(catalog, ref);
  const scored = score(catalog, request.answers);
  const total = scored.questions.length;
  const matches =
    session.kind === 'country'
      ? total === CHALLENGE_QUESTION_COUNT &&
        scored.questions.every((q) => q.countryId === session.country.id)
      : session.kind === 'topic'
        ? scored.questions.every((q) => q.topic === session.topic)
        : total > 0;
  if (!matches) {
    throw new GameError('VALIDATION_ERROR', "Answers don't match this challenge.");
  }

  // Only country challenges count towards stars and achievements. Practice and
  // review pay per question, and only for ones that were due, so replaying the
  // same set earns nothing.
  const baseXp =
    session.kind === 'country'
      ? challengeXp(scored.score)
      : XP_RULES.practiceCorrect *
        scored.questions.filter((q, i) => {
          const before = state.answers[q.slug];
          return scored.results[i]!.correct && (!before || isDue(before, now));
        }).length;
  const attempt: ChallengeAttempt | null =
    session.kind === 'country'
      ? {
          countryCode: session.country.code,
          score: scored.score,
          totalQuestions: total,
          timeSeconds: request.timeSeconds,
          xpEarned: baseXp,
          completedAt: now.toISOString(),
          questionSlugs: scored.questions.map((q) => q.slug),
          level: request.level ?? 'standard',
        }
      : null;

  const streak = withStreak(state, now);
  const { state: unlockedState, unlocked } = unlock(
    catalog,
    {
      ...streak.state,
      xpTotal: state.xpTotal + baseXp,
      attempts: attempt ? [...state.attempts, attempt] : state.attempts,
      answers: recorded(state, scored, now),
    },
    now,
  );
  const xpEarned = unlockedState.xpTotal - state.xpTotal;
  const next = {
    ...unlockedState,
    attempts: attempt ? [...state.attempts, { ...attempt, xpEarned }] : state.attempts,
  };
  const { leveledUp, newLevel } = levelUpResult(state.xpTotal, next.xpTotal);

  return {
    state: next,
    response: {
      score: scored.score,
      totalQuestions: total,
      stars: starsForScore(scored.score, total),
      xpEarned,
      newXpTotal: next.xpTotal,
      newLevel,
      leveledUp,
      unlockedAchievements: unlocked,
      results: scored.results,
    },
  };
}

export function recentChallengeResults(
  catalog: Catalog,
  state: ProgressState,
): ChallengeResultsResponse {
  const results = state.attempts
    .map((a, i) => ({ a, i }))
    .reverse()
    .flatMap(({ a, i }) => {
      const country = catalog.countries.find((c) => c.code === a.countryCode);
      if (!country) return [];
      return [
        {
          // Positional, so stable as attempts are only ever appended.
          id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
          country: summary(country),
          score: a.score,
          totalQuestions: a.totalQuestions,
          timeSeconds: a.timeSeconds,
          xpEarned: a.xpEarned,
          completedAt: a.completedAt,
        },
      ];
    });
  return { results: results.slice(0, RECENT_CHALLENGE_RESULTS_LIMIT) };
}

// ─── weekly challenge ──────────────────────────────────────────────────────

/** This week's theme and questions. A theme too thin to fill the set falls back
 *  to every question. */
function weeklySet(catalog: Catalog, weekId: string) {
  const active = catalog.questions.filter((q) => q.isActive);
  const themes = [...catalog.themes].sort((a, b) => a.slug.localeCompare(b.slug));
  const theme = themes.length ? themes[hashString(`theme:${weekId}`) % themes.length] : undefined;
  const themed = active.filter(
    (q) =>
      (!theme?.topics || theme.topics.includes(q.topic)) &&
      (!theme?.types || theme.types.includes(q.type)) &&
      (!theme?.tags || theme.tags.some((t) => q.tags.includes(t))),
  );
  const fits = themed.length >= WEEKLY_CHALLENGE_QUESTION_COUNT;
  return {
    title: fits && theme ? theme.title : 'World Mix',
    questions: pickWeekly(fits ? themed : active, weekId, WEEKLY_CHALLENGE_QUESTION_COUNT),
  };
}

function weeklyResult(state: ProgressState, weekId: string): WeeklyChallengeResult | null {
  const w = state.weekly[weekId];
  return w ? { weekId, ...w, stars: starsForScore(w.score, w.totalQuestions) } : null;
}

export function weeklyChallenge(
  catalog: Catalog,
  state: ProgressState,
  now: Date,
): WeeklyChallengeResponse {
  const weekId = isoWeekId(now);
  const set = weeklySet(catalog, weekId);
  return {
    weekId,
    title: set.title,
    questions: set.questions.map(toPublic),
    result: weeklyResult(state, weekId),
  };
}

export function submitWeeklyChallenge(
  catalog: Catalog,
  state: ProgressState,
  request: WeeklyChallengeSubmitRequest,
  now: Date,
): Outcome<WeeklyChallengeSubmitResponse> {
  const weekId = isoWeekId(now);
  if (state.weekly[weekId]) {
    throw new GameError('VALIDATION_ERROR', "You've already done this week's challenge.");
  }
  const served = new Set(weeklySet(catalog, weekId).questions.map((q) => q.id));
  const submitted = new Set(request.answers.map((a) => a.questionId));
  if (submitted.size !== served.size || [...served].some((id) => !submitted.has(id))) {
    throw new GameError('VALIDATION_ERROR', "Submitted questions don't match this week's set.");
  }

  const scored = score(catalog, request.answers);
  const totalQuestions = scored.questions.length;
  const xpEarned = weeklyChallengeXp(scored.score);
  const next: ProgressState = {
    ...state,
    xpTotal: state.xpTotal + xpEarned,
    answers: recorded(state, scored, now),
    weekly: {
      ...state.weekly,
      [weekId]: { score: scored.score, totalQuestions, xpEarned, completedAt: now.toISOString() },
    },
  };
  const { leveledUp, newLevel } = levelUpResult(state.xpTotal, next.xpTotal);
  return {
    state: next,
    response: {
      score: scored.score,
      totalQuestions,
      stars: starsForScore(scored.score, totalQuestions),
      xpEarned,
      newXpTotal: next.xpTotal,
      newLevel,
      leveledUp,
      results: scored.results,
    },
  };
}

// ─── learning paths ────────────────────────────────────────────────────────

function pathCountries(catalog: Catalog, path: LearningPath): Country[] {
  const byId = new Map(catalog.countries.map((c) => [c.id, c]));
  return path.countryIds.flatMap((id) => byId.get(id) ?? []);
}

function pathCompletion(catalog: Catalog, state: ProgressState, path: LearningPath) {
  const countries = pathCountries(catalog, path);
  return {
    done: countries.filter((c) => state.countries[c.code]?.completed).length,
    total: countries.length,
  };
}

function withPathProgress(
  catalog: Catalog,
  state: ProgressState,
  path: LearningPath,
): PathWithProgress {
  const { done, total } = pathCompletion(catalog, state, path);
  const best = bestScores(state);
  return {
    ...path,
    progress: total === 0 ? 0 : Math.floor((done / total) * 100),
    completed: total > 0 && done === total,
    // There is no paid tier, so nothing is gated.
    locked: false,
    starsEarned: pathCountries(catalog, path).reduce<number>(
      (sum, c) => sum + starsOf(best.get(c.code)),
      0,
    ),
    starsPossible: total * MAX_STARS,
  };
}

export function listPaths(catalog: Catalog, state: ProgressState): PathsListResponse {
  return {
    items: catalog.paths
      .filter((p) => p.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((p) => withPathProgress(catalog, state, p)),
  };
}

export function pathDetail(
  catalog: Catalog,
  state: ProgressState,
  ref: string,
): PathDetailResponse {
  const path = catalog.paths.find((p) => p.isActive && (p.id === ref || p.slug === ref));
  if (!path) throw new GameError('NOT_FOUND', `Path '${ref}' not found.`);
  const best = bestScores(state);
  const countries: PathCountry[] = pathCountries(catalog, path).map((c) => ({
    ...summary(c),
    explored: Boolean(state.countries[c.code]),
    completed: state.countries[c.code]?.completed ?? false,
    stars: starsOf(best.get(c.code)),
  }));
  return { path: withPathProgress(catalog, state, path), countries };
}

// ─── rewards ───────────────────────────────────────────────────────────────

export interface RewardResponse {
  xpEarned: number;
  newLevel: number;
  leveledUp: boolean;
  unlockedAchievements: Achievement[];
}

/** An answer's effect: what it changed and the XP it earned, plus the day's
 *  streak and whatever that unlocks. */
function reward(
  catalog: Catalog,
  state: ProgressState,
  change: Partial<ProgressState>,
  earned: number,
  now: Date,
): Outcome<RewardResponse> {
  const streak = withStreak(state, now);
  const { state: next, unlocked } = unlock(
    catalog,
    { ...streak.state, ...change, xpTotal: state.xpTotal + earned },
    now,
  );
  const { leveledUp, newLevel } = levelUpResult(state.xpTotal, next.xpTotal);
  return {
    state: next,
    response: {
      xpEarned: next.xpTotal - state.xpTotal,
      newLevel,
      leveledUp,
      unlockedAchievements: unlocked,
    },
  };
}

// ─── flag and map trainer ──────────────────────────────────────────────────

/** Saved answer by answer, so leaving a round loses nothing. */
export function answerTrainer(
  catalog: Catalog,
  state: ProgressState,
  { code, kind, correct }: { code: string; kind: TrainerKind; correct: boolean },
  now: Date,
): Outcome<RewardResponse> {
  const key = trainerKey(code, kind);
  const before = state.trainer[key];
  const earned = correct && (!before || isDue(before, now)) ? XP_RULES.practiceCorrect : 0;
  const trainer = { ...state.trainer, [key]: recordAnswer(before, correct, now) };
  return reward(catalog, state, { trainer }, earned, now);
}

// ─── daily puzzle ──────────────────────────────────────────────────────────

/** One guess at the puzzle of `date`, for whichever step it is up to. A guess
 *  already made, or made after the end, changes nothing. */
export function answerPuzzle(
  catalog: Catalog,
  state: ProgressState,
  { date, code, guess }: { date: string; code: string; guess: string },
  now: Date,
): Outcome<RewardResponse> {
  const before = state.puzzles[date] ?? newPuzzle(code);
  const step = puzzleStage(before);
  if (step === 'done' || before[step].includes(guess)) {
    const { newLevel } = levelUpResult(state.xpTotal, state.xpTotal);
    return {
      state,
      response: { xpEarned: 0, newLevel, leveledUp: false, unlockedAchievements: [] },
    };
  }
  const record = { ...before, [step]: [...before[step], guess] };
  const earned = isPuzzleHit(step, record.code, guess) ? XP_RULES.puzzleStep : 0;
  return reward(catalog, state, { puzzles: { ...state.puzzles, [date]: record } }, earned, now);
}
