import type { StorageSnapshot } from '@branz/contracts';
import { createClipboardTransport as createPackageClipboardTransport } from '@branz/local-first/backup';
import {
  APP_ERROR_CODES,
  AppError,
  isUserFacingAppErrorCode,
  type UserFacingAppErrorCode,
} from '../app-error';
import {
  EMPTY_TRANSFER_MESSAGE,
  INVALID_TRANSFER_MESSAGE,
  snapshotTransferCodec,
} from './transfer-code';
import type { ClipboardText, SnapshotTransport } from './types';

export const CLIPBOARD_READ_ERROR =
  'Couldn’t read the clipboard. Allow clipboard access and try again.';

export const CLIPBOARD_WRITE_ERROR =
  'Couldn’t copy the transfer code. Allow clipboard access and try again.';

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
    throw new AppError(
      CLIPBOARD_UNAVAILABLE_ERROR,
      APP_ERROR_CODES.clipboardUnavailable,
    );
  }
  return clipboard;
}

const knownErrorMap: Readonly<
  Record<string, { message: string; code: UserFacingAppErrorCode }>
> = {
  [CLIPBOARD_READ_ERROR]: {
    message: CLIPBOARD_READ_ERROR,
    code: APP_ERROR_CODES.clipboardRead,
  },
  [EMPTY_TRANSFER_MESSAGE]: {
    message: EMPTY_TRANSFER_MESSAGE,
    code: APP_ERROR_CODES.emptyTransferCode,
  },
  [INVALID_TRANSFER_MESSAGE]: {
    message: INVALID_TRANSFER_MESSAGE,
    code: APP_ERROR_CODES.invalidTransferCode,
  },
  [CLIPBOARD_UNAVAILABLE_ERROR]: {
    message: CLIPBOARD_UNAVAILABLE_ERROR,
    code: APP_ERROR_CODES.clipboardUnavailable,
  },
};

function normalizeClipboardError(
  error: unknown,
  fallback: string,
  fallbackCode: UserFacingAppErrorCode,
): AppError {
  if (error instanceof AppError && isUserFacingAppErrorCode(error.code)) {
    return error;
  }
  if (error instanceof Error) {
    const known = knownErrorMap[error.message];
    if (known) {
      return new AppError(known.message, known.code);
    }
  }
  return new AppError(fallback, fallbackCode);
}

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
  });

  return {
    carriesSecrets: delegate.carriesSecrets,
    async readRaw() {
      try {
        resolveClipboard('readText', clipboard);
        return await delegate.readRaw();
      } catch (error) {
        throw normalizeClipboardError(
          error,
          CLIPBOARD_READ_ERROR,
          APP_ERROR_CODES.clipboardRead,
        );
      }
    },
    async writeRaw(snapshot) {
      try {
        resolveClipboard('writeText', clipboard);
        await delegate.writeRaw(snapshot);
      } catch (error) {
        throw normalizeClipboardError(
          error,
          CLIPBOARD_WRITE_ERROR,
          APP_ERROR_CODES.clipboardWrite,
        );
      }
    },
  };
}
