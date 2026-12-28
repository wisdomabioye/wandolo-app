// The atlas look, "night atlas" and its daytime counterpart. Continents have
// their own hue; how well a country is known sets how light it is.

import { CONTINENTS, type Continent } from '@wandolo/shared';
import { oklch } from './color';
import type { CountryMark, CountryState } from './types';

export interface AtlasPalette {
  space: string;
  ocean: [string, string];
  glow: string;
  star: string | null;
  border: string;
  mastered: string;
  text: string;
  textDim: string;
  panel: string;
  land: Record<Continent, Record<CountryState, string>>;
  marks: Record<CountryMark, string>;
}

/** Each continent's colour in OKLCH, as it looks once seen. Lightness differs
 *  by hue on purpose: amber and lime turn muddy where blue is still vivid. */
const TONES: Record<Continent, { l: number; c: number; hue: number }> = {
  Africa: { l: 0.8, c: 0.16, hue: 72 },
  Asia: { l: 0.71, c: 0.175, hue: 18 },
  Europe: { l: 0.68, c: 0.16, hue: 268 },
  'North America': { l: 0.75, c: 0.15, hue: 162 },
  'South America': { l: 0.83, c: 0.18, hue: 126 },
  Oceania: { l: 0.77, c: 0.13, hue: 215 },
  Antarctica: { l: 0.85, c: 0.02, hue: 260 },
};

/** How a theme shifts a tone for each state. */
type Levels = Record<CountryState, { lighten: number; strength: number }>;

function landOf(levels: Levels): AtlasPalette['land'] {
  const shade = (continent: Continent, state: CountryState) => {
    const { l, c, hue } = TONES[continent];
    return oklch(l + levels[state].lighten, c * levels[state].strength, hue);
  };
  return Object.fromEntries(
    CONTINENTS.map((continent) => [
      continent,
      {
        unseen: shade(continent, 'unseen'),
        seen: shade(continent, 'seen'),
        mastered: shade(continent, 'mastered'),
      },
    ]),
  ) as AtlasPalette['land'];
}

const MARKS: Record<CountryMark, string> = {
  selected: '#FF7A33',
  correct: '#2FD07A',
  wrong: '#F0506E',
};

export const DARK_ATLAS: AtlasPalette = {
  space: '#070B1A',
  ocean: ['#1B3A6B', '#0A1530'],
  glow: '#4C8DFF',
  star: '#C9D6FF',
  border: '#0A1530',
  mastered: '#FFD166',
  text: '#F4F6FF',
  textDim: '#9AA6C8',
  panel: '#121A33',
  land: landOf({
    unseen: { lighten: -0.07, strength: 0.95 },
    seen: { lighten: 0, strength: 1 },
    mastered: { lighten: 0.08, strength: 1 },
  }),
  marks: MARKS,
};

export const LIGHT_ATLAS: AtlasPalette = {
  space: '#EAF2FF',
  ocean: ['#BFE0FF', '#7FB6EE'],
  glow: '#6FB1FF',
  star: null,
  border: '#FFFFFF',
  mastered: '#E09B00',
  text: '#101828',
  textDim: '#51607F',
  panel: '#FFFFFF',
  land: landOf({
    unseen: { lighten: 0.09, strength: 0.7 },
    seen: { lighten: 0, strength: 1 },
    mastered: { lighten: -0.11, strength: 1 },
  }),
  marks: MARKS,
};

export const atlasPalette = (scheme: string | null | undefined): AtlasPalette =>
  scheme === 'light' ? LIGHT_ATLAS : DARK_ATLAS;

/** How one country is painted. `rimStrength` is 0–1: how much the edge shows. */
export interface CountryPaint {
  fill: string;
  rim: string;
  rimStrength: number;
}

export function countryPaint(
  palette: AtlasPalette,
  continent: Continent,
  state: CountryState = 'unseen',
  mark?: CountryMark,
): CountryPaint {
  if (mark) return { fill: palette.marks[mark], rim: palette.text, rimStrength: 1 };
  const mastered = state === 'mastered';
  return {
    fill: palette.land[continent][state],
    rim: mastered ? palette.mastered : palette.border,
    rimStrength: mastered ? 0.95 : 0.6,
  };
}
