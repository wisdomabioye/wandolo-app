import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { isCliEntry, runCli } from './cli.js';

describe('isCliEntry', () => {
  it('is true when import.meta.url matches the invoked script', () => {
    const argv1 = '/srv/app/dist/seed.js';
    expect(isCliEntry(`file://${path.resolve(argv1)}`, argv1)).toBe(true);
  });

  it('is false for a different module', () => {
    expect(isCliEntry('file:///srv/app/other.js', '/srv/app/seed.js')).toBe(false);
  });

  it('is false when argv1 is undefined', () => {
    expect(isCliEntry('file:///srv/app/seed.js', undefined)).toBe(false);
  });
});

describe('runCli', () => {
  it('does not invoke main when not the entry module', () => {
    const main = vi.fn(async () => {});
    runCli('file:///not/the/entry.js', 'test', main);
    expect(main).not.toHaveBeenCalled();
  });
});
