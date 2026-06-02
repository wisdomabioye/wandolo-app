// ToastHost — renders the current toast queue at the bottom of the screen.
// Auto-dismisses each toast after `timeoutMs`. Tap to dismiss early.

import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { Award, Sparkles, TrendingUp, XCircle } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Body } from './typography';
import { useToastStore, type Toast } from '@/stores/toast';

const ICONS: Record<Toast['tone'], LucideIcon> = {
  xp: Sparkles,
  'level-up': TrendingUp,
  achievement: Award,
  info: Sparkles,
  error: XCircle,
};

export function ToastHost() {
  const queue = useToastStore((s) => s.queue);
  if (queue.length === 0) return null;
  return (
    <SafeAreaView
      edges={['bottom']}
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}
    >
      <View
        pointerEvents="box-none"
        style={{ alignItems: 'center', paddingBottom: 16, gap: 8 }}
      >
        {queue.map((t) => (
          <ToastItem key={t.id} toast={t} />
        ))}
      </View>
    </SafeAreaView>
  );
}

function ToastItem({ toast }: { toast: Toast }) {
  const { theme } = useUnistyles();
  const dismiss = useToastStore((s) => s.dismiss);
  useEffect(() => {
    if (toast.timeoutMs <= 0) return;
    const id = setTimeout(() => dismiss(toast.id), toast.timeoutMs);
    return () => clearTimeout(id);
  }, [toast.id, toast.timeoutMs, dismiss]);

  const Icon = ICONS[toast.tone];
  const palette = paletteFor(toast.tone, theme.colors);
  return (
    <Pressable accessibilityRole="button" onPress={() => dismiss(toast.id)}>
      <View
        accessibilityLabel={toast.message}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.sm,
          paddingHorizontal: theme.spacing.base,
          paddingVertical: theme.spacing.sm,
          borderRadius: theme.radius.pill,
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: 1,
          maxWidth: 320,
        }}
      >
        <Icon size={18} color={palette.fg} strokeWidth={2.5} />
        {/* Single row: shrink + clip so a long message (level-up text, an
            achievement title) never wraps to a second line. */}
        <Body color={palette.fg} numberOfLines={1} style={{ flexShrink: 1 }}>
          {toast.message}
        </Body>
      </View>
    </Pressable>
  );
}

function paletteFor(
  tone: Toast['tone'],
  c: ReturnType<typeof useUnistyles>['theme']['colors'],
): { bg: string; fg: string; border: string } {
  switch (tone) {
    case 'xp':
      return {
        bg: c.feedback.warning.surface,
        fg: c.feedback.warning.base,
        border: c.feedback.warning.base,
      };
    case 'level-up':
      return {
        bg: c.brand.primarySurface,
        fg: c.brand.primary,
        border: c.brand.primaryBorder,
      };
    case 'achievement':
      return {
        bg: c.feedback.success.surface,
        fg: c.feedback.success.base,
        border: c.feedback.success.base,
      };
    case 'error':
      return {
        bg: c.feedback.danger.surface,
        fg: c.feedback.danger.base,
        border: c.feedback.danger.base,
      };
    case 'info':
    default:
      return {
        bg: c.surface.card,
        fg: c.content.primary,
        border: c.border.subtle,
      };
  }
}
