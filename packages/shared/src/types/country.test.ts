import { describe, it, expectTypeOf } from 'vitest';
import type {
  CountryFact,
  CultureInfo,
  GalleryImage,
  Currency,
  Landmark,
} from './country';
import type { FactCategory } from '../enums/fact-category';

// These are pure structural-typing tests — they fail at compile time, not
// at runtime, so the bodies are minimal. The point is to lock down the
// public shape so accidental breakages of the country JSON contract show up
// in `pnpm check-types`.

describe('country types', () => {
  it('CountryFact.category narrows to FactCategory', () => {
    expectTypeOf<CountryFact['category']>().toEqualTypeOf<FactCategory>();
  });

  it('CountryFact.id/title/content are strings', () => {
    expectTypeOf<CountryFact['id']>().toBeString();
    expectTypeOf<CountryFact['title']>().toBeString();
    expectTypeOf<CountryFact['content']>().toBeString();
  });

  it('CultureInfo nests Landmark[]', () => {
    expectTypeOf<CultureInfo['landmarks']>().toEqualTypeOf<Landmark[]>();
    expectTypeOf<CultureInfo['cuisine']>().toEqualTypeOf<string[]>();
    expectTypeOf<CultureInfo['traditions']>().toEqualTypeOf<string[]>();
    expectTypeOf<CultureInfo['music']>().toEqualTypeOf<string[]>();
  });

  it('Landmark fields are all strings', () => {
    expectTypeOf<Landmark>().toEqualTypeOf<{
      name: string;
      description: string;
      imageUrl: string;
    }>();
  });

  it('GalleryImage fields are all strings', () => {
    expectTypeOf<GalleryImage>().toEqualTypeOf<{
      url: string;
      caption: string;
      credit: string;
    }>();
  });

  it('Currency fields are all strings', () => {
    expectTypeOf<Currency>().toEqualTypeOf<{
      code: string;
      name: string;
      symbol: string;
    }>();
  });

  it('valid sample values construct without TS errors', () => {
    const fact: CountryFact = {
      id: '1',
      title: 'Volcanoes',
      content: 'Many',
      category: 'geography',
    };
    const culture: CultureInfo = {
      cuisine: [],
      traditions: [],
      music: [],
      landmarks: [{ name: 'Fuji', description: '', imageUrl: '' }],
    };
    const currency: Currency = { code: 'JPY', name: 'Yen', symbol: '¥' };
    const gallery: GalleryImage = { url: '', caption: '', credit: '' };
    // Use the values to keep the linter happy.
    expectTypeOf(fact).toMatchTypeOf<CountryFact>();
    expectTypeOf(culture).toMatchTypeOf<CultureInfo>();
    expectTypeOf(currency).toMatchTypeOf<Currency>();
    expectTypeOf(gallery).toMatchTypeOf<GalleryImage>();
  });
});
