import { createTransferCodec, isBackupError } from '@branz/local-first/backup';
import { APP_ERROR_CODES, AppError } from '../app-error';

export const SNAPSHOT_TRANSFER_PREFIX = 'lfb1.';

export const INVALID_TRANSFER_MESSAGE =
  'This is not a valid local-first boilerplate transfer code. Copy the full code and try again.';

export const EMPTY_TRANSFER_MESSAGE = 'Paste a transfer code to import.';

const codec = createTransferCodec({
  prefix: SNAPSHOT_TRANSFER_PREFIX,
  invalidMessage: INVALID_TRANSFER_MESSAGE,
});

export async function encodeSnapshotTransferCode(
  snapshot: unknown,
): Promise<string> {
  return codec.encode(snapshot);
}

export async function decodeSnapshotTransferCode(
  code: string,
): Promise<unknown> {
  if (!code.trim()) {
    throw new AppError(
      EMPTY_TRANSFER_MESSAGE,
      APP_ERROR_CODES.emptyTransferCode,
    );
  }
  try {
    return await codec.decode(code);
  } catch (error) {
    if (isBackupError(error) && error.reason === 'invalid-transfer-code') {
      throw new AppError(
        INVALID_TRANSFER_MESSAGE,
        APP_ERROR_CODES.invalidTransferCode,
      );
    }
    throw error;
  }
}

export const snapshotTransferCodec = {
  encode: encodeSnapshotTransferCode,
  decode: decodeSnapshotTransferCode,
};
