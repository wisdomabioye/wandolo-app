import { afterEach, describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { creditsFileForKey, loadAllCountryCredits, writeCreditsPerFolder } from './credits.js';
import type { Credit } from './fetchBinaries.js';

let tmp = '';
afterEach(async () => {
  if (tmp) await fs.rm(tmp, { recursive: true, force: true });
  tmp = '';
});

const credit = (key: string, author: string): Credit => ({
  key,
  source: 'unsplash',
  query: 'q',
  sourceUrl: 's',
  author,
  license: '',
});

describe('creditsFileForKey', () => {
  it('co-locates the credits file with the image folder', () => {
    expect(creditsFileForKey('/stage', 'countries/ng/gallery-1.jpg')).toBe(
      path.join('/stage', 'countries/ng/_credits.json'),
    );
  });
});

describe('writeCreditsPerFolder + loadAllCountryCredits', () => {
  it('writes each country its own _credits.json and merges them back keyed by R2 key', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-cred-'));
    await writeCreditsPerFolder(tmp, [
      credit('countries/ng/gallery-1.jpg', 'Ada'),
      credit('countries/ng/hero.jpg', 'Bob'),
      credit('countries/jp/gallery-1.jpg', 'Cleo'),
    ]);

    // Per-country files exist, co-located with the images.
    const ng = JSON.parse(await fs.readFile(path.join(tmp, 'countries/ng/_credits.json'), 'utf8'));
    expect(Object.keys(ng)).toEqual(['countries/ng/gallery-1.jpg', 'countries/ng/hero.jpg']);
    expect(ng['countries/jp/gallery-1.jpg']).toBeUndefined(); // JP lives in its own folder

    const merged = await loadAllCountryCredits(tmp);
    expect(merged['countries/ng/gallery-1.jpg']!.author).toBe('Ada');
    expect(merged['countries/jp/gallery-1.jpg']!.author).toBe('Cleo');
  });

  it('merges into an existing folder file (later write wins on the same key)', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-cred-'));
    await writeCreditsPerFolder(tmp, [credit('countries/ng/gallery-1.jpg', 'Old')]);
    await writeCreditsPerFolder(tmp, [
      credit('countries/ng/gallery-1.jpg', 'New'), // overwrite
      credit('countries/ng/gallery-2.jpg', 'Two'), // add
    ]);
    const ng = JSON.parse(await fs.readFile(path.join(tmp, 'countries/ng/_credits.json'), 'utf8'));
    expect(ng['countries/ng/gallery-1.jpg'].author).toBe('New');
    expect(ng['countries/ng/gallery-2.jpg'].author).toBe('Two');
  });

  it('also reads a legacy global _credits.json, and is empty when nothing is staged', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-cred-'));
    expect(await loadAllCountryCredits(tmp)).toEqual({});
    await fs.writeFile(
      path.join(tmp, '_credits.json'),
      JSON.stringify({ 'countries/ng/hero.jpg': credit('countries/ng/hero.jpg', 'Legacy') }),
      'utf8',
    );
    const merged = await loadAllCountryCredits(tmp);
    expect(merged['countries/ng/hero.jpg']!.author).toBe('Legacy');
  });
});
