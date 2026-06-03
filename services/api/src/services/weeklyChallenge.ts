// Weekly challenge service (Phase W). Questions are picked DETERMINISTICALLY per
// ISO week from the active bank, so the server re-derives the exact set to both
// serve and score (the submitted ids must match — that's the anti-cheat, no
// cache needed). One scoring attempt per user per week (UNIQUE constraint).

import { and, eq, sql } from 'drizzle-orm';
import {
  WEEKLY_CHALLENGE_QUESTION_COUNT,
  calculateLevel,
  levelUpResult,
  starsForScore,
  weeklyChallengeXp,
  type ChallengeAnswerResult,
  type WeeklyChallengeResponse,
  type WeeklyChallengeResult,
  type WeeklyChallengeSubmitResponse,
} from '@wandolo/shared';
import { db } from '../db/client.js';
import { isUniqueViolation } from '../db/pgErrors.js';
import { challengeQuestions, type ChallengeQuestion } from '../db/schema/challengeQuestions.js';
import { users } from '../db/schema/users.js';
import {
  weeklyChallengeResults,
  type WeeklyChallengeResultRow,
} from '../db/schema/weeklyChallengeResults.js';
import { AppError } from '../plugins/errorHandler.js';
import { toPublicChallengeQuestion } from './challengeQuestions.js';
import { leagueWeekId } from './leagues.js';

type Database = ReturnType<typeof db>;

/** The current ISO week's deterministic question set (full rows, with the
 *  server-only `correctIndex`). Restricted to ACTIVE questions (so a retired
 *  question can't be served/scored — matching the country challenge), ordered by
 *  a hash of (question id, week id) so it's the same for everyone that week and
 *  re-derivable for scoring. */
export async function selectWeeklyQuestions(
  database: Database,
  weekId: string,
): Promise<ChallengeQuestion[]> {
  return database
    .select()
    .from(challengeQuestions)
    .where(eq(challengeQuestions.isActive, true))
    .orderBy(sql`md5(${challengeQuestions.id}::text || ${weekId})`)
    .limit(WEEKLY_CHALLENGE_QUESTION_COUNT);
}

function toResult(row: WeeklyChallengeResultRow): WeeklyChallengeResult {
  return {
    weekId: row.weekId,
    score: row.score,
    totalQuestions: row.totalQuestions,
    stars: starsForScore(row.score, row.totalQuestions),
    xpEarned: row.xpEarned,
    completedAt: row.completedAt.toISOString(),
  };
}

async function existingResult(
  database: Database,
  userId: string,
  weekId: string,
): Promise<WeeklyChallengeResultRow | undefined> {
  const [row] = await database
    .select()
    .from(weeklyChallengeResults)
    .where(
      and(eq(weeklyChallengeResults.userId, userId), eq(weeklyChallengeResults.weekId, weekId)),
    )
    .limit(1);
  return row;
}

export async function getWeeklyChallenge(
  database: Database,
  userId: string,
): Promise<WeeklyChallengeResponse> {
  const weekId = leagueWeekId();
  const [questions, existing] = await Promise.all([
    selectWeeklyQuestions(database, weekId),
    existingResult(database, userId, weekId),
  ]);
  return {
    weekId,
    questions: questions.map(toPublicChallengeQuestion),
    result: existing ? toResult(existing) : null,
  };
}

/** Score + record this week's attempt. Returns the response plus the XP delta +
 *  week id so the route can feed leagues/leaderboard (their concern, not this
 *  service's). Throws if already completed this week. */
export async function submitWeeklyChallenge(
  database: Database,
  userId: string,
  answers: ReadonlyArray<{ questionId: string; answer: number }>,
): Promise<{ response: WeeklyChallengeSubmitResponse; xpDelta: number; weekId: string }> {
  const weekId = leagueWeekId();
  // The once-per-week rule is enforced by UNIQUE(user, week) on insert below
  // (its 23505 → a friendly error) — a single source of truth, no pre-check race.
  const questions = await selectWeeklyQuestions(database, weekId);
  const submittedIds = new Set(answers.map((a) => a.questionId));
  if (submittedIds.size !== questions.length || questions.some((q) => !submittedIds.has(q.id))) {
    throw new AppError('VALIDATION_ERROR', "Submitted questions don't match this week's set.");
  }

  const answerById = new Map(answers.map((a) => [a.questionId, a.answer]));
  const results: ChallengeAnswerResult[] = questions.map((q) => {
    // The anti-cheat check above guarantees every served question has an answer;
    // a `number | undefined` comparison still scores a stray miss as incorrect
    // (`undefined === correctIndex` is false), so no sentinel fallback is needed.
    const chosen = answerById.get(q.id);
    return { questionId: q.id, correct: chosen === q.correctIndex, correctAnswer: q.correctIndex };
  });
  const score = results.filter((r) => r.correct).length;
  const xpEarned = weeklyChallengeXp(score);
  const stars = starsForScore(score, questions.length);

  const [user] = await database
    .select({ xpTotal: users.xpTotal })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) throw new AppError('AUTH_REQUIRED', 'User no longer exists.');
  const newXpTotal = user.xpTotal + xpEarned;
  const { leveledUp, newLevel } = levelUpResult(user.xpTotal, newXpTotal);

  try {
    await database.transaction(async (tx) => {
      await tx
        .insert(weeklyChallengeResults)
        .values({ userId, weekId, score, totalQuestions: questions.length, xpEarned });
      await tx
        .update(users)
        .set({ xpTotal: newXpTotal, level: calculateLevel(newXpTotal) })
        .where(eq(users.id, userId));
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AppError('VALIDATION_ERROR', "You've already done this week's challenge.");
    }
    throw err;
  }

  const response: WeeklyChallengeSubmitResponse = {
    score,
    totalQuestions: questions.length,
    stars,
    xpEarned,
    newXpTotal,
    newLevel,
    leveledUp,
    results,
  };
  return { response, xpDelta: xpEarned, weekId };
}
