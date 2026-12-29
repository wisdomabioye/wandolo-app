import { describe, expect, it } from 'vitest';
import { placeCodes, setPlace } from './places';
import { emptyProgress, ProgressStateSchema } from './state';
import { exportProgress, parseBackup } from './transfer';

const at = (day: number) => new Date(Date.UTC(2026, 5, day));

describe('the player’s map', () => {
  it('marks a country as one thing or the other, the latest first', () => {
    let state = setPlace(emptyProgress(), 'NG', 'been', at(1)).state;
    state = setPlace(state, 'JP', 'wanted', at(2)).state;
    state = setPlace(state, 'GH', 'been', at(3)).state;
    expect(placeCodes(state, 'been')).toEqual(['GH', 'NG']);
    state = setPlace(state, 'JP', 'been', at(4)).state;
    expect(placeCodes(state, 'wanted')).toEqual([]);
    state = setPlace(state, 'JP', null, at(5)).state;
    expect(placeCodes(state, 'been')).toEqual(['GH', 'NG']);
  });

  it('remembers when each mark was first given', () => {
    let state = setPlace(emptyProgress(), 'JP', 'wanted', at(1)).state;
    state = setPlace(state, 'JP', 'been', at(2)).state;
    state = setPlace(state, 'JP', 'wanted', at(3)).state;
    expect(state.places.JP).toEqual({
      status: 'wanted',
      marked: { wanted: at(1).toISOString(), been: at(2).toISOString() },
    });
  });

  it('reads a mark saved without its dates', () => {
    const saved = { ...emptyProgress(), places: { JP: { status: 'been', since: 'x' } } };
    expect(ProgressStateSchema.parse(saved).places.JP).toEqual({ status: 'been', marked: {} });
  });

  it('travels with a backup, and older backups still read', () => {
    const state = setPlace(emptyProgress(), 'NG', 'been', at(1)).state;
    expect(parseBackup(exportProgress(state, at(2)))).toEqual(state);
    const { places: _, ...older } = state;
    expect(parseBackup(exportProgress(older as typeof state, at(2)))!.places).toEqual({});
  });
});
