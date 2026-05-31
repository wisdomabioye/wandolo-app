import { beforeEach, describe, expect, it } from 'vitest';
import type { ChallengeQuestionPublic } from '@wandolo/shared';
import {
  UNANSWERED,
  sanitizeAnswersForSubmit,
  sessionElapsedSeconds,
  useChallengeStore,
} from './challenge';

function fakeQuestion(i: number): ChallengeQuestionPublic {
  return {
    id: `q-${i}`,
    countryId: 'c1',
    slug: `q-${i}`,
    type: 'multiple_choice',
    difficulty: 1,
    question: `Q${i}?`,
    options: ['a', 'b', 'c', 'd'],
    imageUrl: null,
    explanation: null,
  };
}

beforeEach(() => {
  useChallengeStore.getState().clear();
});

describe('useChallengeStore', () => {
  it('initial state is empty', () => {
    const s = useChallengeStore.getState();
    expect(s.countryRef).toBeNull();
    expect(s.questions).toEqual([]);
    expect(s.answers).toEqual([]);
    expect(s.startedAt).toBeNull();
  });

  it('start() seeds questions and a parallel-length UNANSWERED array', () => {
    const questions = [fakeQuestion(0), fakeQuestion(1), fakeQuestion(2)];
    useChallengeStore.getState().start({
      countryRef: 'BR',
      countryName: 'Brazil',
      questions,
    });
    const s = useChallengeStore.getState();
    expect(s.countryRef).toBe('BR');
    expect(s.countryName).toBe('Brazil');
    expect(s.questions).toEqual(questions);
    expect(s.answers).toEqual([UNANSWERED, UNANSWERED, UNANSWERED]);
    expect(s.startedAt).toBeNull();
  });

  it('start() resets a prior in-flight session', () => {
    useChallengeStore.getState().start({
      countryRef: 'BR',
      countryName: 'Brazil',
      questions: [fakeQuestion(0)],
    });
    useChallengeStore.getState().answerQuestion(0, 2);
    useChallengeStore.getState().markStarted(1000);
    useChallengeStore.getState().start({
      countryRef: 'JP',
      countryName: 'Japan',
      questions: [fakeQuestion(0), fakeQuestion(1)],
    });
    const s = useChallengeStore.getState();
    expect(s.countryRef).toBe('JP');
    expect(s.answers).toEqual([UNANSWERED, UNANSWERED]);
    expect(s.startedAt).toBeNull();
  });

  it('answerQuestion() records the pick at the right index', () => {
    useChallengeStore.getState().start({
      countryRef: 'BR',
      countryName: 'Brazil',
      questions: [fakeQuestion(0), fakeQuestion(1)],
    });
    useChallengeStore.getState().answerQuestion(1, 3);
    expect(useChallengeStore.getState().answers).toEqual([UNANSWERED, 3]);
  });

  it('answerQuestion() is a no-op for out-of-range indices', () => {
    useChallengeStore.getState().start({
      countryRef: 'BR',
      countryName: 'Brazil',
      questions: [fakeQuestion(0)],
    });
    const before = useChallengeStore.getState().answers;
    useChallengeStore.getState().answerQuestion(-1, 2);
    useChallengeStore.getState().answerQuestion(5, 2);
    expect(useChallengeStore.getState().answers).toEqual(before);
  });

  it('answerQuestion() skips re-renders when the value is unchanged', () => {
    useChallengeStore.getState().start({
      countryRef: 'BR',
      countryName: 'Brazil',
      questions: [fakeQuestion(0)],
    });
    useChallengeStore.getState().answerQuestion(0, 2);
    const refA = useChallengeStore.getState().answers;
    useChallengeStore.getState().answerQuestion(0, 2);
    const refB = useChallengeStore.getState().answers;
    expect(refA).toBe(refB);
  });

  it('markStarted() sets startedAt only once', () => {
    useChallengeStore.getState().start({
      countryRef: 'BR',
      countryName: 'Brazil',
      questions: [fakeQuestion(0)],
    });
    useChallengeStore.getState().markStarted(1000);
    useChallengeStore.getState().markStarted(2000);
    expect(useChallengeStore.getState().startedAt).toBe(1000);
  });

  it('clear() wipes the session', () => {
    useChallengeStore.getState().start({
      countryRef: 'BR',
      countryName: 'Brazil',
      questions: [fakeQuestion(0)],
    });
    useChallengeStore.getState().answerQuestion(0, 1);
    useChallengeStore.getState().markStarted();
    useChallengeStore.getState().clear();
    const s = useChallengeStore.getState();
    expect(s.countryRef).toBeNull();
    expect(s.questions).toEqual([]);
    expect(s.answers).toEqual([]);
    expect(s.startedAt).toBeNull();
  });
});

describe('sanitizeAnswersForSubmit', () => {
  it('replaces UNANSWERED with 0', () => {
    expect(sanitizeAnswersForSubmit([2, UNANSWERED, 1, UNANSWERED, 3])).toEqual(
      [2, 0, 1, 0, 3],
    );
  });
  it('leaves already-valid answers untouched', () => {
    expect(sanitizeAnswersForSubmit([0, 1, 2, 3, 0])).toEqual([0, 1, 2, 3, 0]);
  });
});

describe('sessionElapsedSeconds', () => {
  it('returns 0 when startedAt is null', () => {
    expect(sessionElapsedSeconds(null, 5000)).toBe(0);
  });
  it('floors seconds and clamps to ≥ 0', () => {
    expect(sessionElapsedSeconds(1000, 4500)).toBe(3);
    expect(sessionElapsedSeconds(5000, 1000)).toBe(0);
  });
});
