// The country picked on a globe, and where the camera should look.

import { useMemo, useState } from 'react';
import { viewOfCountry } from './camera';
import { hapticSelect } from './haptics';
import type { AtlasCountry, CameraTarget, CountryMark } from './types';

export function useCountrySelection(
  initialFocus: () => CameraTarget | null = () => null,
  /** Picked from the start, and looked at instead of `initialFocus`. */
  initialCountry: AtlasCountry | null = null,
) {
  const [selected, setSelected] = useState(initialCountry);
  const [focus, setFocus] = useState(() =>
    initialCountry ? viewOfCountry(initialCountry) : initialFocus(),
  );
  const marks = useMemo<Record<string, CountryMark>>(
    () => (selected ? { [selected.code]: 'selected' } : {}),
    [selected],
  );

  /** Pick a country and fly to it, or clear the pick and stay put. */
  const select = (country: AtlasCountry | null) => {
    if (country) hapticSelect();
    setSelected(country);
    setFocus(country && viewOfCountry(country));
  };

  /** Drop the pick and fly somewhere else. */
  const lookAt = (target: CameraTarget | null) => {
    setSelected(null);
    setFocus(target);
  };

  return { selected, focus, marks, select, lookAt };
}
