import { afterEach, describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadImageVersions } from './versions.js';

let tmp = '';
afterEach(async () => {
  if (tmp) await fs.rm(tmp, { recursive: true, force: true });
  tmp = '';
});

async function stage(rel: string, bytes: string): Promise<void> {
  const full = path.join(tmp, rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, bytes, 'utf8');
}

describe('loadImageVersions', () => {
  it('hashes every staged image keyed by its R2 key (posix), skipping `_` sidecars', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-ver-'));
    await stage('countries/ng/gallery-1.jpg', 'AAA');
    await stage('countries/ng/hero.jpg', 'BBB');
    await stage('countries/jp/gallery-1.jpg', 'AAA'); // nested, different country
    await stage('countries/ng/_credits.json', '{"x":1}'); // sidecar — skipped

    const v = await loadImageVersions(tmp);
    expect(Object.keys(v).sort()).toEqual([
      'countries/jp/gallery-1.jpg',
      'countries/ng/gallery-1.jpg',
      'countries/ng/hero.jpg',
    ]);
    // deterministic short sha256 hex (10 chars), same bytes → same hash
    expect(v['countries/ng/gallery-1.jpg']).toMatch(/^[0-9a-f]{10}$/);
    expect(v['countries/jp/gallery-1.jpg']).toBe(v['countries/ng/gallery-1.jpg']);
    expect(v['countries/ng/hero.jpg']).not.toBe(v['countries/ng/gallery-1.jpg']);
  });

  it('changes an image hash when its bytes change (the whole point of cache-busting)', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-ver-'));
    await stage('countries/ng/gallery-2.jpg', 'before');
    const before = (await loadImageVersions(tmp))['countries/ng/gallery-2.jpg'];
    await stage('countries/ng/gallery-2.jpg', 'after'); // replace
    const after = (await loadImageVersions(tmp))['countries/ng/gallery-2.jpg'];
    expect(after).not.toBe(before);
  });

  it('returns an empty map when nothing is staged (prod seed without raw images)', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-ver-'));
    expect(await loadImageVersions(path.join(tmp, 'nope'))).toEqual({});
    expect(await loadImageVersions(tmp)).toEqual({});
  });
});
