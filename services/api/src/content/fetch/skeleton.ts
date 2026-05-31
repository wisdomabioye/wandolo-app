// E-02 — assemble a `content/countries/{code}.yaml` skeleton: auto-filled
// fields populated from the APIs, editorial fields left blank for the author,
// and a header comment with the §F3 minimums + Wikipedia/Unsplash suggestions.

import { stringify as toYaml } from 'yaml';
import { CONTENT_MINIMUMS } from '@wandolo/shared';
import type { AutoFilledCountry } from './sources.js';

export interface SkeletonInputs {
  auto: AutoFilledCountry;
  /** Wikipedia extract — a tagline/whyVisit candidate, not a fact. */
  wikipediaExtract?: string | null;
  /** Unsplash candidate image URLs (author picks hero + gallery). */
  imageCandidates?: readonly string[];
}

/** The object form authors edit (editorial fields blank). */
export function buildCountrySkeletonObject(auto: AutoFilledCountry): Record<string, unknown> {
  return {
    code: auto.code,
    code3: auto.code3,
    name: auto.name,
    officialName: auto.officialName,
    tagline: '',
    continent: auto.continent,
    region: auto.region,
    capital: auto.capital,
    population: auto.population,
    areaKm2: auto.areaKm2,
    flagUrl: auto.flagUrl,
    heroImageUrl: '',
    mapImageUrl: null,
    difficultyLevel: 2,
    languages: auto.languages,
    currencies: auto.currencies,
    timezones: auto.timezones,
    facts: [],
    culture: { cuisine: [], traditions: [], music: [], landmarks: [] },
    gallery: [],
    whyVisit: [],
    etiquetteTip: '',
  };
}

function headerComment(inputs: SkeletonInputs): string {
  const m = CONTENT_MINIMUMS;
  const lines = [
    '# yaml-language-server: $schema=./_schema.json',
    `# AUTO-GENERATED skeleton for ${inputs.auto.name} (${inputs.auto.code}). Fill the`,
    `# editorial fields, then run \`pnpm content:validate\`.`,
    '#',
    '# TODO (required minimums):',
    `#   tagline: one evocative sentence`,
    `#   facts: >=${m.facts} (mix categories: geography/history/culture/nature/economy/trivia)`,
    `#   culture.cuisine/traditions/music: >=${m.cuisine} each; culture.landmarks: >=${m.landmarks}`,
    `#   gallery: exactly ${m.gallery} images (url/caption/credit)`,
    `#   whyVisit: ${m.whyVisitMin}-${m.whyVisitMax} entries; etiquetteTip: 1`,
    `#   heroImageUrl: pick from the Unsplash candidates below`,
  ];
  if (inputs.wikipediaExtract) {
    lines.push('#', '# Wikipedia extract (tagline/whyVisit candidate — DO NOT paste as a fact):');
    for (const chunk of wrap(inputs.wikipediaExtract, 76)) lines.push(`#   ${chunk}`);
  }
  if (inputs.imageCandidates && inputs.imageCandidates.length > 0) {
    lines.push('#', '# Unsplash image candidates (attribution required):');
    for (const url of inputs.imageCandidates) lines.push(`#   ${url}`);
  }
  return lines.join('\n');
}

/** Wrap text to a max line width on word boundaries. */
function wrap(text: string, width: number): string[] {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    if (line.length + w.length + 1 > width) {
      if (line) out.push(line);
      line = w;
    } else {
      line = line ? `${line} ${w}` : w;
    }
  }
  if (line) out.push(line);
  return out;
}

/** Full YAML text (header comment + serialized skeleton). */
export function renderSkeletonYaml(inputs: SkeletonInputs): string {
  const obj = buildCountrySkeletonObject(inputs.auto);
  return `${headerComment(inputs)}\n${toYaml(obj)}`;
}
