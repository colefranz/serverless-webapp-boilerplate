'use client';

import { Alert, Stack } from '@mui/material';
import {
  FILE_READ_ERROR,
  SNAPSHOT_FILENAME,
  createClipboardTransport,
  createFileSnapshotReader,
  createFileSnapshotWriter,
  decodeSnapshotTransferCode,
} from '../core/transports';
import { useSnapshotExport } from '../hooks/useSnapshotExport';
import { useSnapshotRestore } from '../hooks/useSnapshotRestore';
import { useStorageState } from '../lib/storage/storage-context';
import { DataBackupSection } from './DataBackupSection';
import { RestoreSnapshotDialog } from './RestoreSnapshotDialog';
import { TransferImportSection } from './TransferImportSection';

const BACKUP_RESTORE_NOTICE = 'Backup restored.';
const TRANSFER_RESTORE_NOTICE = 'Transfer code restored.';
const EXPORT_NOTICE = `Backup downloaded as ${SNAPSHOT_FILENAME}. Device settings are not included.`;
const EXPORT_ERROR = 'The backup could not be exported. Please try again.';
const COPY_NOTICE =
  'Transfer code copied to the clipboard. Device settings are not included.';
const COPY_ERROR = 'The transfer code could not be copied. Please try again.';
const TRANSFER_READ_ERROR =
  'The transfer code could not be read. Please try again.';
const BACKUP_SOURCE = 'Backup file';
const TRANSFER_SOURCE = 'Transfer code';

export function BackupRestorePanel() {
  const state = useStorageState();
  const restore = useSnapshotRestore();
  const snapshot = state.status === 'ready' ? state.runtime.snapshot : null;
  const exportState = useSnapshotExport({
    snapshot,
    restoreBusy: restore.busy !== 'idle',
    resetRestore: restore.reset,
    failRestore: restore.fail,
  });

  if (state.status !== 'ready') {
    return null;
  }

  const isBusy = exportState.isExporting || restore.busy !== 'idle';
  const displayedNotice = restore.notice ?? exportState.notice;

  async function stageFile(file: File) {
    if (isBusy) {
      return;
    }
    exportState.clearNotice();
    await restore.runStage(() => createFileSnapshotReader(file).readRaw(), {
      fallback: FILE_READ_ERROR,
      successNotice: BACKUP_RESTORE_NOTICE,
      source: BACKUP_SOURCE,
    });
  }

  async function stageTransferCode(code: string) {
    if (isBusy || code.trim().length === 0) {
      return;
    }
    exportState.clearNotice();
    await restore.runStage(() => decodeSnapshotTransferCode(code), {
      fallback: TRANSFER_READ_ERROR,
      successNotice: TRANSFER_RESTORE_NOTICE,
      source: TRANSFER_SOURCE,
    });
  }

  async function pasteTransferCode() {
    if (isBusy) {
      return;
    }
    exportState.clearNotice();
    await restore.runStage(() => createClipboardTransport().readRaw(), {
      fallback: TRANSFER_READ_ERROR,
      successNotice: TRANSFER_RESTORE_NOTICE,
      source: TRANSFER_SOURCE,
    });
  }

  async function exportBackup() {
    await exportState.exportWith(() => createFileSnapshotWriter(), {
      action: 'backup',
      successNotice: EXPORT_NOTICE,
      errorFallback: EXPORT_ERROR,
    });
  }

  async function copyTransferCode() {
    await exportState.exportWith(() => createClipboardTransport(), {
      action: 'copy',
      successNotice: COPY_NOTICE,
      errorFallback: COPY_ERROR,
    });
  }

  return (
    <Stack spacing={3}>
      {restore.error && restore.staged === null ? (
        <Alert severity="error">{restore.error}</Alert>
      ) : null}
      {!restore.error && displayedNotice ? (
        <Alert severity="success">{displayedNotice}</Alert>
      ) : null}
      <DataBackupSection
        busy={isBusy}
        isExporting={exportState.exportingAction === 'backup'}
        onExport={() => {
          void exportBackup();
        }}
        onImportFile={(file) => {
          void stageFile(file);
        }}
      />
      <TransferImportSection
        busy={isBusy}
        isCopying={exportState.exportingAction === 'copy'}
        onCopy={() => {
          void copyTransferCode();
        }}
        onRestoreCode={(code) => {
          void stageTransferCode(code);
        }}
        onPaste={() => {
          void pasteTransferCode();
        }}
      />
      <RestoreSnapshotDialog
        open={restore.staged !== null}
        title="Restore snapshot?"
        source={restore.source ?? undefined}
        staged={restore.staged}
        isApplying={restore.isApplying}
        error={restore.error}
        onCancel={restore.cancel}
        onConfirm={() => {
          void restore.apply();
        }}
      />
    </Stack>
  );
}
