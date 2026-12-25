import {
  isSettingsError,
  type KeyValueStore,
} from '@branz/local-first/settings';
import { z } from 'zod';

export const ACCOUNT_KEY = 'local-first-boilerplate.account.v1';
export const ONBOARDING_SESSION_KEY =
  'local-first-boilerplate.onboarding-session.v1';
export const ONBOARDING_DONE_KEY = 'local-first-boilerplate.onboarding-done.v1';

export const onboardingSessionSchema = z.object({
  stepId: z.string().min(1),
});

export type OnboardingSession = z.infer<typeof onboardingSessionSchema>;

export interface IdentityChannel {
  subscribe(listener: () => void): () => void;
  publish(): void;
}

export interface Identity {
  activeName(): string | null;
  setName(name: string): void;
  signOut(): void;
  readOnboardingSession(): OnboardingSession | null;
  writeOnboardingSession(session: OnboardingSession): void;
  clearOnboardingSession(): void;
  isOnboardingComplete(): boolean;
  completeOnboarding(): void;
  subscribe(listener: () => void): () => void;
}

export interface IdentityDependencies {
  readonly store: KeyValueStore;
  readonly channel: IdentityChannel;
}

export function resolveStepIndex(
  steps: readonly { readonly id: string }[],
  stepId: string | null,
): number {
  if (!stepId) {
    return 0;
  }

  const index = steps.findIndex((step) => step.id === stepId);
  return index >= 0 ? index : 0;
}

export function createIdentity({
  store,
  channel,
}: IdentityDependencies): Identity {
  return {
    activeName() {
      const raw = readValue(store, ACCOUNT_KEY)?.trim();
      return raw ? raw : null;
    },

    setName(name) {
      writeValue(store, ACCOUNT_KEY, name.trim());
      channel.publish();
    },

    signOut() {
      removeValue(store, ACCOUNT_KEY);
      channel.publish();
    },

    readOnboardingSession() {
      const raw = readValue(store, ONBOARDING_SESSION_KEY);
      if (raw === null) {
        return null;
      }

      try {
        const parsed = onboardingSessionSchema.safeParse(JSON.parse(raw));
        return parsed.success ? parsed.data : null;
      } catch {
        return null;
      }
    },

    writeOnboardingSession(session) {
      const parsed = onboardingSessionSchema.parse(session);
      writeValue(store, ONBOARDING_SESSION_KEY, JSON.stringify(parsed));
      channel.publish();
    },

    clearOnboardingSession() {
      removeValue(store, ONBOARDING_SESSION_KEY);
      channel.publish();
    },

    isOnboardingComplete() {
      return readValue(store, ONBOARDING_DONE_KEY) !== null;
    },

    completeOnboarding() {
      writeValue(store, ONBOARDING_DONE_KEY, new Date().toISOString());
      removeValue(store, ONBOARDING_SESSION_KEY);
      channel.publish();
    },

    subscribe(listener) {
      return channel.subscribe(listener);
    },
  };
}

function readValue(store: KeyValueStore, key: string): string | null {
  try {
    return store.get(key);
  } catch (error) {
    if (isSettingsError(error)) {
      return null;
    }
    throw error;
  }
}

function writeValue(store: KeyValueStore, key: string, value: string): void {
  try {
    store.set(key, value);
  } catch (error) {
    if (isSettingsError(error)) {
      return;
    }
    throw error;
  }
}

function removeValue(store: KeyValueStore, key: string): void {
  try {
    store.remove(key);
  } catch (error) {
    if (isSettingsError(error)) {
      return;
    }
    throw error;
  }
}
