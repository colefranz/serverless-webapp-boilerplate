import type { KeyValueStore } from '@branz/local-first/settings';
import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_KEY,
  createIdentity,
  ONBOARDING_SESSION_KEY,
  resolveStepIndex,
  type IdentityChannel,
} from './identity';

interface MemoryStore extends KeyValueStore {
  readonly values: Map<string, string>;
}

function createMemoryStore(): MemoryStore {
  const values = new Map<string, string>();
  return {
    values,
    get: (key) => values.get(key) ?? null,
    set: (key, value) => void values.set(key, value),
    remove: (key) => void values.delete(key),
  };
}

function createMemoryChannel(): IdentityChannel & {
  readonly publishCount: number;
} {
  const listeners = new Set<() => void>();
  let publishCount = 0;
  return {
    get publishCount() {
      return publishCount;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    publish() {
      publishCount += 1;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

function createIdentityHarness() {
  const store = createMemoryStore();
  const channel = createMemoryChannel();
  return {
    store,
    channel,
    identity: createIdentity({ store, channel }),
  };
}

describe('createIdentity', () => {
  it('stores a trimmed active name and clears it on sign out', () => {
    const { store, channel, identity } = createIdentityHarness();
    let notifications = 0;
    identity.subscribe(() => {
      notifications += 1;
    });

    expect(identity.activeName()).toBeNull();

    identity.setName('  Cole  ');
    expect(store.get(ACCOUNT_KEY)).toBe('Cole');
    expect(identity.activeName()).toBe('Cole');
    expect(notifications).toBe(1);

    identity.signOut();
    expect(store.get(ACCOUNT_KEY)).toBeNull();
    expect(identity.activeName()).toBeNull();
    expect(notifications).toBe(2);
    expect(channel.publishCount).toBe(2);
  });

  it('ignores a malformed onboarding session', () => {
    const { store, identity } = createIdentityHarness();

    expect(identity.readOnboardingSession()).toBeNull();

    store.set(ONBOARDING_SESSION_KEY, '{');
    expect(identity.readOnboardingSession()).toBeNull();

    store.set(ONBOARDING_SESSION_KEY, JSON.stringify({ stepId: '' }));
    expect(identity.readOnboardingSession()).toBeNull();
  });

  it('round-trips the onboarding session and clears it', () => {
    const { identity } = createIdentityHarness();

    identity.writeOnboardingSession({ stepId: 'install' });
    expect(identity.readOnboardingSession()).toEqual({ stepId: 'install' });

    identity.clearOnboardingSession();
    expect(identity.readOnboardingSession()).toBeNull();
  });

  it('completes onboarding, clears the session, and is idempotent', () => {
    const { identity } = createIdentityHarness();

    expect(identity.isOnboardingComplete()).toBe(false);
    identity.writeOnboardingSession({ stepId: 'install' });

    identity.completeOnboarding();
    expect(identity.isOnboardingComplete()).toBe(true);
    expect(identity.readOnboardingSession()).toBeNull();

    identity.completeOnboarding();
    expect(identity.isOnboardingComplete()).toBe(true);
  });
});

describe('resolveStepIndex', () => {
  const steps = [{ id: 'install' }, { id: 'profile' }];

  it('finds the stored step and falls back to the first', () => {
    expect(resolveStepIndex(steps, 'profile')).toBe(1);
    expect(resolveStepIndex(steps, null)).toBe(0);
    expect(resolveStepIndex(steps, 'retired-step')).toBe(0);
  });
});
