// Wandolo design tokens — "Night atlas"
// Structure follows the Tenda mobile theme pattern (semantic groupings,
// tone() factory for paired colors). Raw palette values come from
// Wandolo-wireframe/tokens.jsx; semantic mapping is owned here.

type FontWeightToken = '400' | '500' | '600' | '700';

export interface Tone {
  base: string;
  surface: string;
  text: string;
  border: string;
}

export interface TextStyleToken {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  fontWeight: FontWeightToken;
  letterSpacing?: number;
}

export interface ColorScheme {
  surface: {
    background: string;
    backgroundAlt: string;
    card: string;
    cardElevated: string;
    inset: string;
    overlay: string;
    navbar: string;
    tabBar: string;
    sheet: string;
    modal: string;
    pressed: string;
    inverse: string;
  };
  brand: {
    primary: string;
    primaryPressed: string;
    primarySurface: string;
    primaryBorder: string;
    onPrimary: string;
    focusRing: string;
  };
  content: {
    primary: string;
    secondary: string;
    tertiary: string;
    quaternary: string;
    inverse: string;
    link: string;
    disabled: string;
    placeholder: string;
  };
  border: {
    subtle: string;
    default: string;
    strong: string;
    divider: string;
    input: string;
    inputActive: string;
    inputError: string;
    inverse: string;
  };
  control: {
    inputBackground: string;
    inputBackgroundDisabled: string;
    inputText: string;
    inputPlaceholder: string;
    inputLabel: string;
    inputHelp: string;
    selectedBackground: string;
    selectedBorder: string;
    disabledBackground: string;
    disabledText: string;
    disabledBorder: string;
  };
  feedback: {
    success: Tone;
    warning: Tone;
    danger: Tone;
    info: Tone;
  };
  navigation: {
    headerBackground: string;
    headerBorder: string;
    tabBarBackground: string;
    tabBarBorder: string;
    iconActive: string;
    iconInactive: string;
  };
  utility: {
    scrim: string;
  };
  // Wandolo-specific: XP / progression highlight (saffron) used by
  // XP toast, level-up modal, achievement badges, streak fire.
  xp: {
    base: string;
    surface: string;
    text: string;
    border: string;
  };
  // Wandolo-specific: jade used for explored-state markers + success.
  explored: {
    base: string;
    surface: string;
    text: string;
    border: string;
  };
}

const tone = (base: string, surface: string, text: string, border: string): Tone => ({
  base,
  surface,
  text,
  border,
});

// Raw palette — "Night atlas": cool paper by day, deep navy by night.
// Persimmon = main buttons and selection · Jade =
// explored/success · Saffron = XP · Slate = info
const palette = {
  // surfaces (light: morning sky)
  paper: '#EEF3FF',
  paperAlt: '#E2E9F9',
  surface: '#FAFCFF',
  elevated: '#FFFFFF',
  // ink (navy)
  ink: '#101828',
  ink2: '#3A4763',
  ink3: '#66728F',
  ink4: '#A3AECA',
  // brand
  persimmon: '#E15A1F',
  persimmonPressed: '#8C2E0E',
  // status
  jade: '#14704F',
  jadeSoft: '#D5ECE2',
  saffron: '#E3A22B',
  saffronSoft: '#FAEBC6',
  slate: '#2E4A66',
  slateSoft: '#D9E2F0',
  error: '#C53A28',
  // dark mode
  dark: {
    paper: '#070B1A',
    paperAlt: '#0E1530',
    surface: '#121A33',
    elevated: '#1A2444',
    ink: '#F4F6FF',
    ink2: '#B7C1E0',
    ink3: '#8490B5',
    ink4: '#4D5A80',
    persimmon: '#FF7544',
    persimmonPressed: '#FFB494',
    jade: '#4DBE94',
    jadeSoft: '#143A36',
    saffron: '#EFBC5C',
    saffronSoft: '#38301F',
    slate: '#92AEC8',
    slateSoft: '#1B2A47',
    error: '#E8806E',
  },
} as const;

export const colors: { light: ColorScheme; dark: ColorScheme } = {
  light: {
    surface: {
      background: palette.paper,
      backgroundAlt: palette.paperAlt,
      card: palette.surface,
      cardElevated: palette.elevated,
      inset: palette.paperAlt,
      overlay: 'rgba(238,243,255,0.80)',
      navbar: 'rgba(238,243,255,0.92)',
      tabBar: palette.elevated,
      sheet: palette.elevated,
      modal: palette.elevated,
      pressed: 'rgba(16,24,40,0.05)',
      inverse: palette.ink,
    },
    brand: {
      primary: palette.persimmon,
      primaryPressed: palette.persimmonPressed,
      primarySurface: 'rgba(225,90,31,0.10)',
      primaryBorder: 'rgba(225,90,31,0.32)',
      onPrimary: palette.paper,
      focusRing: 'rgba(225,90,31,0.34)',
    },
    content: {
      primary: palette.ink,
      secondary: palette.ink2,
      tertiary: palette.ink3,
      quaternary: palette.ink4,
      inverse: palette.paper,
      link: palette.persimmon,
      disabled: palette.ink4,
      placeholder: palette.ink3,
    },
    border: {
      subtle: 'rgba(16,24,40,0.05)',
      default: 'rgba(16,24,40,0.07)',
      strong: 'rgba(16,24,40,0.14)',
      divider: 'rgba(16,24,40,0.05)',
      input: 'rgba(16,24,40,0.14)',
      inputActive: palette.persimmon,
      inputError: palette.error,
      inverse: 'rgba(214,224,255,0.22)',
    },
    control: {
      inputBackground: palette.paperAlt,
      inputBackgroundDisabled: 'rgba(16,24,40,0.04)',
      inputText: palette.ink,
      inputPlaceholder: palette.ink3,
      inputLabel: palette.ink2,
      inputHelp: palette.ink3,
      selectedBackground: 'rgba(225,90,31,0.10)',
      selectedBorder: 'rgba(225,90,31,0.32)',
      disabledBackground: 'rgba(16,24,40,0.04)',
      disabledText: palette.ink4,
      disabledBorder: 'rgba(16,24,40,0.07)',
    },
    feedback: {
      success: tone(palette.jade, palette.jadeSoft, '#0C4F38', 'rgba(20,112,79,0.30)'),
      warning: tone(palette.saffron, palette.saffronSoft, '#8D5209', 'rgba(227,162,43,0.30)'),
      danger: tone(palette.error, '#F4DCD8', '#7A2317', 'rgba(197,58,40,0.30)'),
      info: tone(palette.slate, palette.slateSoft, '#1B2D40', 'rgba(46,74,102,0.30)'),
    },
    navigation: {
      headerBackground: 'rgba(238,243,255,0.92)',
      headerBorder: 'rgba(16,24,40,0.05)',
      tabBarBackground: palette.elevated,
      tabBarBorder: 'rgba(16,24,40,0.07)',
      iconActive: palette.persimmon,
      iconInactive: palette.ink3,
    },
    utility: {
      scrim: 'rgba(16,24,40,0.48)',
    },
    xp: tone(palette.saffron, palette.saffronSoft, '#8D5209', 'rgba(227,162,43,0.32)'),
    explored: tone(palette.jade, palette.jadeSoft, '#0C4F38', 'rgba(20,112,79,0.30)'),
  },
  dark: {
    surface: {
      background: palette.dark.paper,
      backgroundAlt: palette.dark.paperAlt,
      card: palette.dark.surface,
      cardElevated: palette.dark.elevated,
      inset: palette.dark.paperAlt,
      overlay: 'rgba(7,11,26,0.72)',
      navbar: 'rgba(7,11,26,0.90)',
      tabBar: palette.dark.surface,
      sheet: palette.dark.elevated,
      modal: palette.dark.elevated,
      pressed: 'rgba(214,224,255,0.06)',
      inverse: palette.dark.ink,
    },
    brand: {
      primary: palette.dark.persimmon,
      primaryPressed: palette.dark.persimmonPressed,
      primarySurface: 'rgba(255,117,68,0.14)',
      primaryBorder: 'rgba(255,117,68,0.34)',
      onPrimary: palette.dark.paper,
      focusRing: 'rgba(255,117,68,0.42)',
    },
    content: {
      primary: palette.dark.ink,
      secondary: palette.dark.ink2,
      tertiary: palette.dark.ink3,
      quaternary: palette.dark.ink4,
      inverse: palette.dark.paper,
      link: palette.dark.persimmon,
      disabled: palette.dark.ink4,
      placeholder: palette.dark.ink3,
    },
    border: {
      subtle: 'rgba(214,224,255,0.06)',
      default: 'rgba(214,224,255,0.08)',
      strong: 'rgba(214,224,255,0.18)',
      divider: 'rgba(214,224,255,0.06)',
      input: 'rgba(214,224,255,0.18)',
      inputActive: palette.dark.persimmon,
      inputError: palette.dark.error,
      inverse: 'rgba(255,255,255,0.14)',
    },
    control: {
      inputBackground: palette.dark.paperAlt,
      inputBackgroundDisabled: 'rgba(214,224,255,0.04)',
      inputText: palette.dark.ink,
      inputPlaceholder: palette.dark.ink3,
      inputLabel: palette.dark.ink2,
      inputHelp: palette.dark.ink3,
      selectedBackground: 'rgba(255,117,68,0.14)',
      selectedBorder: 'rgba(255,117,68,0.34)',
      disabledBackground: 'rgba(214,224,255,0.04)',
      disabledText: palette.dark.ink4,
      disabledBorder: 'rgba(214,224,255,0.08)',
    },
    feedback: {
      success: tone(palette.dark.jade, palette.dark.jadeSoft, '#A8E0CA', 'rgba(77,190,148,0.32)'),
      warning: tone(palette.dark.saffron, palette.dark.saffronSoft, '#F5D690', 'rgba(239,188,92,0.32)'),
      danger: tone(palette.dark.error, 'rgba(232,128,110,0.14)', '#F4B8AE', 'rgba(232,128,110,0.32)'),
      info: tone(palette.dark.slate, palette.dark.slateSoft, '#C3D2E0', 'rgba(146,174,200,0.32)'),
    },
    navigation: {
      headerBackground: 'rgba(7,11,26,0.90)',
      headerBorder: 'rgba(214,224,255,0.08)',
      tabBarBackground: palette.dark.surface,
      tabBarBorder: 'rgba(214,224,255,0.08)',
      iconActive: palette.dark.persimmon,
      iconInactive: palette.dark.ink3,
    },
    utility: {
      scrim: 'rgba(0,0,0,0.65)',
    },
    xp: tone(palette.dark.saffron, palette.dark.saffronSoft, '#F5D690', 'rgba(239,188,92,0.34)'),
    explored: tone(palette.dark.jade, palette.dark.jadeSoft, '#A8E0CA', 'rgba(77,190,148,0.32)'),
  },
};

export const spacing = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 24,
  xl: 32,
  '2xl': 48,
  '3xl': 64,
} as const;

export const radius = {
  none: 0,
  sm: 6,
  md: 10,
  lg: 16,
  xl: 22,
  '2xl': 28,
  card: 16,
  sheet: 22,
  control: 10,
  pill: 999,
} as const;

const fontWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const satisfies Record<string, FontWeightToken>;

const fonts = {
  display: {
    regular: 'InstrumentSerif-Regular',
    italic: 'InstrumentSerif-Italic',
  },
  body: {
    regular: 'Geist-Regular',
    medium: 'Geist-Medium',
    semibold: 'Geist-SemiBold',
    bold: 'Geist-Bold',
  },
  mono: {
    regular: 'GeistMono-Regular',
    medium: 'GeistMono-Medium',
  },
} as const;

export const typography = {
  fonts,
  weights: fontWeights,
  styles: {
    display1: {
      fontFamily: fonts.display.regular,
      fontSize: 60,
      lineHeight: 60,
      fontWeight: fontWeights.regular,
      letterSpacing: -1.4,
    } satisfies TextStyleToken,
    display2: {
      fontFamily: fonts.display.regular,
      fontSize: 44,
      lineHeight: 46,
      fontWeight: fontWeights.regular,
      letterSpacing: -1.0,
    } satisfies TextStyleToken,
    display3: {
      fontFamily: fonts.display.regular,
      fontSize: 32,
      lineHeight: 35,
      fontWeight: fontWeights.regular,
      letterSpacing: -0.6,
    } satisfies TextStyleToken,
    serifMd: {
      fontFamily: fonts.display.regular,
      fontSize: 26,
      lineHeight: 30,
      fontWeight: fontWeights.regular,
      letterSpacing: -0.4,
    } satisfies TextStyleToken,
    serifSm: {
      fontFamily: fonts.display.regular,
      fontSize: 20,
      lineHeight: 24,
      fontWeight: fontWeights.regular,
      letterSpacing: -0.2,
    } satisfies TextStyleToken,
    title1: {
      fontFamily: fonts.body.semibold,
      fontSize: 22,
      lineHeight: 26,
      fontWeight: fontWeights.semibold,
      letterSpacing: -0.4,
    } satisfies TextStyleToken,
    title2: {
      fontFamily: fonts.body.semibold,
      fontSize: 17,
      lineHeight: 21,
      fontWeight: fontWeights.semibold,
      letterSpacing: -0.2,
    } satisfies TextStyleToken,
    title3: {
      fontFamily: fonts.body.semibold,
      fontSize: 15,
      lineHeight: 20,
      fontWeight: fontWeights.semibold,
      letterSpacing: -0.1,
    } satisfies TextStyleToken,
    body: {
      fontFamily: fonts.body.regular,
      fontSize: 15,
      lineHeight: 23,
      fontWeight: fontWeights.regular,
      letterSpacing: -0.1,
    } satisfies TextStyleToken,
    bodySm: {
      fontFamily: fonts.body.regular,
      fontSize: 13,
      lineHeight: 19,
      fontWeight: fontWeights.regular,
    } satisfies TextStyleToken,
    caption: {
      fontFamily: fonts.body.medium,
      fontSize: 12,
      lineHeight: 16,
      fontWeight: fontWeights.medium,
    } satisfies TextStyleToken,
    overline: {
      fontFamily: fonts.body.semibold,
      fontSize: 10,
      lineHeight: 12,
      fontWeight: fontWeights.semibold,
      letterSpacing: 1.6,
    } satisfies TextStyleToken,
    button: {
      fontFamily: fonts.body.semibold,
      fontSize: 15,
      lineHeight: 20,
      fontWeight: fontWeights.semibold,
      letterSpacing: -0.15,
    } satisfies TextStyleToken,
    mono: {
      fontFamily: fonts.mono.medium,
      fontSize: 12,
      lineHeight: 17,
      fontWeight: fontWeights.medium,
    } satisfies TextStyleToken,
    monoSm: {
      fontFamily: fonts.mono.medium,
      fontSize: 10,
      lineHeight: 13,
      fontWeight: fontWeights.medium,
      letterSpacing: 0.3,
    } satisfies TextStyleToken,
  },
} as const;

export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.14,
    shadowRadius: 36,
    elevation: 8,
  },
  glow: {
    shadowColor: palette.persimmon,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 28,
    elevation: 8,
  },
} as const;

export const motion = {
  duration: {
    instant: 90,
    fast: 150,
    normal: 220,
    slow: 320,
    emphasis: 480,
  },
  easing: {
    standard: [0.2, 0, 0, 1] as const,
    entrance: [0, 0, 0, 1] as const,
    exit: [0.4, 0, 1, 1] as const,
    emphasized: [0.2, 0, 0, 1] as const,
  },
  spring: {
    damping: 18,
    stiffness: 200,
    mass: 0.8,
  },
} as const;

export const layers = {
  base: 0,
  header: 10,
  dropdown: 20,
  sheet: 30,
  modal: 40,
  toast: 50,
} as const;

export const breakpoints = {
  xs: 0,
  sm: 390,
  md: 428,
  lg: 768,
  xl: 1024,
} as const;

export type ThemeMode = keyof typeof colors;
export type ThemeColors = (typeof colors)[ThemeMode];
export type Spacing = keyof typeof spacing;
export type Radius = keyof typeof radius;
