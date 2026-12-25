import { createLocalStorageKeyValue } from '@branz/local-first/settings';
import { createIdentity, type IdentityChannel } from './identity';

const IDENTITY_EVENT = 'boilerplate-identity-change';

export function createBrowserIdentityChannel(): IdentityChannel {
  return {
    subscribe(listener) {
      if (
        typeof window === 'undefined' ||
        typeof window.addEventListener !== 'function'
      ) {
        return () => undefined;
      }

      window.addEventListener(IDENTITY_EVENT, listener);
      window.addEventListener('storage', listener);
      return () => {
        window.removeEventListener(IDENTITY_EVENT, listener);
        window.removeEventListener('storage', listener);
      };
    },

    publish() {
      if (
        typeof window === 'undefined' ||
        typeof window.dispatchEvent !== 'function'
      ) {
        return;
      }
      window.dispatchEvent(new Event(IDENTITY_EVENT));
    },
  };
}

export const browserIdentity = createIdentity({
  store: createLocalStorageKeyValue(),
  channel: createBrowserIdentityChannel(),
});
