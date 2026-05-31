import { describe, it, expect } from 'vitest';
import {
  colors,
  spacing,
  radius,
  typography,
  shadows,
  motion,
  layers,
  breakpoints,
} from './tokens';

describe('Saffron & Slate palette (Wandolo-wireframe/tokens.jsx)', () => {
  it('persimmon brand primary is #E15A1F (light)', () => {
    expect(colors.light.brand.primary).toBe('#E15A1F');
  });

  it('jade explored is #14704F (light)', () => {
    expect(colors.light.explored.base).toBe('#14704F');
  });

  it('saffron XP base is #E3A22B (light)', () => {
    expect(colors.light.xp.base).toBe('#E3A22B');
  });

  it('slate info is #2E4A66 (light feedback.info)', () => {
    expect(colors.light.feedback.info.base).toBe('#2E4A66');
  });

  it('paper background is #EEEAE0 (light)', () => {
    expect(colors.light.surface.background).toBe('#EEEAE0');
  });

  it('ink text is #181410 (light)', () => {
    expect(colors.light.content.primary).toBe('#181410');
  });

  it('dark mode persimmon is #FF7544', () => {
    expect(colors.dark.brand.primary).toBe('#FF7544');
  });

  it('dark mode paper is #131110', () => {
    expect(colors.dark.surface.background).toBe('#131110');
  });

  it('light and dark color schemes have the same top-level grouping keys', () => {
    const lk = Object.keys(colors.light).sort();
    const dk = Object.keys(colors.dark).sort();
    expect(lk).toEqual(dk);
  });
});

describe('spacing scale', () => {
  it('matches tokens.jsx: xs:4 sm:8 md:12 base:16 lg:24 xl:32 2xl:48 3xl:64', () => {
    expect(spacing).toMatchObject({
      none: 0,
      xs: 4,
      sm: 8,
      md: 12,
      base: 16,
      lg: 24,
      xl: 32,
      '2xl': 48,
      '3xl': 64,
    });
  });

  it('every value is a non-negative integer', () => {
    for (const v of Object.values(spacing)) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('radius scale', () => {
  it('matches tokens.jsx: sm:6 md:10 lg:16 xl:22 2xl:28 pill:999', () => {
    expect(radius.sm).toBe(6);
    expect(radius.md).toBe(10);
    expect(radius.lg).toBe(16);
    expect(radius.xl).toBe(22);
    expect(radius['2xl']).toBe(28);
    expect(radius.pill).toBe(999);
  });

  it('semantic aliases (card, sheet, control) are present', () => {
    expect(radius.card).toBe(16);
    expect(radius.sheet).toBe(22);
    expect(radius.control).toBe(10);
  });
});

describe('typography', () => {
  it('exposes the 14 style entries from the design brief', () => {
    const expected = [
      'display1', 'display2', 'display3',
      'serifMd', 'serifSm',
      'title1', 'title2', 'title3',
      'body', 'bodySm',
      'caption', 'overline',
      'button',
      'mono', 'monoSm',
    ];
    const actual = Object.keys(typography.styles).sort();
    expect(actual).toEqual(expected.sort());
  });

  it('display1 uses Instrument Serif at 60px', () => {
    expect(typography.styles.display1.fontFamily).toBe('InstrumentSerif-Regular');
    expect(typography.styles.display1.fontSize).toBe(60);
  });

  it('body uses Geist Regular at 15px', () => {
    expect(typography.styles.body.fontFamily).toBe('Geist-Regular');
    expect(typography.styles.body.fontSize).toBe(15);
  });

  it('mono uses Geist Mono', () => {
    expect(typography.styles.mono.fontFamily).toBe('GeistMono-Medium');
  });

  it('every style has fontFamily + fontSize + lineHeight + fontWeight', () => {
    for (const [key, s] of Object.entries(typography.styles)) {
      expect(s.fontFamily, key).toBeTypeOf('string');
      expect(s.fontSize, key).toBeTypeOf('number');
      expect(s.lineHeight, key).toBeTypeOf('number');
      expect(['400', '500', '600', '700'], key).toContain(s.fontWeight);
    }
  });
});

describe('shadows', () => {
  it('exposes sm | md | lg | glow', () => {
    expect(shadows.sm).toBeDefined();
    expect(shadows.md).toBeDefined();
    expect(shadows.lg).toBeDefined();
    expect(shadows.glow).toBeDefined();
  });

  it('glow uses the persimmon shadow color', () => {
    expect(shadows.glow.shadowColor).toBe('#E15A1F');
  });

  it('each shadow has the RN-required fields', () => {
    for (const s of [shadows.sm, shadows.md, shadows.lg, shadows.glow]) {
      expect(s.shadowColor).toBeTypeOf('string');
      expect(s.shadowOffset).toMatchObject({ width: expect.any(Number), height: expect.any(Number) });
      expect(s.shadowOpacity).toBeTypeOf('number');
      expect(s.shadowRadius).toBeTypeOf('number');
      expect(s.elevation).toBeTypeOf('number');
    }
  });
});

describe('motion', () => {
  it('exposes named durations from instant to emphasis', () => {
    expect(motion.duration.instant).toBe(90);
    expect(motion.duration.fast).toBe(150);
    expect(motion.duration.normal).toBe(220);
    expect(motion.duration.slow).toBe(320);
    expect(motion.duration.emphasis).toBe(480);
  });

  it('exposes a spring config', () => {
    expect(motion.spring).toMatchObject({
      damping: expect.any(Number),
      stiffness: expect.any(Number),
      mass: expect.any(Number),
    });
  });

  it('exposes easing curves as 4-tuple arrays', () => {
    for (const curve of [motion.easing.standard, motion.easing.entrance, motion.easing.exit, motion.easing.emphasized]) {
      expect(curve).toHaveLength(4);
      curve.forEach((n) => expect(n).toBeTypeOf('number'));
    }
  });
});

describe('layers', () => {
  it('orders from base (lowest) to toast (highest)', () => {
    expect(layers.base).toBeLessThan(layers.header);
    expect(layers.header).toBeLessThan(layers.dropdown);
    expect(layers.dropdown).toBeLessThan(layers.sheet);
    expect(layers.sheet).toBeLessThan(layers.modal);
    expect(layers.modal).toBeLessThan(layers.toast);
  });
});

describe('breakpoints', () => {
  it('starts at 0 for xs and grows monotonically', () => {
    expect(breakpoints.xs).toBe(0);
    expect(breakpoints.sm).toBeGreaterThan(breakpoints.xs);
    expect(breakpoints.md).toBeGreaterThan(breakpoints.sm);
    expect(breakpoints.lg).toBeGreaterThan(breakpoints.md);
    expect(breakpoints.xl).toBeGreaterThan(breakpoints.lg);
  });
});
