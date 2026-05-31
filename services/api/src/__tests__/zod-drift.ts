// Structural drift detection between Drizzle types and Zod schemas.
//
// Each `_xxxDrift` function is a compile-time assertion: it's typed to
// return `true`, but its return type is `Equals<Drizzle, Zod>` — `true`
// only if the two types are structurally identical, `false` otherwise.
// If they diverge (column added, type changed, nullability flipped),
// `pnpm check-types` fails. The function bodies are never executed; this
// file exists purely for tsc.
//
// What this catches: structural drift (column add/remove/rename/retype,
// nullability mismatch). What it does NOT catch: refinement drift (a DB
// CHECK constraint added without a matching Zod `.min()`/`.refine()`).
// See packages/shared/src/schemas/entities/README.md for the discipline.

import type { z } from 'zod';
import type { User, NewUser } from '../db/schema/users.js';
import type { Country, NewCountry } from '../db/schema/countries.js';
import type { UserProgress, NewUserProgress } from '../db/schema/userProgress.js';
import type {
  UserProgressVisit,
  NewUserProgressVisit,
} from '../db/schema/userProgressVisits.js';
import type { Achievement, NewAchievement } from '../db/schema/achievements.js';
import type {
  UserAchievement,
  NewUserAchievement,
} from '../db/schema/userAchievements.js';
import type {
  ChallengeQuestion,
  NewChallengeQuestion,
} from '../db/schema/challengeQuestions.js';
import type {
  ChallengeResult,
  NewChallengeResult,
} from '../db/schema/challengeResults.js';
import type { LearningPath, NewLearningPath } from '../db/schema/learningPaths.js';
import type {
  DailyDiscovery,
  NewDailyDiscovery,
} from '../db/schema/dailyDiscoveries.js';
import type {
  // Entity types from Zod-inferred schemas
  User as UserSchemaType,
  NewUser as NewUserSchemaType,
  Country as CountrySchemaType,
  NewCountry as NewCountrySchemaType,
  // Schemas themselves (for the "type alias really came from the schema" guard)
  UserSchema,
  NewUserSchema,
  CountrySchema,
  NewCountrySchema,
  UserProgress as UserProgressSchemaType,
  NewUserProgress as NewUserProgressSchemaType,
  UserProgressSchema,
  NewUserProgressSchema,
  UserProgressVisit as UserProgressVisitSchemaType,
  NewUserProgressVisit as NewUserProgressVisitSchemaType,
  UserProgressVisitSchema,
  NewUserProgressVisitSchema,
  Achievement as AchievementSchemaType,
  NewAchievement as NewAchievementSchemaType,
  AchievementSchema,
  NewAchievementSchema,
  AchievementCriteria,
  AchievementCriteriaSchema,
  UserAchievement as UserAchievementSchemaType,
  NewUserAchievement as NewUserAchievementSchemaType,
  UserAchievementSchema,
  NewUserAchievementSchema,
  ChallengeQuestion as ChallengeQuestionSchemaType,
  NewChallengeQuestion as NewChallengeQuestionSchemaType,
  ChallengeQuestionSchema,
  NewChallengeQuestionSchema,
  ChallengeResult as ChallengeResultSchemaType,
  NewChallengeResult as NewChallengeResultSchemaType,
  ChallengeResultSchema,
  NewChallengeResultSchema,
  LearningPath as LearningPathSchemaType,
  NewLearningPath as NewLearningPathSchemaType,
  LearningPathSchema,
  NewLearningPathSchema,
  DailyDiscovery as DailyDiscoverySchemaType,
  NewDailyDiscovery as NewDailyDiscoverySchemaType,
  DailyDiscoverySchema,
  NewDailyDiscoverySchema,
  // Sub-shape types from @wandolo/shared/types vs their Zod schemas
  CountryFact,
  CultureInfo,
  GalleryImage,
  Currency,
  Landmark,
  CountryFactSchema,
  CultureInfoSchema,
  GalleryImageSchema,
  CurrencySchema,
  LandmarkSchema,
} from '@wandolo/shared';

// Invariant TypeScript equality. The double-conditional trick exploits that
// TS only considers two `<T>() => ...` types assignable if their return
// types are *exactly* the same (including variance).
type Equals<X, Y> =
  (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2)
    ? true
    : false;

// Sanity sentinel — if `Equals` itself is broken (e.g. tsc upgrade changed
// behavior), this should still fail loudly. `true` ≠ `false` → false.
function _equalsSelfCheck(): Equals<true, false> { return false; }
// Positive control — identical types should be equal.
function _equalsPositiveControl(): Equals<{ a: number }, { a: number }> {
  return true;
}

// ─── User ───────────────────────────────────────────────────────────────────
function _userSelectDrift(): Equals<User, UserSchemaType> { return true; }
function _userInsertDrift(): Equals<NewUser, NewUserSchemaType> { return true; }
function _userSchemaInferred(): Equals<UserSchemaType, z.infer<typeof UserSchema>> { return true; }
function _newUserSchemaInferred(): Equals<NewUserSchemaType, z.infer<typeof NewUserSchema>> { return true; }

// ─── Country ────────────────────────────────────────────────────────────────
function _countrySelectDrift(): Equals<Country, CountrySchemaType> { return true; }
function _countryInsertDrift(): Equals<NewCountry, NewCountrySchemaType> { return true; }
function _countrySchemaInferred(): Equals<CountrySchemaType, z.infer<typeof CountrySchema>> { return true; }
function _newCountrySchemaInferred(): Equals<NewCountrySchemaType, z.infer<typeof NewCountrySchema>> { return true; }
// Country sub-shapes: the types/ interfaces and the schemas/ Zod schemas
// must describe the same shape. Otherwise the Drizzle column types
// (`$type<CountryFact[]>` etc.) and Zod parses disagree on what's valid.
function _countryFactDrift(): Equals<CountryFact, z.infer<typeof CountryFactSchema>> { return true; }
function _cultureInfoDrift(): Equals<CultureInfo, z.infer<typeof CultureInfoSchema>> { return true; }
function _landmarkDrift(): Equals<Landmark, z.infer<typeof LandmarkSchema>> { return true; }
function _galleryImageDrift(): Equals<GalleryImage, z.infer<typeof GalleryImageSchema>> { return true; }
function _currencyDrift(): Equals<Currency, z.infer<typeof CurrencySchema>> { return true; }

// ─── UserProgress ───────────────────────────────────────────────────────────
function _userProgressSelectDrift(): Equals<UserProgress, UserProgressSchemaType> { return true; }
function _userProgressInsertDrift(): Equals<NewUserProgress, NewUserProgressSchemaType> { return true; }
function _userProgressSchemaInferred(): Equals<UserProgressSchemaType, z.infer<typeof UserProgressSchema>> { return true; }
function _newUserProgressSchemaInferred(): Equals<NewUserProgressSchemaType, z.infer<typeof NewUserProgressSchema>> { return true; }

// ─── UserProgressVisit ──────────────────────────────────────────────────────
function _userProgressVisitSelectDrift(): Equals<UserProgressVisit, UserProgressVisitSchemaType> { return true; }
function _userProgressVisitInsertDrift(): Equals<NewUserProgressVisit, NewUserProgressVisitSchemaType> { return true; }
function _userProgressVisitSchemaInferred(): Equals<UserProgressVisitSchemaType, z.infer<typeof UserProgressVisitSchema>> { return true; }
function _newUserProgressVisitSchemaInferred(): Equals<NewUserProgressVisitSchemaType, z.infer<typeof NewUserProgressVisitSchema>> { return true; }

// ─── Achievement ────────────────────────────────────────────────────────────
function _achievementSelectDrift(): Equals<Achievement, AchievementSchemaType> { return true; }
function _achievementInsertDrift(): Equals<NewAchievement, NewAchievementSchemaType> { return true; }
function _achievementSchemaInferred(): Equals<AchievementSchemaType, z.infer<typeof AchievementSchema>> { return true; }
function _newAchievementSchemaInferred(): Equals<NewAchievementSchemaType, z.infer<typeof NewAchievementSchema>> { return true; }
// The discriminated-union case: types/achievement.ts (interface union) vs
// the Zod discriminatedUnion infer. If these are NOT equal it means
// z.discriminatedUnion doesn't produce the type we expect — we'll find out
// at typecheck time.
function _achievementCriteriaDrift(): Equals<AchievementCriteria, z.infer<typeof AchievementCriteriaSchema>> { return true; }

// ─── UserAchievement ────────────────────────────────────────────────────────
function _userAchievementSelectDrift(): Equals<UserAchievement, UserAchievementSchemaType> { return true; }
function _userAchievementInsertDrift(): Equals<NewUserAchievement, NewUserAchievementSchemaType> { return true; }
function _userAchievementSchemaInferred(): Equals<UserAchievementSchemaType, z.infer<typeof UserAchievementSchema>> { return true; }
function _newUserAchievementSchemaInferred(): Equals<NewUserAchievementSchemaType, z.infer<typeof NewUserAchievementSchema>> { return true; }

// ─── ChallengeQuestion ──────────────────────────────────────────────────────
function _challengeQuestionSelectDrift(): Equals<ChallengeQuestion, ChallengeQuestionSchemaType> { return true; }
function _challengeQuestionInsertDrift(): Equals<NewChallengeQuestion, NewChallengeQuestionSchemaType> { return true; }
function _challengeQuestionSchemaInferred(): Equals<ChallengeQuestionSchemaType, z.infer<typeof ChallengeQuestionSchema>> { return true; }
function _newChallengeQuestionSchemaInferred(): Equals<NewChallengeQuestionSchemaType, z.infer<typeof NewChallengeQuestionSchema>> { return true; }

// ─── ChallengeResult ────────────────────────────────────────────────────────
function _challengeResultSelectDrift(): Equals<ChallengeResult, ChallengeResultSchemaType> { return true; }
function _challengeResultInsertDrift(): Equals<NewChallengeResult, NewChallengeResultSchemaType> { return true; }
function _challengeResultSchemaInferred(): Equals<ChallengeResultSchemaType, z.infer<typeof ChallengeResultSchema>> { return true; }
function _newChallengeResultSchemaInferred(): Equals<NewChallengeResultSchemaType, z.infer<typeof NewChallengeResultSchema>> { return true; }

// ─── LearningPath ───────────────────────────────────────────────────────────
function _learningPathSelectDrift(): Equals<LearningPath, LearningPathSchemaType> { return true; }
function _learningPathInsertDrift(): Equals<NewLearningPath, NewLearningPathSchemaType> { return true; }
function _learningPathSchemaInferred(): Equals<LearningPathSchemaType, z.infer<typeof LearningPathSchema>> { return true; }
function _newLearningPathSchemaInferred(): Equals<NewLearningPathSchemaType, z.infer<typeof NewLearningPathSchema>> { return true; }

// ─── DailyDiscovery ─────────────────────────────────────────────────────────
function _dailyDiscoverySelectDrift(): Equals<DailyDiscovery, DailyDiscoverySchemaType> { return true; }
function _dailyDiscoveryInsertDrift(): Equals<NewDailyDiscovery, NewDailyDiscoverySchemaType> { return true; }
function _dailyDiscoverySchemaInferred(): Equals<DailyDiscoverySchemaType, z.infer<typeof DailyDiscoverySchema>> { return true; }
function _newDailyDiscoverySchemaInferred(): Equals<NewDailyDiscoverySchemaType, z.infer<typeof NewDailyDiscoverySchema>> { return true; }

// Mark all assertion functions as used so eslint/tsc don't complain.
void _equalsSelfCheck;
void _equalsPositiveControl;
void _userSelectDrift;
void _userInsertDrift;
void _userSchemaInferred;
void _newUserSchemaInferred;
void _countrySelectDrift;
void _countryInsertDrift;
void _countrySchemaInferred;
void _newCountrySchemaInferred;
void _countryFactDrift;
void _cultureInfoDrift;
void _landmarkDrift;
void _galleryImageDrift;
void _currencyDrift;
void _userProgressSelectDrift;
void _userProgressInsertDrift;
void _userProgressSchemaInferred;
void _newUserProgressSchemaInferred;
void _userProgressVisitSelectDrift;
void _userProgressVisitInsertDrift;
void _userProgressVisitSchemaInferred;
void _newUserProgressVisitSchemaInferred;
void _achievementSelectDrift;
void _achievementInsertDrift;
void _achievementSchemaInferred;
void _newAchievementSchemaInferred;
void _achievementCriteriaDrift;
void _userAchievementSelectDrift;
void _userAchievementInsertDrift;
void _userAchievementSchemaInferred;
void _newUserAchievementSchemaInferred;
void _challengeQuestionSelectDrift;
void _challengeQuestionInsertDrift;
void _challengeQuestionSchemaInferred;
void _newChallengeQuestionSchemaInferred;
void _challengeResultSelectDrift;
void _challengeResultInsertDrift;
void _challengeResultSchemaInferred;
void _newChallengeResultSchemaInferred;
void _learningPathSelectDrift;
void _learningPathInsertDrift;
void _learningPathSchemaInferred;
void _newLearningPathSchemaInferred;
void _dailyDiscoverySelectDrift;
void _dailyDiscoveryInsertDrift;
void _dailyDiscoverySchemaInferred;
void _newDailyDiscoverySchemaInferred;
