import type { StorageSnapshot } from '@branz/contracts';
import {
  createFileSnapshotReader as createPackageFileSnapshotReader,
  createFileSnapshotWriter as createPackageFileSnapshotWriter,
  downloadTextFile,
} from '@branz/local-first/backup';
import type { SaveSnapshotFile, SnapshotReader, SnapshotWriter } from './types';

export const SNAPSHOT_FILENAME = 'local-first-boilerplate-snapshot.json';

export const SNAPSHOT_MIME_TYPE = 'application/json';

export const INVALID_BACKUP_JSON_MESSAGE = 'This file is not valid JSON.';

export interface SnapshotFileWriterOptions {
  readonly filename?: string;
  readonly save?: SaveSnapshotFile;
}

export function createFileSnapshotReader(file: {
  text(): Promise<string>;
}): SnapshotReader {
  return createPackageFileSnapshotReader(file, {
    invalidJsonMessage: INVALID_BACKUP_JSON_MESSAGE,
    carriesSecrets: true,
  });
}

export function createFileSnapshotWriter(
  options: SnapshotFileWriterOptions = {},
): SnapshotWriter {
  const { filename = SNAPSHOT_FILENAME, save = downloadTextFile } = options;

  return createPackageFileSnapshotWriter<StorageSnapshot>({
    filename,
    mimeType: SNAPSHOT_MIME_TYPE,
    save,
    carriesSecrets: true,
  });
}
