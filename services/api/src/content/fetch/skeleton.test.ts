import { parse as parseYaml } from 'yaml';
import { describe, expect, it } from 'vitest';
import { buildCountrySkeletonObject, renderSkeletonYaml } from './skeleton.js';
import type { AutoFilledCountry } from './sources.js';

const auto: AutoFilledCountry = {
  code: 'NG',
  code3: 'NGA',
  name: 'Nigeria',
  officialName: 'Federal Republic of Nigeria',
  continent: 'Africa',
  region: 'Western Africa',
  capital: 'Abuja',
  population: 206139589,
  areaKm2: 923768,
  flagUrl: 'https://flagcdn.com/ng.svg',
  languages: ['English'],
  currencies: [{ code: 'NGN', name: 'Nigerian naira', symbol: '₦' }],
  timezones: ['UTC+01:00'],
};

describe('buildCountrySkeletonObject', () => {
  it('fills auto fields and leaves editorial fields blank', () => {
    const obj = buildCountrySkeletonObject(auto);
    expect(obj).toMatchObject({
      code: 'NG',
      name: 'Nigeria',
      continent: 'Africa',
      population: 206139589,
      flagUrl: 'https://flagcdn.com/ng.svg',
      tagline: '',
      heroImageUrl: '',
      mapImageUrl: null,
      facts: [],
      gallery: [],
      whyVisit: [],
      etiquetteTip: '',
    });
    expect(obj.culture).toEqual({ cuisine: [], traditions: [], music: [], landmarks: [] });
  });
});

describe('renderSkeletonYaml', () => {
  it('includes the TODO header with minimums and parses back to the object', () => {
    const yaml = renderSkeletonYaml({
      auto,
      wikipediaExtract: 'Nigeria is a country in West Africa.',
      imageCandidates: ['https://img/1', 'https://img/2'],
    });
    expect(yaml).toContain('# AUTO-GENERATED');
    expect(yaml).toContain('facts: >=4');
    expect(yaml).toContain('gallery: exactly 9');
    expect(yaml).toContain('Nigeria is a country in West Africa.');
    expect(yaml).toContain('https://img/1');

    const round = parseYaml(yaml) as { code: string; facts: unknown[] };
    expect(round.code).toBe('NG');
    expect(round.facts).toEqual([]);
  });

  it('omits the Wikipedia/Unsplash sections when there is nothing to suggest', () => {
    const yaml = renderSkeletonYaml({ auto });
    expect(yaml).not.toContain('Wikipedia extract');
    expect(yaml).not.toContain('Unsplash image candidates');
  });

  it('wraps a long extract across multiple comment lines', () => {
    const long = Array.from({ length: 40 }, (_, i) => `word${i}`).join(' ');
    const yaml = renderSkeletonYaml({ auto, wikipediaExtract: long });
    const wrapped = yaml.split('\n').filter((l) => /^#\s{3}word/.test(l));
    expect(wrapped.length).toBeGreaterThan(1);
  });
});
