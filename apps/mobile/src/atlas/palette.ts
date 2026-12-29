// The atlas look, "night atlas" and its daytime counterpart. Continents have
// their own hue; how well a country is known sets how light it is.

import { CONTINENTS, type Continent } from '@wandolo/shared';
import { colors, type ColorScheme } from '@wandolo/tokens';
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
  depth: GlobeDepth;
}

/** What keeps the globe from looking like a flat cut-out; each is 0–1. */
export interface GlobeDepth {
  /** How much the side away from the light darkens. */
  shade: number;
  /** How much neighbouring countries differ in tone. */
  variation: number;
  /** Strength of the latitude and longitude lines. */
  grid: number;
  /** Strength of the haze at the edge of the globe. */
  haze: number;
}

/** The colours shared with the rest of the app. */
const themed = (scheme: ColorScheme) => ({
  space: scheme.surface.background,
  text: scheme.content.primary,
  textDim: scheme.content.secondary,
  panel: scheme.surface.card,
});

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
  // The second of two countries being compared.
  other: '#8B5CF6',
  correct: '#2FD07A',
  wrong: '#F0506E',
  // The player's own map.
  been: '#0FB5A6',
  wanted: '#E8439A',
};

export const DARK_ATLAS: AtlasPalette = {
  ...themed(colors.dark),
  ocean: ['#1B3A6B', '#0A1530'],
  glow: '#4C8DFF',
  star: '#C9D6FF',
  border: '#0A1530',
  mastered: '#FFD166',
  land: landOf({
    unseen: { lighten: -0.07, strength: 0.95 },
    seen: { lighten: 0, strength: 1 },
    mastered: { lighten: 0.08, strength: 1 },
  }),
  marks: MARKS,
  depth: { shade: 0.55, variation: 0.09, grid: 0.1, haze: 0.55 },
};

export const LIGHT_ATLAS: AtlasPalette = {
  ...themed(colors.light),
  ocean: ['#BFE0FF', '#7FB6EE'],
  glow: '#6FB1FF',
  star: null,
  border: '#FFFFFF',
  mastered: '#E09B00',
  land: landOf({
    unseen: { lighten: 0.09, strength: 0.7 },
    seen: { lighten: 0, strength: 1 },
    mastered: { lighten: -0.11, strength: 1 },
  }),
  marks: MARKS,
  depth: { shade: 0.18, variation: 0.05, grid: 0.12, haze: 0.3 },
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
