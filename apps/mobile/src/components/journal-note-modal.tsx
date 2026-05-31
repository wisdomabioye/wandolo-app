// Bottom-sheet-style note prompt for "save to journal". Reuses the same
// Modal + Card pattern as `EditProfileModal` so the look-and-feel stays
// consistent without pulling in @gorhom/bottom-sheet just for one screen.

import { useEffect, useState } from 'react';
import { Modal, Pressable, TextInput, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { JOURNAL_NOTE_MAX } from '@wandolo/shared';
import { Button } from './button';
import { Card } from './card';
import { Body, Caption, Title2 } from './typography';

export interface JournalNoteModalProps {
  visible: boolean;
  initialNote: string | null;
  loading?: boolean;
  /** `Save` with the typed note (may be empty string → treated as null). */
  onSave: (note: string | null) => void;
  /** `Skip` saves without a note (or keeps the existing note unchanged when editing). */
  onSkip: () => void;
  onCancel: () => void;
}

export function JournalNoteModal({
  visible,
  initialNote,
  loading = false,
  onSave,
  onSkip,
  onCancel,
}: JournalNoteModalProps) {
  const { theme } = useUnistyles();
  const [value, setValue] = useState(initialNote ?? '');

  useEffect(() => {
    if (visible) setValue(initialNote ?? '');
  }, [visible, initialNote]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable
        style={{
          flex: 1,
          backgroundColor: theme.colors.surface.overlay,
          alignItems: 'center',
          justifyContent: 'center',
          padding: theme.spacing.lg,
        }}
        onPress={onCancel}
      >
        <Pressable onPress={() => {}}>
          <Card elevation="raised" style={{ width: '100%', gap: theme.spacing.base }}>
            <View style={{ gap: theme.spacing.xs }}>
              <Title2>Add a note?</Title2>
              <Body color={theme.colors.content.secondary}>
                Optional — note what stuck with you (up to {JOURNAL_NOTE_MAX} chars).
              </Body>
            </View>
            {/* Input + its counter read as ONE unit — tighter inner gap
                keeps the counter visually anchored to the TextInput. */}
            <View style={{ gap: theme.spacing.xs }}>
              <TextInput
                value={value}
                onChangeText={setValue}
                placeholder="Best meal of my life…"
                placeholderTextColor={theme.colors.content.tertiary}
                maxLength={JOURNAL_NOTE_MAX}
                autoFocus
                multiline
                style={{
                  minHeight: 80,
                  padding: theme.spacing.base,
                  borderRadius: theme.radius.lg,
                  backgroundColor: theme.colors.surface.inset,
                  color: theme.colors.content.primary,
                  fontSize: 16,
                  textAlignVertical: 'top',
                }}
              />
              <Caption color={theme.colors.content.tertiary}>
                {value.length}/{JOURNAL_NOTE_MAX}
              </Caption>
            </View>
            <View style={{ gap: theme.spacing.sm }}>
              <Button
                label="Save"
                block
                loading={loading}
                onPress={() => onSave(value.trim().length === 0 ? null : value.trim())}
              />
              <Button label="Skip" variant="ghost" block disabled={loading} onPress={onSkip} />
            </View>
          </Card>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
