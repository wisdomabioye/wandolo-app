// Wandolo design tokens — "Saffron & Slate"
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

// Raw palette — Saffron & Slate (Wandolo-wireframe/tokens.jsx)
// Persimmon = brand primary · Jade = explored/success · Saffron = XP · Slate = info
const palette = {
  // surfaces (light: linen paper)
  paper: '#EEEAE0',
  paperAlt: '#E0D9C7',
  surface: '#F8F4EA',
  elevated: '#FFFEF9',
  // ink (warm near-black w/ aubergine hint)
  ink: '#181410',
  ink2: '#54493D',
  ink3: '#8C8273',
  ink4: '#B5AC9C',
  // brand
  persimmon: '#E15A1F',
  persimmonPressed: '#8C2E0E',
  // status
  jade: '#14704F',
  jadeSoft: '#D2E5DC',
  saffron: '#E3A22B',
  saffronSoft: '#F5E2B7',
  slate: '#2E4A66',
  slateSoft: '#D5DCE5',
  error: '#C53A28',
  // dark mode
  dark: {
    paper: '#131110',
    paperAlt: '#1E1B16',
    surface: '#23201A',
    elevated: '#2B2820',
    ink: '#F0EADC',
    ink2: '#BFB6A4',
    ink3: '#857C6E',
    ink4: '#5A5249',
    persimmon: '#FF7544',
    persimmonPressed: '#FFB494',
    jade: '#4DBE94',
    jadeSoft: '#1F3D31',
    saffron: '#EFBC5C',
    saffronSoft: '#3D2E14',
    slate: '#92AEC8',
    slateSoft: '#22303E',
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
      overlay: 'rgba(238,234,224,0.80)',
      navbar: 'rgba(238,234,224,0.92)',
      tabBar: 'rgba(255,254,249,0.92)',
      sheet: palette.elevated,
      modal: palette.elevated,
      pressed: 'rgba(24,20,16,0.05)',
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
      subtle: 'rgba(24,20,16,0.05)',
      default: 'rgba(24,20,16,0.07)',
      strong: 'rgba(24,20,16,0.14)',
      divider: 'rgba(24,20,16,0.05)',
      input: 'rgba(24,20,16,0.14)',
      inputActive: palette.persimmon,
      inputError: palette.error,
      inverse: 'rgba(240,234,220,0.22)',
    },
    control: {
      inputBackground: palette.paperAlt,
      inputBackgroundDisabled: 'rgba(24,20,16,0.04)',
      inputText: palette.ink,
      inputPlaceholder: palette.ink3,
      inputLabel: palette.ink2,
      inputHelp: palette.ink3,
      selectedBackground: 'rgba(225,90,31,0.10)',
      selectedBorder: 'rgba(225,90,31,0.32)',
      disabledBackground: 'rgba(24,20,16,0.04)',
      disabledText: palette.ink4,
      disabledBorder: 'rgba(24,20,16,0.07)',
    },
    feedback: {
      success: tone(palette.jade, palette.jadeSoft, '#0C4F38', 'rgba(20,112,79,0.30)'),
      warning: tone(palette.saffron, palette.saffronSoft, '#8D5209', 'rgba(227,162,43,0.30)'),
      danger: tone(palette.error, '#F4DCD8', '#7A2317', 'rgba(197,58,40,0.30)'),
      info: tone(palette.slate, palette.slateSoft, '#1B2D40', 'rgba(46,74,102,0.30)'),
    },
    navigation: {
      headerBackground: 'rgba(238,234,224,0.92)',
      headerBorder: 'rgba(24,20,16,0.05)',
      tabBarBackground: 'rgba(255,254,249,0.92)',
      tabBarBorder: 'rgba(24,20,16,0.07)',
      iconActive: palette.persimmon,
      iconInactive: palette.ink3,
    },
    utility: {
      scrim: 'rgba(24,20,16,0.48)',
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
      overlay: 'rgba(19,17,16,0.72)',
      navbar: 'rgba(19,17,16,0.90)',
      tabBar: 'rgba(35,32,26,0.88)',
      sheet: palette.dark.elevated,
      modal: palette.dark.elevated,
      pressed: 'rgba(240,234,220,0.06)',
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
      subtle: 'rgba(240,234,220,0.06)',
      default: 'rgba(240,234,220,0.08)',
      strong: 'rgba(240,234,220,0.18)',
      divider: 'rgba(240,234,220,0.06)',
      input: 'rgba(240,234,220,0.18)',
      inputActive: palette.dark.persimmon,
      inputError: palette.dark.error,
      inverse: 'rgba(255,255,255,0.14)',
    },
    control: {
      inputBackground: palette.dark.paperAlt,
      inputBackgroundDisabled: 'rgba(240,234,220,0.04)',
      inputText: palette.dark.ink,
      inputPlaceholder: palette.dark.ink3,
      inputLabel: palette.dark.ink2,
      inputHelp: palette.dark.ink3,
      selectedBackground: 'rgba(255,117,68,0.14)',
      selectedBorder: 'rgba(255,117,68,0.34)',
      disabledBackground: 'rgba(240,234,220,0.04)',
      disabledText: palette.dark.ink4,
      disabledBorder: 'rgba(240,234,220,0.08)',
    },
    feedback: {
      success: tone(palette.dark.jade, palette.dark.jadeSoft, '#A8E0CA', 'rgba(77,190,148,0.32)'),
      warning: tone(palette.dark.saffron, palette.dark.saffronSoft, '#F5D690', 'rgba(239,188,92,0.32)'),
      danger: tone(palette.dark.error, 'rgba(232,128,110,0.14)', '#F4B8AE', 'rgba(232,128,110,0.32)'),
      info: tone(palette.dark.slate, palette.dark.slateSoft, '#C3D2E0', 'rgba(146,174,200,0.32)'),
    },
    navigation: {
      headerBackground: 'rgba(19,17,16,0.90)',
      headerBorder: 'rgba(240,234,220,0.08)',
      tabBarBackground: 'rgba(35,32,26,0.88)',
      tabBarBorder: 'rgba(240,234,220,0.08)',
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
