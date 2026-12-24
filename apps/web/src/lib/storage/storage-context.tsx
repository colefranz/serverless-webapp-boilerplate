'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { invalidatesItemsOnWrite } from './query-sync';
import {
  StorageUnavailableError,
  ensureStorageReady,
  getBrowserStorage,
  type StorageRuntime,
} from './runtime';

export type StorageState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly runtime: StorageRuntime }
  | { readonly status: 'error'; readonly message: string };

const StorageContext = createContext<StorageState | null>(null);

function storageErrorMessage(error: unknown): string {
  if (error instanceof StorageUnavailableError) {
    return error.message;
  }
  return 'Local storage could not be opened in this browser.';
}

export function StorageProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<StorageState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    void (async () => {
      try {
        const runtime = getBrowserStorage();
        await ensureStorageReady(runtime);
        if (cancelled) {
          return;
        }
        unsubscribe = invalidatesItemsOnWrite(runtime.storage, queryClient);
        setState({ status: 'ready', runtime });
      } catch (error) {
        if (cancelled) {
          return;
        }
        setState({ status: 'error', message: storageErrorMessage(error) });
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [queryClient]);

  return (
    <StorageContext.Provider value={state}>{children}</StorageContext.Provider>
  );
}

export function useStorageState(): StorageState {
  const state = useContext(StorageContext);
  if (!state) {
    throw new Error('useStorageState must be used within StorageProvider');
  }
  return state;
}
