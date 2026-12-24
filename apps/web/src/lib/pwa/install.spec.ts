import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  attachInstallPrompt,
  createInstallPromptStore,
  type InstallPromptEventTarget,
} from './install';

function createPromptEvent(
  outcome: 'accepted' | 'dismissed' = 'accepted',
  promptError?: Error,
) {
  const event = new Event('beforeinstallprompt') as Event & {
    readonly platforms: readonly string[];
    readonly userChoice: Promise<{
      readonly outcome: 'accepted' | 'dismissed';
      readonly platform: string;
    }>;
    prompt(): Promise<void>;
  };

  Object.assign(event, {
    platforms: ['web'],
    userChoice: Promise.resolve({ outcome, platform: 'web' }),
    prompt: vi.fn(async () => {
      if (promptError) {
        throw promptError;
      }
    }),
  });

  return event;
}

function createEventTarget() {
  const listeners = new Map<string, Set<(event: Event) => void>>();
  const addedListeners: Record<string, number> = {};
  const target: InstallPromptEventTarget = {
    addEventListener(type, listener) {
      const listenersForType = listeners.get(type) ?? new Set();
      listenersForType.add(listener);
      listeners.set(type, listenersForType);
      addedListeners[type] = (addedListeners[type] ?? 0) + 1;
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
  };

  return { target, listeners, addedListeners };
}

describe('install prompt store', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('cannot prompt before an install event arrives', async () => {
    const store = createInstallPromptStore();

    expect(store.canPrompt()).toBe(false);
    await expect(store.prompt()).resolves.toBeNull();
  });

  it('captures the prompt event and resolves the user choice once', async () => {
    const store = createInstallPromptStore();
    const listener = vi.fn();
    store.subscribe(listener);
    const event = createPromptEvent('accepted');

    store.handleEvent(event);
    expect(store.canPrompt()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    await expect(store.prompt()).resolves.toBe('accepted');
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(store.canPrompt()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);

    await expect(store.prompt()).resolves.toBeNull();
  });

  it('returns the dismissed outcome and clears the prompt', async () => {
    const store = createInstallPromptStore();
    store.handleEvent(createPromptEvent('dismissed'));

    await expect(store.prompt()).resolves.toBe('dismissed');
    expect(store.canPrompt()).toBe(false);
  });

  it('handles a failed prompt and the installed event', async () => {
    const store = createInstallPromptStore();
    store.handleEvent(createPromptEvent('accepted', new Error('blocked')));

    await expect(store.prompt()).resolves.toBeNull();
    expect(store.canPrompt()).toBe(false);

    store.handleEvent(createPromptEvent('accepted'));
    expect(store.canPrompt()).toBe(true);
    store.handleInstalled();
    expect(store.canPrompt()).toBe(false);
  });

  it('attaches once, ignores duplicate attach, and removes listeners on cleanup', () => {
    const { target, listeners, addedListeners } = createEventTarget();
    const store = createInstallPromptStore();
    const detach = attachInstallPrompt(target, store);
    const duplicateDetach = attachInstallPrompt(target, store);

    expect(addedListeners).toEqual({
      beforeinstallprompt: 1,
      appinstalled: 1,
    });

    const beforeInstallPrompt = createPromptEvent('accepted');
    const preventDefault = vi.spyOn(beforeInstallPrompt, 'preventDefault');
    for (const listener of listeners.get('beforeinstallprompt') ?? []) {
      listener(beforeInstallPrompt);
    }
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(store.canPrompt()).toBe(true);

    duplicateDetach();
    expect(listeners.get('beforeinstallprompt')?.size).toBe(1);
    expect(listeners.get('appinstalled')?.size).toBe(1);

    detach();
    expect([...listeners.values()].every((set) => set.size === 0)).toBe(true);

    for (const listener of listeners.get('appinstalled') ?? []) {
      listener(new Event('appinstalled'));
    }
    expect(store.canPrompt()).toBe(true);

    store.handleInstalled();
    expect(store.canPrompt()).toBe(false);
  });

  it('attaches on module initialization and does not duplicate across subscribers or re-imports', async () => {
    const { target, listeners, addedListeners } = createEventTarget();
    vi.stubGlobal('window', target);

    const first = await import('./install');
    expect([...listeners.keys()].sort()).toEqual([
      'appinstalled',
      'beforeinstallprompt',
    ]);
    expect(addedListeners).toEqual({
      beforeinstallprompt: 1,
      appinstalled: 1,
    });

    const unsubscribeFirst = first.subscribeToInstallPrompt(() => {});
    const unsubscribeSecond = first.subscribeToInstallPrompt(() => {});
    expect(listeners.get('beforeinstallprompt')?.size).toBe(1);
    expect(listeners.get('appinstalled')?.size).toBe(1);

    const event = createPromptEvent('accepted');
    const preventDefault = vi.spyOn(event, 'preventDefault');
    for (const listener of listeners.get('beforeinstallprompt') ?? []) {
      listener(event);
    }
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(first.canPromptInstall()).toBe(true);

    vi.resetModules();
    const reimported = await import('./install');
    expect(addedListeners).toEqual({
      beforeinstallprompt: 1,
      appinstalled: 1,
    });
    expect(reimported.canPromptInstall()).toBe(true);

    unsubscribeFirst();
    unsubscribeSecond();
    expect(listeners.get('beforeinstallprompt')?.size).toBe(1);
  });
});
