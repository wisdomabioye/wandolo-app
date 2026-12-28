import * as Haptics from 'expo-haptics';

export const hapticSelect = () => void Haptics.selectionAsync();
export const hapticResult = (correct: boolean) =>
  void Haptics.notificationAsync(
    correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
  );
