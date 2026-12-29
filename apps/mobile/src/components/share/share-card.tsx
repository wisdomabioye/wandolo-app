// The picture that gets shared. It follows the app's light or dark look.

import { forwardRef } from 'react';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { BRAND } from '@wandolo/config';
import { useAtlasPalette } from '@/components/atlas/use-atlas-palette';
import { PuzzleTries } from '@/components/puzzle/puzzle-tries';
import { Body, Caption, Title1 } from '@/components/typography';
import type { CardContent } from '@/share/cards';
import { WorldMap } from './world-map';

const LEGEND_DOT = 10;

export const ShareCard = forwardRef<View, { content: CardContent; width: number }>(
  function ShareCard({ content, width }, ref) {
    const { theme } = useUnistyles();
    const palette = useAtlasPalette();
    const padding = theme.spacing.lg;
    return (
      <View
        ref={ref}
        // Kept as a real view, so that it can be drawn into a picture.
        collapsable={false}
        style={{ width, padding, gap: theme.spacing.base, backgroundColor: palette.space }}
      >
        <View style={{ gap: theme.spacing.xs }}>
          <Caption color={palette.textDim}>{content.eyebrow}</Caption>
          <Title1 color={palette.text}>{content.headline}</Title1>
          {content.caption ? <Body color={palette.textDim}>{content.caption}</Body> : null}
        </View>
        {content.marks ? <WorldMap width={width - padding * 2} marks={content.marks} /> : null}
        {content.legend ? (
          <View style={{ flexDirection: 'row', gap: theme.spacing.base }}>
            {content.legend.map(({ mark, label }) => (
              <View
                key={mark}
                style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}
              >
                <View
                  style={{
                    width: LEGEND_DOT,
                    height: LEGEND_DOT,
                    borderRadius: LEGEND_DOT / 2,
                    backgroundColor: palette.marks[mark],
                  }}
                />
                <Caption color={palette.textDim}>{label}</Caption>
              </View>
            ))}
          </View>
        ) : null}
        {content.puzzle ? <PuzzleTries record={content.puzzle} /> : null}
        <Caption color={theme.colors.brand.primary} style={{ textAlign: 'right' }}>
          {BRAND.appName}
        </Caption>
      </View>
    );
  },
);
