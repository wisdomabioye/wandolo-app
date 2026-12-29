import { describe, expect, it } from 'vitest';
import { CONTINENT_VIEWS, continentView } from './continents';

describe('continentView', () => {
  it('returns a new target each time', () => {
    expect(continentView('Africa')).toEqual(CONTINENT_VIEWS.Africa);
    expect(continentView('Africa')).not.toBe(CONTINENT_VIEWS.Africa);
  });

  it('has none for Antarctica', () => {
    expect(continentView('Antarctica')).toBeNull();
  });
});
