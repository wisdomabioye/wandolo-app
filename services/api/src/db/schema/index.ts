// Drizzle schema barrel. Each B-* migration stage adds a table file and
// re-exports it here so `drizzle-kit` discovers everything in one import.
//
// Stage owners:
// - B-02 users         → ./users
// - B-03 countries     → ./countries
// - B-04 user_progress → ./userProgress
// - B-05 achievements  → ./achievements, ./userAchievements
// - B-06 challenges    → ./challengeQuestions, ./challengeResults
// - B-07 paths + daily → ./learningPaths, ./dailyDiscoveries

export * from './users.js';
export * from './countries.js';
export * from './userProgress.js';
export * from './userProgressVisits.js';
export * from './achievements.js';
export * from './userAchievements.js';
export * from './challengeQuestions.js';
export * from './challengeResults.js';
export * from './learningPaths.js';
export * from './dailyDiscoveries.js';
export * from './pathCompletions.js';
export * from './usersDeletionLog.js';
export * from './leagueMemberships.js';
export * from './leagueResolutions.js';
export * from './friendships.js';
export * from './weeklyChallengeResults.js';
export * from './deviceTokens.js';
