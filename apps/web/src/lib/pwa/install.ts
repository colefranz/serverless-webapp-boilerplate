'use client';

import { useSyncExternalStore } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: readonly string[];
  readonly userChoice: Promise<{
    readonly outcome: 'accepted' | 'dismissed';
    readonly platform: string;
  }>;
  prompt(): Promise<void>;
}

export type InstallOutcome = 'accepted' | 'dismissed' | null;

export interface InstallPromptStore {
  canPrompt(): boolean;
  prompt(): Promise<InstallOutcome>;
  subscribe(callback: () => void): () => void;
  handleEvent(event: BeforeInstallPromptEvent): void;
  handleInstalled(): void;
}

export interface InstallPromptEventTarget {
  addEventListener(type: string, listener: (event: Event) => void): void;
  removeEventListener(type: string, listener: (event: Event) => void): void;
}

export function createInstallPromptStore(): InstallPromptStore {
  let deferredPrompt: BeforeInstallPromptEvent | null = null;
  const listeners = new Set<() => void>();

  function notify(): void {
    for (const listener of listeners) {
      listener();
    }
  }

  return {
    canPrompt() {
      return deferredPrompt !== null;
    },
    async prompt() {
      const event = deferredPrompt;

      if (!event) {
        return null;
      }

      deferredPrompt = null;
      notify();

      try {
        await event.prompt();
        const choice = await event.userChoice;
        return choice.outcome;
      } catch {
        return null;
      }
    },
    subscribe(callback) {
      listeners.add(callback);
      return () => {
        listeners.delete(callback);
      };
    },
    handleEvent(event) {
      deferredPrompt = event;
      notify();
    },
    handleInstalled() {
      deferredPrompt = null;
      notify();
    },
  };
}

type MarkedHost = InstallPromptEventTarget & {
  [key: symbol]: unknown;
};

const ATTACHED_KEY = Symbol.for(
  'local-first-boilerplate.install-prompt-attached',
);
const STORE_KEY = Symbol.for('local-first-boilerplate.install-prompt-store');

export function attachInstallPrompt(
  target: InstallPromptEventTarget,
  store: InstallPromptStore,
): () => void {
  const host = target as MarkedHost;
  if (host[ATTACHED_KEY] === true) {
    return () => undefined;
  }
  host[ATTACHED_KEY] = true;

  const onBeforeInstallPrompt = (event: Event) => {
    event.preventDefault();
    store.handleEvent(event as BeforeInstallPromptEvent);
  };
  const onInstalled = () => {
    store.handleInstalled();
  };

  target.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
  target.addEventListener('appinstalled', onInstalled);

  return () => {
    if (host[ATTACHED_KEY] !== true) {
      return;
    }
    host[ATTACHED_KEY] = false;
    target.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    target.removeEventListener('appinstalled', onInstalled);
  };
}

function getInstallPromptStore(): InstallPromptStore {
  if (typeof window === 'undefined') {
    return createInstallPromptStore();
  }

  const host = window as unknown as MarkedHost;
  const existing = host[STORE_KEY] as InstallPromptStore | undefined;
  if (existing) {
    return existing;
  }

  const store = createInstallPromptStore();
  host[STORE_KEY] = store;
  return store;
}

const installPromptStore = getInstallPromptStore();

if (typeof window !== 'undefined') {
  attachInstallPrompt(window, installPromptStore);
}

export function subscribeToInstallPrompt(callback: () => void): () => void {
  return installPromptStore.subscribe(callback);
}

export function canPromptInstall(): boolean {
  return installPromptStore.canPrompt();
}

export async function promptInstall(): Promise<InstallOutcome> {
  return installPromptStore.prompt();
}

export function useCanPromptInstall(): boolean {
  return useSyncExternalStore(
    subscribeToInstallPrompt,
    canPromptInstall,
    () => false,
  );
}
