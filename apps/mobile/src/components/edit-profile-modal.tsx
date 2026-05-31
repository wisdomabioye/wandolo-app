// D-15 — Edit-profile modal. Today: display-name editor.
// Avatar upload lands with R2 wiring (M-* / N-* phase).
//
// Validation mirrors @wandolo/shared's UpdateUserMeRequestSchema:
//   - 1..50 chars after trim (DISPLAY_NAME_MIN/MAX)
//   - server may also profanity-reject (V1 stub → always clean)
// Errors from PATCH /users/me surface via the `error` prop the caller wires.

import { useEffect, useState } from 'react';
import { Modal, Pressable, TextInput, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { DISPLAY_NAME_MAX, DISPLAY_NAME_MIN } from '@wandolo/shared';
import { Button } from './button';
import { Card } from './card';
import { Body, Caption, Title2 } from './typography';

export interface EditProfileModalProps {
  visible: boolean;
  initialDisplayName: string;
  onSubmit: (displayName: string) => void;
  onCancel: () => void;
  loading?: boolean;
  /** Server- or client-side error to surface under the input. */
  error?: string | null;
}

export function EditProfileModal({
  visible,
  initialDisplayName,
  onSubmit,
  onCancel,
  loading = false,
  error,
}: EditProfileModalProps) {
  const { theme } = useUnistyles();
  const [value, setValue] = useState(initialDisplayName);

  // Re-sync when the modal opens — the user may have updated the profile
  // elsewhere between opens.
  useEffect(() => {
    if (visible) setValue(initialDisplayName);
  }, [visible, initialDisplayName]);

  const trimmed = value.trim();
  const lengthOk = trimmed.length >= DISPLAY_NAME_MIN && trimmed.length <= DISPLAY_NAME_MAX;
  const changed = trimmed !== initialDisplayName.trim();
  const canSubmit = lengthOk && changed && !loading;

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
              <Title2>Edit display name</Title2>
              <Body color={theme.colors.content.secondary}>
                Shown next to your avatar in the journal and on shared maps.
              </Body>
            </View>
            {/* Input + its counter/error read as ONE unit — tighter inner
                gap keeps the Caption visually anchored to the TextInput
                rather than floating between the input and the buttons. */}
            <View style={{ gap: theme.spacing.xs }}>
              <TextInput
                value={value}
                onChangeText={setValue}
                placeholder="Display name"
                placeholderTextColor={theme.colors.content.tertiary}
                maxLength={DISPLAY_NAME_MAX}
                autoFocus
                autoCorrect={false}
                style={{
                  height: 44,
                  paddingHorizontal: theme.spacing.base,
                  borderRadius: theme.radius.lg,
                  backgroundColor: theme.colors.surface.inset,
                  color: theme.colors.content.primary,
                  fontSize: 16,
                }}
              />
              <Caption
                color={
                  error
                    ? theme.colors.feedback.danger.base
                    : theme.colors.content.tertiary
                }
              >
                {error ?? `${trimmed.length}/${DISPLAY_NAME_MAX}`}
              </Caption>
            </View>
            <View style={{ gap: theme.spacing.sm }}>
              <Button
                label="Save"
                block
                disabled={!canSubmit}
                loading={loading}
                onPress={() => onSubmit(trimmed)}
              />
              <Button
                label="Cancel"
                variant="ghost"
                block
                disabled={loading}
                onPress={onCancel}
              />
            </View>
          </Card>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
