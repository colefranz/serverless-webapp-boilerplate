import type { StorageSnapshot } from '@branz/contracts';
import { createClipboardTransport as createPackageClipboardTransport } from '@branz/local-first/backup';
import { snapshotTransferCodec } from './transfer-code';
import type { ClipboardText, SnapshotTransport } from './types';

export const CLIPBOARD_READ_ERROR =
  'Couldn’t read the clipboard. Allow clipboard access and try again.';

export const CLIPBOARD_EMPTY_ERROR =
  'The clipboard is empty. Copy the transfer code from another device and try again.';

export const CLIPBOARD_UNAVAILABLE_ERROR =
  'Clipboard is not available in this browser.';

function resolveClipboard(
  method: keyof ClipboardText,
  injected?: ClipboardText,
): ClipboardText {
  const clipboard =
    injected ??
    (typeof navigator === 'undefined' ? undefined : navigator.clipboard);
  if (!clipboard || typeof clipboard[method] !== 'function') {
    throw new Error(CLIPBOARD_UNAVAILABLE_ERROR);
  }
  return clipboard;
}

export function createClipboardTransport(
  clipboard?: ClipboardText,
): SnapshotTransport {
  const delegate = createPackageClipboardTransport<StorageSnapshot>({
    codec: snapshotTransferCodec,
    clipboard,
    carriesSecrets: true,
    readError: CLIPBOARD_READ_ERROR,
    emptyError: CLIPBOARD_EMPTY_ERROR,
    unavailableError: CLIPBOARD_UNAVAILABLE_ERROR,
  });

  return {
    carriesSecrets: delegate.carriesSecrets,
    async readRaw() {
      resolveClipboard('readText', clipboard);
      return delegate.readRaw();
    },
    async writeRaw(snapshot) {
      resolveClipboard('writeText', clipboard);
      return delegate.writeRaw(snapshot);
    },
  };
}
