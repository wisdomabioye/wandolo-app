import { describe, expect, it } from 'vitest';
import { BRAND, deepLink, url, webUrl } from './brand';

describe('BRAND constants', () => {
  it('has every required field as a non-empty string', () => {
    const requiredStrings: ReadonlyArray<keyof typeof BRAND> = [
      'appName',
      'appId',
      'webDomain',
      'siteUrl',
      'publisherName',
      'supportEmail',
      'appStoreUrl',
      'playStoreUrl',
      'deepLinkScheme',
    ];
    for (const key of requiredStrings) {
      const v = BRAND[key];
      expect(typeof v, `${String(key)} must be a string`).toBe('string');
      expect((v as string).length, `${String(key)} must not be empty`).toBeGreaterThan(0);
    }
  });

  it('appId matches the iOS/Android bundle convention (reverse-DNS)', () => {
    expect(BRAND.appId).toMatch(/^[a-z0-9_.]+\.[a-z0-9_.]+$/);
  });

  it('domains are bare hostnames (no scheme, no path)', () => {
    for (const d of [BRAND.webDomain]) {
      expect(d, `${d} must be a bare host`).not.toMatch(/^https?:\/\//);
      expect(d, `${d} must not include a path`).not.toContain('/');
    }
  });

  it('supportEmail looks like an email', () => {
    expect(BRAND.supportEmail).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);
  });

  it('store URLs are absolute https URLs', () => {
    expect(BRAND.appStoreUrl).toMatch(/^https:\/\//);
    expect(BRAND.playStoreUrl).toMatch(/^https:\/\//);
  });

  it('deepLinkScheme is a bare scheme (no `://`)', () => {
    expect(BRAND.deepLinkScheme).not.toContain('://');
    expect(BRAND.deepLinkScheme).toMatch(/^[a-z][a-z0-9+.-]*$/);
  });

  it('social handles start with `@`', () => {
    expect(BRAND.social.twitter).toMatch(/^@/);
    expect(BRAND.social.instagram).toMatch(/^@/);
  });
});

describe('url helpers', () => {
  it('url() prefixes https://', () => {
    expect(url('example.com')).toBe('https://example.com');
  });

  it('webUrl() builds full URL from path with or without leading slash', () => {
    expect(webUrl('')).toBe(`https://${BRAND.webDomain}`);
    expect(webUrl('/privacy')).toBe(`https://${BRAND.webDomain}/privacy`);
    expect(webUrl('privacy')).toBe(`https://${BRAND.webDomain}/privacy`);
  });

  it('deepLink() emits scheme://path with or without leading slash on input', () => {
    expect(deepLink('share/country/NG')).toBe(`${BRAND.deepLinkScheme}://share/country/NG`);
    expect(deepLink('/share/country/NG')).toBe(`${BRAND.deepLinkScheme}://share/country/NG`);
  });
});
