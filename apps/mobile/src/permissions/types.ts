// Shared types for the permission layer. Per D-16.

export const PERMISSION_KINDS = ['push', 'location', 'att'] as const;
export type PermissionKind = (typeof PERMISSION_KINDS)[number];

/** Normalized status across native APIs (expo-notifications/location/att). */
export type PermissionStatus = 'undetermined' | 'granted' | 'denied' | 'blocked';

/** Each ask history entry — when we last asked the OS for this permission. */
export interface AskRecord {
  askedAt: number;
  result: PermissionStatus;
}
