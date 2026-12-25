'use client';

import { useSyncExternalStore } from 'react';
import { browserIdentity } from '../core/identity/browser';

export function getStoredUser(): string | null {
  return browserIdentity.activeName();
}

export function setStoredUser(name: string): void {
  browserIdentity.setName(name);
}

export function clearStoredUser(): void {
  browserIdentity.signOut();
}

export function useActiveUser(): string | null | undefined {
  return useSyncExternalStore<string | null | undefined>(
    browserIdentity.subscribe,
    browserIdentity.activeName,
    () => undefined,
  );
}
