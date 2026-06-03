import { describe, expect, it } from 'vitest';
import { UsernameSchema, UpdateUserMeRequestSchema } from './users';
import { RespondFriendRequestSchema, SendFriendRequestSchema } from './friends';

describe('UsernameSchema', () => {
  it('trims + lowercases a valid handle', () => {
    expect(UsernameSchema.parse('  GeoMaster  ')).toBe('geomaster');
  });
  it('accepts letters, digits, underscores (after a leading letter)', () => {
    expect(UsernameSchema.parse('geo_master_99')).toBe('geo_master_99');
  });
  it('rejects too-short, leading-digit, and illegal characters', () => {
    for (const bad of ['ab', '9geo', 'geo-master', 'geo master', 'a'.repeat(21)]) {
      expect(UsernameSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe('SendFriendRequestSchema', () => {
  it('normalizes the username it carries', () => {
    expect(SendFriendRequestSchema.parse({ username: 'GeoMaster' })).toEqual({
      username: 'geomaster',
    });
  });
});

describe('RespondFriendRequestSchema', () => {
  it('accepts only accept/decline', () => {
    expect(RespondFriendRequestSchema.parse({ action: 'accept' }).action).toBe('accept');
    expect(RespondFriendRequestSchema.safeParse({ action: 'ignore' }).success).toBe(false);
  });
});

describe('UpdateUserMeRequestSchema with username', () => {
  it('accepts a username-only update (normalized)', () => {
    expect(UpdateUserMeRequestSchema.parse({ username: 'GeoMaster' })).toMatchObject({
      username: 'geomaster',
    });
  });
  it('still requires at least one field', () => {
    expect(UpdateUserMeRequestSchema.safeParse({}).success).toBe(false);
  });
});
