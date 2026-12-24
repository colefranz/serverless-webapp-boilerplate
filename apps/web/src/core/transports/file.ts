import type { StorageSnapshot } from '@branz/contracts';
import {
  createFileSnapshotReader as createPackageFileSnapshotReader,
  createFileSnapshotWriter as createPackageFileSnapshotWriter,
  type SaveTextFile,
} from '@branz/local-first/backup';
import { APP_ERROR_CODES, AppError } from '../app-error';
import type { SaveSnapshotFile, SnapshotReader, SnapshotWriter } from './types';

export const SNAPSHOT_FILENAME = 'local-first-boilerplate-snapshot.json';

export const SNAPSHOT_MIME_TYPE = 'application/json';

export const INVALID_BACKUP_JSON_MESSAGE = 'This file is not valid JSON.';

export const FILE_READ_ERROR =
  'The backup file could not be read. Please try again.';

export function downloadTextFile(
  filename: string,
  mimeType: string,
  contents: string,
): void {
  const blob = new Blob([contents], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}

export interface SnapshotFileWriterOptions {
  readonly filename?: string;
  readonly save?: SaveSnapshotFile;
}

export function createFileSnapshotReader(file: {
  text(): Promise<string>;
}): SnapshotReader {
  const delegate = createPackageFileSnapshotReader(
    {
      async text() {
        try {
          return await file.text();
        } catch {
          throw new AppError(FILE_READ_ERROR, APP_ERROR_CODES.fileRead);
        }
      },
    },
    {
      invalidJsonMessage: INVALID_BACKUP_JSON_MESSAGE,
      carriesSecrets: true,
    },
  );

  return {
    carriesSecrets: delegate.carriesSecrets,
    async readRaw() {
      try {
        return await delegate.readRaw();
      } catch (error) {
        if (error instanceof AppError) {
          throw error;
        }
        throw new AppError(
          INVALID_BACKUP_JSON_MESSAGE,
          APP_ERROR_CODES.invalidJson,
        );
      }
    },
  };
}

export function createFileSnapshotWriter(
  options: SnapshotFileWriterOptions = {},
): SnapshotWriter {
  const { filename = SNAPSHOT_FILENAME, save = downloadTextFile } = options;
  const saveFile: SaveTextFile = save;

  return createPackageFileSnapshotWriter<StorageSnapshot>({
    filename,
    mimeType: SNAPSHOT_MIME_TYPE,
    save: saveFile,
    carriesSecrets: true,
  });
}
