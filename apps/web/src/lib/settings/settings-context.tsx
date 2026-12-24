'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Settings } from '../../core/settings';
import { createBrowserSettingsStore } from './settings-store';
import {
  applySettingsWriteFailure,
  applySettingsWriteSuccess,
  hydrateSettings,
  initialSettingsState,
  resolveSettingsUpdate,
  type SettingsState,
} from './settings-state';

export interface SettingsContextValue {
  readonly settings: Settings;
  readonly update: (patch: Partial<Settings>) => void;
  readonly error: string | null;
  readonly hydrated: boolean;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => createBrowserSettingsStore());
  const [state, setState] = useState<SettingsState>(initialSettingsState);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) {
        return;
      }
      const stored = store.read();
      setState((current) => hydrateSettings(current, stored));
    });
    return () => {
      cancelled = true;
    };
  }, [store]);

  const update = useCallback(
    (patch: Partial<Settings>) => {
      const next = resolveSettingsUpdate(state, patch);
      if (!next) {
        return;
      }
      try {
        store.write(next);
        setState((current) => applySettingsWriteSuccess(current, next));
      } catch {
        setState(applySettingsWriteFailure);
      }
    },
    [state, store],
  );

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings: state.settings,
      update,
      error: state.error,
      hydrated: state.hydrated,
    }),
    [state, update],
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext);
  if (!value) {
    throw new Error('useSettings must be used within SettingsProvider');
  }
  return value;
}
