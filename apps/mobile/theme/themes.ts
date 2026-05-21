// Mobile-side composition of @roamer/tokens into Unistyles AppThemes.
// Pattern mirrors /home/abioye/tenda/tenda-app/apps/mobile/theme/.

import { lightTheme as roamerLight, darkTheme as roamerDark } from '@roamer/tokens';
import type { AppTheme } from '@roamer/tokens';

export type { AppTheme };

export const lightTheme: AppTheme = roamerLight;
export const darkTheme: AppTheme = roamerDark;
