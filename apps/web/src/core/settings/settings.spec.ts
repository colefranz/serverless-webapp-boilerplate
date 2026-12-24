import { describe, expect, it } from 'vitest';
import { defaultSettings, mergeSettings, parseSettings } from './settings';

describe('settings', () => {
  it('parses a valid settings object', () => {
    expect(parseSettings({ showArchivedByDefault: true })).toEqual({
      showArchivedByDefault: true,
    });
  });

  it('falls back to defaults for missing, extra, or wrongly typed fields', () => {
    expect(parseSettings(undefined)).toEqual(defaultSettings);
    expect(parseSettings(null)).toEqual(defaultSettings);
    expect(parseSettings({})).toEqual(defaultSettings);
    expect(parseSettings({ showArchivedByDefault: 'yes' })).toEqual(
      defaultSettings,
    );
    expect(parseSettings({ showArchivedByDefault: true, unknown: 1 })).toEqual(
      defaultSettings,
    );
  });

  it('merges patches without mutating the current settings', () => {
    const current = { showArchivedByDefault: false };
    const next = mergeSettings(current, { showArchivedByDefault: true });

    expect(next).toEqual({ showArchivedByDefault: true });
    expect(current).toEqual({ showArchivedByDefault: false });
    expect(next).not.toBe(current);
  });
});
