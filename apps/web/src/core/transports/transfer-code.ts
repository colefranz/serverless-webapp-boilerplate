import { createTransferCodec } from '@branz/local-first/backup';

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
    throw new Error(EMPTY_TRANSFER_MESSAGE);
  }
  return codec.decode(code);
}

export const snapshotTransferCodec = {
  encode: encodeSnapshotTransferCode,
  decode: decodeSnapshotTransferCode,
};
