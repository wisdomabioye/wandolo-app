// In-app toast queue (I-08). Zustand store + a `<ToastHost>` rendering the
// active toast at the bottom of the screen.
//
// Toasts auto-dismiss after `DEFAULT_TIMEOUT_MS` or on user dismissal.

import { create } from 'zustand';

export type ToastTone = 'xp' | 'level-up' | 'achievement' | 'info' | 'error';

export interface ToastInput {
  message: string;
  /** Drives icon + accent color. */
  tone?: ToastTone;
  /** Auto-dismiss after this many ms. Defaults to 2400. Pass 0 for sticky. */
  timeoutMs?: number;
}

export interface Toast extends Required<ToastInput> {
  id: string;
}

export interface ToastState {
  queue: Toast[];
  push(input: ToastInput): string;
  dismiss(id: string): void;
  clear(): void;
}

export const DEFAULT_TIMEOUT_MS = 2400;

export const useToastStore = create<ToastState>((set, get) => ({
  queue: [],
  push: (input) => {
    const id = `toast-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    const toast: Toast = {
      id,
      message: input.message,
      tone: input.tone ?? 'info',
      timeoutMs: input.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    };
    set({ queue: [...get().queue, toast] });
    return id;
  },
  dismiss: (id) => set({ queue: get().queue.filter((t) => t.id !== id) }),
  clear: () => set({ queue: [] }),
}));
