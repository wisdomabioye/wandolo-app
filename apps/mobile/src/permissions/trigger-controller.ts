// Permission trigger controller. Per D-16 + `08-ONBOARDING §7`.
//
// "Ask once per permission, at the right moment." Decisions are pure:
// `evaluateTrigger({ now, history, kind })` returns whether we should
// prompt the OS for this permission, given prior ask history.
//
// Rules:
//   - Never ask if previously asked and result was 'granted' or 'denied'
//     (denied = system shows blocked dialog; user has to flip in Settings).
//   - 'undetermined' → ask whenever the trigger condition is met.
//   - 'blocked' (Android explicit "never ask again") → never re-ask;
//     UI surfaces a deep link to Settings.

import { mmkv } from '../storage/mmkv';
import { MMKV_KEYS } from '../storage/keys';
import type { AskRecord, PermissionKind } from './types';

export type AskHistory = Partial<Record<PermissionKind, AskRecord>>;

// ─── Pure logic (testable) ──────────────────────────────────────────────────

export function evaluateTrigger(args: {
  history: AskHistory;
  kind: PermissionKind;
}): boolean {
  const record = args.history[args.kind];
  if (!record) return true;
  // Already asked. Only re-ask if we never got a definitive answer.
  return record.result === 'undetermined';
}

export function recordAsk(args: {
  now: number;
  history: AskHistory;
  kind: PermissionKind;
  result: AskRecord['result'];
}): AskHistory {
  return { ...args.history, [args.kind]: { askedAt: args.now, result: args.result } };
}

// ─── MMKV-backed I/O ────────────────────────────────────────────────────────

export function loadAskHistory(): AskHistory {
  const raw = mmkv().getString(MMKV_KEYS.permissionAskHistory);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};
    return parsed as AskHistory;
  } catch {
    return {};
  }
}

export function saveAskHistory(history: AskHistory): void {
  mmkv().set(MMKV_KEYS.permissionAskHistory, JSON.stringify(history));
}

// ─── Session counter (for ATT-after-3-sessions trigger) ────────────────────

/** Returns the new session count after incrementing. Call once per cold start. */
export function incrementSessionCount(): number {
  const current = mmkv().getNumber?.(MMKV_KEYS.sessionCount) ?? 0;
  const next = current + 1;
  mmkv().set(MMKV_KEYS.sessionCount, next);
  return next;
}

export function getSessionCount(): number {
  return mmkv().getNumber?.(MMKV_KEYS.sessionCount) ?? 0;
}

/** Test-only helpers. */
export function _resetSessionCount(): void {
  mmkv().set(MMKV_KEYS.sessionCount, 0);
}
export function _resetAskHistory(): void {
  saveAskHistory({});
}
