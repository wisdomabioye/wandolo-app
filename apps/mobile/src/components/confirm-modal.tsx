// Reusable confirmation modal. Two buttons (confirm / cancel). Used for
// destructive flows (delete account, remove from journal).
//
// Pure presentation: caller owns the visibility + handlers.

import { Modal, Pressable, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Button } from './button';
import { Card } from './card';
import { Body, Title2 } from './typography';

export interface ConfirmModalProps {
  visible: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  visible,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const { theme } = useUnistyles();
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
              <Title2>{title}</Title2>
              {description ? (
                <Body color={theme.colors.content.secondary}>{description}</Body>
              ) : null}
            </View>
            <View style={{ gap: theme.spacing.sm }}>
              <Button
                label={confirmLabel}
                variant={destructive ? 'destructive' : 'primary'}
                block
                loading={loading}
                onPress={onConfirm}
              />
              <Button
                label={cancelLabel}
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
