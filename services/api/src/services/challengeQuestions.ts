// Shared challenge-question helpers. The public projection (strip the
// server-only `correctIndex`) is used by BOTH the country challenge and the
// weekly challenge, so it lives here rather than being duplicated per route.

import type { ChallengeQuestionPublic } from '@wandolo/shared';
import type { ChallengeQuestion } from '../db/schema/challengeQuestions.js';

/** A DB challenge-question row → the client-safe shape (no `correctIndex`). */
export function toPublicChallengeQuestion(q: ChallengeQuestion): ChallengeQuestionPublic {
  return {
    id: q.id,
    countryId: q.countryId,
    slug: q.slug,
    type: q.type,
    difficulty: q.difficulty,
    question: q.question,
    options: q.options,
    imageUrl: q.imageUrl,
    explanation: q.explanation,
  };
}
