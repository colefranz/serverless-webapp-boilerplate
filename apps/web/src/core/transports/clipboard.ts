import type { StorageSnapshot } from '@branz/contracts';
import { createClipboardTransport as createPackageClipboardTransport } from '@branz/local-first/backup';
import { APP_ERROR_CODES } from '../app-error';
import { toAppError } from './errors';
import { EMPTY_TRANSFER_MESSAGE, snapshotTransferCodec } from './transfer-code';
import type { ClipboardText, SnapshotTransport } from './types';

export const CLIPBOARD_READ_ERROR =
  'Couldn’t read the clipboard. Allow clipboard access and try again.';

export const CLIPBOARD_WRITE_ERROR =
  'Couldn’t copy the transfer code. Allow clipboard access and try again.';

export const CLIPBOARD_UNAVAILABLE_ERROR =
  'Clipboard is not available in this browser.';

export function createClipboardTransport(
  clipboard?: ClipboardText,
): SnapshotTransport {
  const delegate = createPackageClipboardTransport<StorageSnapshot>({
    codec: snapshotTransferCodec,
    clipboard,
    carriesSecrets: true,
    readError: CLIPBOARD_READ_ERROR,
    emptyError: EMPTY_TRANSFER_MESSAGE,
    unavailableError: CLIPBOARD_UNAVAILABLE_ERROR,
    writeError: CLIPBOARD_WRITE_ERROR,
  });

  return {
    carriesSecrets: delegate.carriesSecrets,
    async readRaw() {
      try {
        return await delegate.readRaw();
      } catch (error) {
        throw toAppError(
          error,
          CLIPBOARD_READ_ERROR,
          APP_ERROR_CODES.clipboardRead,
        );
      }
    },
    async writeRaw(snapshot) {
      try {
        await delegate.writeRaw(snapshot);
      } catch (error) {
        throw toAppError(
          error,
          CLIPBOARD_WRITE_ERROR,
          APP_ERROR_CODES.clipboardWrite,
        );
      }
    },
  };
}
