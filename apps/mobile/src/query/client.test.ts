import { describe, expect, it } from 'vitest';
import { createQueryClient } from './client';

describe('createQueryClient', () => {
  it('runs queries and mutations without waiting for a network', () => {
    const defaults = createQueryClient().getDefaultOptions();
    expect(defaults.queries?.networkMode).toBe('always');
    expect(defaults.mutations?.networkMode).toBe('always');
  });
});
