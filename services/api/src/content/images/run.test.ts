import { afterEach, describe, expect, it, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { CountryContent } from '@wandolo/shared';
import { uploadCountryImages } from './run.js';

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
