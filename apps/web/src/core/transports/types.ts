import type { StorageSnapshot } from '@branz/contracts';
import type {
  SaveTextFile,
  SnapshotReader as RawSnapshotReader,
  SnapshotTransport as RawSnapshotTransport,
  SnapshotWriter as RawSnapshotWriter,
} from '@branz/local-first/backup';

export type { ClipboardText } from '@branz/local-first/backup';

export type SaveSnapshotFile = SaveTextFile;

export type SnapshotReader = RawSnapshotReader;

export type SnapshotWriter = RawSnapshotWriter<StorageSnapshot>;

export type SnapshotTransport = RawSnapshotTransport<StorageSnapshot>;
