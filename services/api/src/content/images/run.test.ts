import { afterEach, describe, expect, it, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { CountryContent } from '@wandolo/shared';
import {
  downloadCountryImages,
  downloadKeys,
  downloadPathImages,
  optimizeCountryImages,
  optimizeKeys,
  optimizePathImages,
  uploadCountryImages,
  uploadKeys,
  uploadPathImages,
} from './run.js';

function country(): CountryContent {
  return {
    code: 'NG',
    code3: 'NGA',
    name: 'Nigeria',
    officialName: 'Federal Republic of Nigeria',
    tagline: 'T',
    continent: 'Africa',
    region: 'Western Africa',
    capital: 'Abuja',
    population: 1,
    areaKm2: 1,
    flagUrl: 'https://flagcdn.com/ng.svg', // external full URL — never uploaded
    heroImageUrl: 'countries/ng/hero.jpg',
    mapImageUrl: 'countries/ng/map.png',
    difficultyLevel: 1,
    languages: ['English'],
    currencies: [{ code: 'NGN', name: 'Nigerian naira', symbol: '₦' }],
    timezones: ['UTC+01:00'],
    facts: [{ id: 'f1', title: 't', content: 'c', category: 'history' }],
    culture: {
      cuisine: ['a', 'b'],
      traditions: ['a', 'b'],
      music: ['a', 'b'],
      landmarks: [
        { name: 'L1', description: 'd', imageUrl: 'countries/ng/landmark-1.jpg' },
        { name: 'L2', description: 'd', imageUrl: 'countries/ng/landmark-2.jpg' },
      ],
    },
    gallery: Array.from({ length: 9 }, (_, i) => ({
      url: `countries/ng/gallery-${i + 1}.jpg`,
      caption: 'c',
      credit: 'x',
    })),
    whyVisit: ['a', 'b'],
    etiquetteTip: 'tip',
  };
}

let tmp = '';
afterEach(async () => {
  if (tmp) await fs.rm(tmp, { recursive: true, force: true });
  tmp = '';
});

describe('uploadCountryImages', () => {
  it('uploads staged files, reports the rest as missing, never touches the external flag', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    await fs.mkdir(path.join(tmp, 'countries/ng'), { recursive: true });
    await fs.writeFile(path.join(tmp, 'countries/ng/hero.jpg'), Buffer.from([1, 2, 3]));
    await fs.writeFile(path.join(tmp, 'countries/ng/gallery-1.jpg'), Buffer.from([4, 5, 6]));

    const uploader = vi.fn(async () => {});
    const res = await uploadCountryImages({
      country: country(),
      stagingDir: tmp,
      uploader,
    });

    expect(res.uploaded).toContain('countries/ng/hero.jpg');
    expect(res.uploaded).toContain('countries/ng/gallery-1.jpg');
    expect(res.uploaded).toHaveLength(2);
    // the other 11 R2 images weren't staged → missing; flag never considered
    expect(res.missingLocal).toHaveLength(11);
    expect(res.missingLocal).not.toContain('ng.svg');
    // right key + derived content type, called once per uploaded key
    expect(uploader).toHaveBeenCalledWith('countries/ng/hero.jpg', expect.any(Buffer), 'image/jpeg');
    expect(uploader).toHaveBeenCalledTimes(2);
  });

  it('uploads nothing when no files are staged', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    const uploader = vi.fn(async () => {});
    const res = await uploadCountryImages({
      country: country(),
      stagingDir: tmp,
      uploader,
    });
    expect(uploader).not.toHaveBeenCalled();
    expect(res.uploaded).toHaveLength(0);
    expect(res.missingLocal).toHaveLength(13); // all R2 images missing
  });
});

describe('uploadKeys', () => {
  it('uploads the keys with a staged file and reports the rest as missing', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    await fs.mkdir(path.join(tmp, 'paths/world-tour'), { recursive: true });
    await fs.writeFile(path.join(tmp, 'paths/world-tour/cover.jpg'), Buffer.from([7, 8, 9]));

    const uploader = vi.fn(async () => {});
    const res = await uploadKeys(
      ['paths/world-tour/cover.jpg', 'paths/missing.png'],
      tmp,
      uploader,
    );

    expect(res.uploaded).toEqual(['paths/world-tour/cover.jpg']);
    expect(res.missingLocal).toEqual(['paths/missing.png']);
    expect(uploader).toHaveBeenCalledWith(
      'paths/world-tour/cover.jpg',
      expect.any(Buffer),
      'image/jpeg',
    );
    expect(uploader).toHaveBeenCalledTimes(1);
  });

  it('is a no-op for an empty key list', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    const uploader = vi.fn(async () => {});
    const res = await uploadKeys([], tmp, uploader);
    expect(uploader).not.toHaveBeenCalled();
    expect(res.uploaded).toHaveLength(0);
    expect(res.missingLocal).toHaveLength(0);
  });

  it('surfaces a non-ENOENT read fault instead of masking it as missing', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    // A directory at the key path → readFile throws EISDIR: a real fault, not "missing".
    await fs.mkdir(path.join(tmp, 'paths/world-tour/cover.jpg'), { recursive: true });
    const uploader = vi.fn(async () => {});
    await expect(uploadKeys(['paths/world-tour/cover.jpg'], tmp, uploader)).rejects.toMatchObject({
      code: 'EISDIR',
    });
    expect(uploader).not.toHaveBeenCalled();
  });
});

describe('uploadPathImages', () => {
  it('uploads a staged cover and never considers an external cover URL', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    await fs.mkdir(path.join(tmp, 'paths/world-tour'), { recursive: true });
    await fs.writeFile(path.join(tmp, 'paths/world-tour/cover.jpg'), Buffer.from([1]));

    const uploader = vi.fn(async () => {});
    const staged = await uploadPathImages({
      path: { coverImageUrl: 'paths/world-tour/cover.jpg' },
      stagingDir: tmp,
      uploader,
    });
    expect(staged.uploaded).toEqual(['paths/world-tour/cover.jpg']);
    expect(staged.missingLocal).toHaveLength(0);

    const external = await uploadPathImages({
      path: { coverImageUrl: 'https://cdn.example.com/cover.jpg' },
      stagingDir: tmp,
      uploader,
    });
    expect(external.uploaded).toHaveLength(0);
    expect(external.missingLocal).toHaveLength(0);
    expect(uploader).toHaveBeenCalledTimes(1); // only the staged key
  });

  it('reports an unstaged cover key as missing', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    const uploader = vi.fn(async () => {});
    const res = await uploadPathImages({
      path: { coverImageUrl: 'paths/world-tour/cover.jpg' },
      stagingDir: tmp,
      uploader,
    });
    expect(uploader).not.toHaveBeenCalled();
    expect(res.uploaded).toHaveLength(0);
    expect(res.missingLocal).toEqual(['paths/world-tour/cover.jpg']);
  });
});

describe('downloadKeys', () => {
  it('writes downloaded bytes to staging (creating dirs) and reports 404s as missing-remote', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    const downloader = vi.fn(async (key: string) =>
      key === 'countries/ng/hero.jpg' ? new Uint8Array([1, 2, 3]) : null,
    );
    const res = await downloadKeys(
      ['countries/ng/hero.jpg', 'countries/ng/missing.jpg'],
      tmp,
      downloader,
    );
    expect(res.downloaded).toEqual(['countries/ng/hero.jpg']);
    expect(res.missingRemote).toEqual(['countries/ng/missing.jpg']);
    const written = await fs.readFile(path.join(tmp, 'countries/ng/hero.jpg'));
    expect([...written]).toEqual([1, 2, 3]);
  });

  it('is a no-op for an empty key list', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    const downloader = vi.fn(async () => null);
    const res = await downloadKeys([], tmp, downloader);
    expect(downloader).not.toHaveBeenCalled();
    expect(res).toEqual({ downloaded: [], missingRemote: [] });
  });
});

describe('downloadCountryImages', () => {
  it('restores the country’s keys, skipping the external flag', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    const downloader = vi.fn(async (key: string) =>
      key === 'countries/ng/hero.jpg' ? new Uint8Array([9]) : null,
    );
    const res = await downloadCountryImages({ country: country(), stagingDir: tmp, downloader });
    expect(res.downloaded).toEqual(['countries/ng/hero.jpg']);
    expect(res.missingRemote).toHaveLength(12); // 13 R2 keys − 1 present
    // the external flag URL is never requested
    expect(downloader).not.toHaveBeenCalledWith('https://flagcdn.com/ng.svg');
    expect(await fs.readFile(path.join(tmp, 'countries/ng/hero.jpg'))).toHaveLength(1);
  });
});

describe('downloadPathImages', () => {
  it('restores a cover key and ignores an external cover URL', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    const downloader = vi.fn(async () => new Uint8Array([1]));
    const staged = await downloadPathImages({
      path: { coverImageUrl: 'paths/world-tour/cover.jpg' },
      stagingDir: tmp,
      downloader,
    });
    expect(staged.downloaded).toEqual(['paths/world-tour/cover.jpg']);

    const external = await downloadPathImages({
      path: { coverImageUrl: 'https://cdn.example.com/cover.jpg' },
      stagingDir: tmp,
      downloader,
    });
    expect(external.downloaded).toHaveLength(0);
    expect(downloader).toHaveBeenCalledTimes(1); // only the staged key
  });
});

describe('optimizeKeys', () => {
  it('separates shrunk vs unchanged vs missing and sums bytes (missing not counted)', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    const optimizer = vi.fn(async (file: string) => {
      if (file.endsWith('hero.jpg')) return { before: 100, after: 40 }; // shrunk
      if (file.endsWith('map.png')) return { before: 50, after: 50 }; // already optimal
      return null; // not staged
    });
    const res = await optimizeKeys(
      ['countries/ng/hero.jpg', 'countries/ng/map.png', 'countries/ng/missing.jpg'],
      tmp,
      optimizer,
    );
    expect(res.optimized).toEqual(['countries/ng/hero.jpg']); // only the one that shrank
    expect(res.missingLocal).toEqual(['countries/ng/missing.jpg']);
    expect(res.bytesBefore).toBe(150); // 100 + 50 (missing excluded)
    expect(res.bytesAfter).toBe(90); // 40 + 50
  });

  it('is a no-op for an empty key list', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    const optimizer = vi.fn(async () => null);
    expect(await optimizeKeys([], tmp, optimizer)).toEqual({
      optimized: [],
      missingLocal: [],
      bytesBefore: 0,
      bytesAfter: 0,
    });
    expect(optimizer).not.toHaveBeenCalled();
  });
});

describe('optimizeCountryImages', () => {
  it('optimizes the country’s keys, never the external flag', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    const optimizer = vi.fn(async (file: string) =>
      file.endsWith('hero.jpg') ? { before: 200, after: 80 } : null,
    );
    const res = await optimizeCountryImages({ country: country(), stagingDir: tmp, optimizer });
    expect(res.optimized).toEqual(['countries/ng/hero.jpg']);
    expect(res.missingLocal).toHaveLength(12); // 13 R2 keys − 1 present
    expect(optimizer).not.toHaveBeenCalledWith(expect.stringContaining('flagcdn'));
  });
});

describe('optimizePathImages', () => {
  it('optimizes a staged cover key, ignores an external cover URL', async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'wandolo-img-'));
    const optimizer = vi.fn(async () => ({ before: 100, after: 60 }));
    const staged = await optimizePathImages({
      path: { coverImageUrl: 'paths/world-tour/cover.jpg' },
      stagingDir: tmp,
      optimizer,
    });
    expect(staged.optimized).toEqual(['paths/world-tour/cover.jpg']);

    const external = await optimizePathImages({
      path: { coverImageUrl: 'https://cdn.example.com/cover.jpg' },
      stagingDir: tmp,
      optimizer,
    });
    expect(external.optimized).toHaveLength(0);
    expect(optimizer).toHaveBeenCalledTimes(1);
  });
});
