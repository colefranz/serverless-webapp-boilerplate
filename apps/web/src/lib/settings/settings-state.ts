import {
  defaultSettings,
  mergeSettings,
  type Settings,
} from '../../core/settings';

export const SETTINGS_WRITE_ERROR =
  'Settings could not be saved in this browser.';

export interface SettingsState {
  readonly settings: Settings;
  readonly error: string | null;
  readonly hydrated: boolean;
}

export const initialSettingsState: SettingsState = Object.freeze({
  settings: defaultSettings,
  error: null,
  hydrated: false,
});

export function hydrateSettings(
  state: SettingsState,
  settings: Settings,
): SettingsState {
  return { ...state, settings, hydrated: true };
}

export function resolveSettingsUpdate(
  state: SettingsState,
  patch: Partial<Settings>,
): Settings | null {
  if (!state.hydrated) {
    return null;
  }
  return mergeSettings(state.settings, patch);
}

export function applySettingsWriteSuccess(
  state: SettingsState,
  settings: Settings,
): SettingsState {
  return { ...state, settings, error: null };
}

export function applySettingsWriteFailure(state: SettingsState): SettingsState {
  return { ...state, error: SETTINGS_WRITE_ERROR };
}
