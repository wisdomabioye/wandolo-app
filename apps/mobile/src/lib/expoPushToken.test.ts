import { beforeEach, describe, expect, it, vi } from 'vitest';

// Controllable native-module mocks (override the global vitest.setup stubs for
// this file) so the device/permission/error branches are all reachable.
const h = vi.hoisted(() => ({
  platform: { OS: 'ios' as string },
  device: { isDevice: true },
  getPermissionsAsync: vi.fn(async () => ({ granted: true })),
  getExpoPushTokenAsync: vi.fn(async () => ({ data: 'ExponentPushToken[abc]' })),
}));

vi.mock('react-native', () => ({ Platform: h.platform }));
vi.mock('expo-device', () => h.device);
vi.mock('expo-notifications', () => ({
  getPermissionsAsync: h.getPermissionsAsync,
  getExpoPushTokenAsync: h.getExpoPushTokenAsync,
}));
vi.mock('expo-constants', () => ({
  default: { expoConfig: { extra: { eas: { projectId: 'pid' } } } },
}));

import { getExpoPushTokenIfGranted, pushPlatform } from './expoPushToken';

beforeEach(() => {
  vi.clearAllMocks();
  h.platform.OS = 'ios';
  h.device.isDevice = true;
  h.getPermissionsAsync.mockResolvedValue({ granted: true });
  h.getExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[abc]' });
});

describe('pushPlatform', () => {
  it('maps the OS to a platform, null off-target (web)', () => {
    h.platform.OS = 'ios';
    expect(pushPlatform()).toBe('ios');
    h.platform.OS = 'android';
    expect(pushPlatform()).toBe('android');
    h.platform.OS = 'web';
    expect(pushPlatform()).toBeNull();
  });
});

describe('getExpoPushTokenIfGranted', () => {
  it('returns the token on a device with granted permission', async () => {
    expect(await getExpoPushTokenIfGranted()).toBe('ExponentPushToken[abc]');
  });

  it('null on a simulator (not a physical device)', async () => {
    h.device.isDevice = false;
    expect(await getExpoPushTokenIfGranted()).toBeNull();
    expect(h.getExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it('null off-target platform (web)', async () => {
    h.platform.OS = 'web';
    expect(await getExpoPushTokenIfGranted()).toBeNull();
  });

  it('null when permission is not granted (does not prompt)', async () => {
    h.getPermissionsAsync.mockResolvedValue({ granted: false });
    expect(await getExpoPushTokenIfGranted()).toBeNull();
    expect(h.getExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it('null (never throws) when the token fetch errors', async () => {
    h.getExpoPushTokenAsync.mockRejectedValue(new Error('network'));
    expect(await getExpoPushTokenIfGranted()).toBeNull();
  });
});
