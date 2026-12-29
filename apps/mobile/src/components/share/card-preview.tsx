// Shows a card before it goes out, and sends it to the share sheet.

import { useRef, useState } from 'react';
import { Modal, ScrollView, useWindowDimensions, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Button } from '@/components/button';
import { Caption } from '@/components/typography';
import type { CardContent } from '@/share/cards';
import { sharePicture } from '@/share/share-picture';
import { ShareCard } from './share-card';

export function CardPreview({
  content,
  onClose,
}: {
  /** The card on show; `null` while closed. */
  content: CardContent | null;
  onClose: () => void;
}) {
  const { theme } = useUnistyles();
  const { width } = useWindowDimensions();
  const card = useRef<View>(null);
  const [state, setState] = useState<'ready' | 'sharing' | 'failed'>('ready');
  /** Raised by each close, so that a share still under way is forgotten. */
  const visit = useRef(0);

  async function share() {
    const started = visit.current;
    setState('sharing');
    const outcome = await sharePicture(card).then(
      () => 'ready' as const,
      () => 'failed' as const,
    );
    if (visit.current === started) setState(outcome);
  }

  function close() {
    visit.current += 1;
    setState('ready');
    onClose();
  }

  return (
    <Modal visible={content !== null} animationType="fade" onRequestClose={close}>
      <ScrollView
        // Darker than the card, so that its edges show.
        style={{ backgroundColor: theme.colors.surface.inset }}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          padding: theme.spacing.lg,
          gap: theme.spacing.base,
        }}
      >
        {content ? (
          <ShareCard ref={card} content={content} width={width - theme.spacing.lg * 2} />
        ) : null}
        <View style={{ gap: theme.spacing.sm }}>
          {state === 'failed' ? (
            <Caption color={theme.colors.feedback.danger.base} style={{ textAlign: 'center' }}>
              Couldn’t share the card. Try again.
            </Caption>
          ) : null}
          <Button label="Share" block loading={state === 'sharing'} onPress={() => void share()} />
          <Button label="Close" variant="ghost" block onPress={close} />
        </View>
      </ScrollView>
    </Modal>
  );
}
