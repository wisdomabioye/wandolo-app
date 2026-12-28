import { useUnistyles } from 'react-native-unistyles';
import { atlasPalette, type AtlasPalette } from '@/atlas/palette';

/** The atlas colours for the current light or dark theme. */
export function useAtlasPalette(): AtlasPalette {
  return atlasPalette(useUnistyles().rt.themeName);
}
