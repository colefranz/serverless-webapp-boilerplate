import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../core/settings';
import {
  applySettingsWriteFailure,
  applySettingsWriteSuccess,
  hydrateSettings,
  initialSettingsState,
  resolveSettingsUpdate,
  SETTINGS_WRITE_ERROR,
  type SettingsState,
} from './settings-state';

describe('settings state', () => {
  it('starts unhydrated with default settings and no error', () => {
    expect(initialSettingsState).toEqual({
      settings: defaultSettings,
      error: null,
      hydrated: false,
    });
  });

  it('hydrates stored settings and marks state ready', () => {
    const hydrated = hydrateSettings(initialSettingsState, {
      showArchivedByDefault: true,
    });

    expect(hydrated).toEqual({
      settings: { showArchivedByDefault: true },
      error: null,
      hydrated: true,
    });
  });

  it('resolves no update before hydration so stored settings are not overwritten', () => {
    const beforeHydrate = resolveSettingsUpdate(initialSettingsState, {
      showArchivedByDefault: true,
    });

    expect(beforeHydrate).toBeNull();

    const hydrated = hydrateSettings(initialSettingsState, {
      showArchivedByDefault: false,
    });
    expect(hydrated.settings).toEqual({ showArchivedByDefault: false });
  });

  it('merges updates with current settings after hydration', () => {
    const hydrated = hydrateSettings(initialSettingsState, defaultSettings);

    expect(
      resolveSettingsUpdate(hydrated, { showArchivedByDefault: true }),
    ).toEqual({ showArchivedByDefault: true });
  });

  it('applies successful writes and clears prior errors', () => {
    const failed = applySettingsWriteFailure(
      hydrateSettings(initialSettingsState, defaultSettings),
    );

    const succeeded = applySettingsWriteSuccess(failed, {
      showArchivedByDefault: true,
    });

    expect(succeeded).toEqual({
      settings: { showArchivedByDefault: true },
      error: null,
      hydrated: true,
    });
  });

  it('keeps prior settings and sets an error when writing fails', () => {
    const hydrated: SettingsState = hydrateSettings(initialSettingsState, {
      showArchivedByDefault: false,
    });

    const failed = applySettingsWriteFailure(hydrated);

    expect(failed).toEqual({
      settings: { showArchivedByDefault: false },
      error: SETTINGS_WRITE_ERROR,
      hydrated: true,
    });
  });
});
