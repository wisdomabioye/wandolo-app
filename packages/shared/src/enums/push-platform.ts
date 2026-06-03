// Device platforms for push registration (Phase T). Web push is out of scope
// for V1 (the app is native-only).
export const PUSH_PLATFORMS = ['ios', 'android'] as const;

export type PushPlatform = (typeof PUSH_PLATFORMS)[number];
