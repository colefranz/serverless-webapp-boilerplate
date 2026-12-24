import type { StorageSnapshot } from '@branz/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CLIPBOARD_EMPTY_ERROR,
  CLIPBOARD_READ_ERROR,
  CLIPBOARD_UNAVAILABLE_ERROR,
  EMPTY_TRANSFER_MESSAGE,
  INVALID_BACKUP_JSON_MESSAGE,
  INVALID_TRANSFER_MESSAGE,
  SNAPSHOT_FILENAME,
  SNAPSHOT_TRANSFER_PREFIX,
  createClipboardTransport,
  type ClipboardText,
  createFileSnapshotReader,
  createFileSnapshotWriter,
  decodeSnapshotTransferCode,
  encodeSnapshotTransferCode,
} from './index';

const snapshot: StorageSnapshot = {
  version: 1,
  exportedAt: '2026-12-12T09:00:00.000Z',
  items: [
    {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Backup item',
      notes: 'Backup notes',
      createdAt: '2026-12-12T09:00:00.000Z',
      updatedAt: '2026-12-12T09:00:00.000Z',
      deletedAt: null,
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('transfer code transport', () => {
  it('round-trips snapshots with the app prefix', async () => {
    const code = await encodeSnapshotTransferCode(snapshot);

    expect(SNAPSHOT_TRANSFER_PREFIX).toBe('lfb1.');
    expect(code.startsWith(SNAPSHOT_TRANSFER_PREFIX)).toBe(true);
    expect(code).not.toContain('Backup item');
    await expect(decodeSnapshotTransferCode(code)).resolves.toEqual(snapshot);
  });

  it('rejects empty and malformed transfer codes with friendly messages', async () => {
    await expect(decodeSnapshotTransferCode('   ')).rejects.toThrow(
      EMPTY_TRANSFER_MESSAGE,
    );
    await expect(decodeSnapshotTransferCode('not a code')).rejects.toThrow(
      INVALID_TRANSFER_MESSAGE,
    );
    await expect(
      decodeSnapshotTransferCode(`${SNAPSHOT_TRANSFER_PREFIX}AAAA`),
    ).rejects.toThrow(INVALID_TRANSFER_MESSAGE);
  });
});

describe('clipboard transport', () => {
  it('round-trips snapshots through the clipboard and declares secret capability', async () => {
    let text = '';
    const transport = createClipboardTransport({
      readText: async () => text,
      writeText: async (value) => {
        text = value;
      },
    });

    expect(transport.carriesSecrets).toBe(true);
    await transport.writeRaw(snapshot);
    expect(text.startsWith(SNAPSHOT_TRANSFER_PREFIX)).toBe(true);
    await expect(transport.readRaw()).resolves.toEqual(snapshot);
  });

  it('reports read, empty, invalid, and unavailable clipboard errors', async () => {
    const denied = createClipboardTransport({
      readText: async () => {
        throw new Error('denied');
      },
      writeText: async () => undefined,
    });
    await expect(denied.readRaw()).rejects.toThrow(CLIPBOARD_READ_ERROR);

    const empty = createClipboardTransport({
      readText: async () => '   ',
      writeText: async () => undefined,
    });
    await expect(empty.readRaw()).rejects.toThrow(CLIPBOARD_EMPTY_ERROR);

    const invalid = createClipboardTransport({
      readText: async () => 'not a code',
      writeText: async () => undefined,
    });
    await expect(invalid.readRaw()).rejects.toThrow(INVALID_TRANSFER_MESSAGE);

    vi.stubGlobal('navigator', undefined);
    const unavailable = createClipboardTransport();

    await expect(unavailable.writeRaw(snapshot)).rejects.toThrow(
      CLIPBOARD_UNAVAILABLE_ERROR,
    );
    await expect(unavailable.readRaw()).rejects.toThrow(
      CLIPBOARD_UNAVAILABLE_ERROR,
    );

    vi.stubGlobal('navigator', { clipboard: {} });
    const missingMethods = createClipboardTransport();

    await expect(missingMethods.writeRaw(snapshot)).rejects.toThrow(
      CLIPBOARD_UNAVAILABLE_ERROR,
    );
    await expect(missingMethods.readRaw()).rejects.toThrow(
      CLIPBOARD_UNAVAILABLE_ERROR,
    );
  });

  it('rejects an injected clipboard missing required methods', async () => {
    const missingWrite = createClipboardTransport({
      readText: async () => '',
    } as unknown as ClipboardText);
    const missingRead = createClipboardTransport({
      writeText: async () => undefined,
    } as unknown as ClipboardText);

    await expect(missingWrite.writeRaw(snapshot)).rejects.toThrow(
      CLIPBOARD_UNAVAILABLE_ERROR,
    );
    await expect(missingRead.readRaw()).rejects.toThrow(
      CLIPBOARD_UNAVAILABLE_ERROR,
    );
  });
});

describe('file transport', () => {
  it('parses JSON files, reports invalid JSON, and declares secret capability', async () => {
    const valid = createFileSnapshotReader({
      text: async () => JSON.stringify(snapshot),
    });
    expect(valid.carriesSecrets).toBe(true);
    await expect(valid.readRaw()).resolves.toEqual(snapshot);

    const invalid = createFileSnapshotReader({ text: async () => '{' });
    expect(invalid.carriesSecrets).toBe(true);
    await expect(invalid.readRaw()).rejects.toThrow(
      INVALID_BACKUP_JSON_MESSAGE,
    );
  });

  it('writes pretty JSON with the app filename, MIME type, and secret capability', async () => {
    const save = vi.fn();
    const writer = createFileSnapshotWriter({ save });

    expect(writer.carriesSecrets).toBe(true);
    await writer.writeRaw(snapshot);

    expect(SNAPSHOT_FILENAME).toBe('local-first-boilerplate-snapshot.json');
    expect(save).toHaveBeenCalledWith(
      SNAPSHOT_FILENAME,
      'application/json',
      JSON.stringify(snapshot, null, 2),
    );
  });
});
