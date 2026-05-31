// Mobile-side composition of @wandolo/tokens into Unistyles AppThemes.
// Pattern mirrors /home/abioye/tenda/tenda-app/apps/mobile/theme/.

import { lightTheme as wandoloLight, darkTheme as wandoloDark } from '@wandolo/tokens';
import type { AppTheme } from '@wandolo/tokens';

export type { AppTheme };

export const lightTheme: AppTheme = wandoloLight;
export const darkTheme: AppTheme = wandoloDark;
