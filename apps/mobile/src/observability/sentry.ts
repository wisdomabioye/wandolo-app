// Crash reporting. Does nothing unless EXPO_PUBLIC_SENTRY_DSN is set.

import * as Sentry from '@sentry/react-native';
import { getEnv } from '../config/env';

export function initCrashReporting(): void {
  const dsn = getEnv().EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn) return;
  Sentry.init({ dsn, sendDefaultPii: false });
}
