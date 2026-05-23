// Entity schemas mirror Drizzle tables in services/api/src/db/schema/*.
// Per-table schemas are added stage-by-stage. Drift between Drizzle and
// these schemas is caught at typecheck time by the compile-time `Equals`
// assertions in services/api/src/__tests__/zod-drift.test.ts.
export * from './achievement';
export * from './challengeQuestion';
export * from './challengeResult';
export * from './country';
export * from './dailyDiscovery';
export * from './learningPath';
export * from './user';
export * from './userAchievement';
export * from './userProgress';
export * from './userProgressVisit';
