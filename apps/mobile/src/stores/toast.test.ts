import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_TIMEOUT_MS, useToastStore } from './toast';

beforeEach(() => useToastStore.getState().clear());
afterEach(() => useToastStore.getState().clear());

describe('useToastStore', () => {
  it('starts with an empty queue', () => {
    expect(useToastStore.getState().queue).toEqual([]);
  });

  it('push() appends a toast with default tone + timeout', () => {
    const id = useToastStore.getState().push({ message: 'Hi' });
    const q = useToastStore.getState().queue;
    expect(q).toHaveLength(1);
    expect(q[0]!.id).toBe(id);
    expect(q[0]!.tone).toBe('info');
    expect(q[0]!.timeoutMs).toBe(DEFAULT_TIMEOUT_MS);
  });

  it('push() respects overrides', () => {
    useToastStore.getState().push({ message: '+10 XP', tone: 'xp', timeoutMs: 1000 });
    const q = useToastStore.getState().queue;
    expect(q[0]!.tone).toBe('xp');
    expect(q[0]!.timeoutMs).toBe(1000);
  });

  it('dismiss() removes the toast by id', () => {
    const a = useToastStore.getState().push({ message: 'A' });
    const b = useToastStore.getState().push({ message: 'B' });
    useToastStore.getState().dismiss(a);
    const q = useToastStore.getState().queue;
    expect(q).toHaveLength(1);
    expect(q[0]!.id).toBe(b);
  });

  it('clear() wipes everything', () => {
    useToastStore.getState().push({ message: 'A' });
    useToastStore.getState().push({ message: 'B' });
    useToastStore.getState().clear();
    expect(useToastStore.getState().queue).toEqual([]);
  });
});
