import type { StorageSnapshot } from '@branz/contracts';
import {
  createFileSnapshotReader as createPackageFileSnapshotReader,
  createFileSnapshotWriter as createPackageFileSnapshotWriter,
  downloadTextFile,
  type SaveTextFile,
} from '@branz/local-first/backup';
import { APP_ERROR_CODES } from '../app-error';
import { toAppError } from './errors';
import type { SaveSnapshotFile, SnapshotReader, SnapshotWriter } from './types';

export const SNAPSHOT_FILENAME = 'local-first-boilerplate-snapshot.json';

export const SNAPSHOT_MIME_TYPE = 'application/json';

export const INVALID_BACKUP_JSON_MESSAGE = 'This file is not valid JSON.';

export const FILE_READ_ERROR =
  'The backup file could not be read. Please try again.';

export const FILE_WRITE_ERROR =
  'The backup file could not be saved. Please try again.';

export interface SnapshotFileWriterOptions {
  readonly filename?: string;
  readonly save?: SaveSnapshotFile;
}

export function createFileSnapshotReader(file: {
  text(): Promise<string>;
}): SnapshotReader {
  const delegate = createPackageFileSnapshotReader(file, {
    invalidJsonMessage: INVALID_BACKUP_JSON_MESSAGE,
    readErrorMessage: FILE_READ_ERROR,
    carriesSecrets: true,
  });

  return {
    carriesSecrets: delegate.carriesSecrets,
    async readRaw() {
      try {
        return await delegate.readRaw();
      } catch (error) {
        throw toAppError(error, FILE_READ_ERROR, APP_ERROR_CODES.fileRead);
      }
    },
  };
}

export function createFileSnapshotWriter(
  options: SnapshotFileWriterOptions = {},
): SnapshotWriter {
  const { filename = SNAPSHOT_FILENAME, save = downloadTextFile } = options;
  const saveFile: SaveTextFile = save;
  const delegate = createPackageFileSnapshotWriter<StorageSnapshot>({
    filename,
    mimeType: SNAPSHOT_MIME_TYPE,
    save: saveFile,
    writeErrorMessage: FILE_WRITE_ERROR,
    carriesSecrets: true,
  });

  return {
    carriesSecrets: delegate.carriesSecrets,
    async writeRaw(snapshot) {
      try {
        await delegate.writeRaw(snapshot);
      } catch (error) {
        throw toAppError(error, FILE_WRITE_ERROR, APP_ERROR_CODES.fileWrite);
      }
    },
  };
}
