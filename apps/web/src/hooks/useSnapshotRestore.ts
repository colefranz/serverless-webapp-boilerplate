'use client';

import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import type { StagedSnapshot } from '../core/snapshot';
import {
  INITIAL_RESTORE_STATE,
  SNAPSHOT_APPLY_ERROR,
  SNAPSHOT_GENERIC_ERROR,
  SNAPSHOT_STAGE_ERROR,
  createRestoreController,
  snapshotErrorMessage,
  type RestoreBusyState,
  type RestoreStageOptions,
} from '../lib/snapshot/restore-controller';
import { useStorageState } from '../lib/storage/storage-context';

export {
  SNAPSHOT_APPLY_ERROR,
  SNAPSHOT_GENERIC_ERROR,
  SNAPSHOT_STAGE_ERROR,
  snapshotErrorMessage,
};

export interface UseSnapshotRestoreOptions {
  readonly successNotice?: string;
}

export interface UseSnapshotRestoreResult {
  readonly staged: StagedSnapshot | null;
  readonly busy: RestoreBusyState;
  readonly isStaging: boolean;
  readonly isApplying: boolean;
  readonly error: string | null;
  readonly notice: string | null;
  readonly source: string | null;
  readonly runStage: (
    readRaw: () => Promise<unknown>,
    options?: RestoreStageOptions,
  ) => Promise<void>;
  readonly stage: (
    raw: unknown,
    options?: RestoreStageOptions,
  ) => Promise<void>;
  readonly apply: () => Promise<void>;
  readonly cancel: () => void;
  readonly fail: (error: unknown, fallback?: string) => void;
  readonly reset: () => void;
}

const noopSubscribe = () => () => undefined;

export function useSnapshotRestore(
  options: UseSnapshotRestoreOptions = {},
): UseSnapshotRestoreResult {
  const { successNotice = 'Backup restored.' } = options;
  const storage = useStorageState();
  const snapshot = storage.status === 'ready' ? storage.runtime.snapshot : null;
  const controller = useMemo(
    () =>
      snapshot ? createRestoreController({ snapshot, successNotice }) : null,
    [snapshot, successNotice],
  );

  useEffect(
    () => () => {
      controller?.dispose();
    },
    [controller],
  );

  const subscribe = useCallback(
    (listener: () => void) =>
      controller ? controller.subscribe(listener) : noopSubscribe(),
    [controller],
  );
  const getSnapshot = useCallback(
    () => (controller ? controller.getState() : INITIAL_RESTORE_STATE),
    [controller],
  );
  const state = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => INITIAL_RESTORE_STATE,
  );

  const runStage = useCallback(
    (readRaw: () => Promise<unknown>, stageOptions?: RestoreStageOptions) =>
      controller
        ? controller.runStage(readRaw, stageOptions)
        : Promise.resolve(),
    [controller],
  );
  const stage = useCallback(
    (raw: unknown, stageOptions?: RestoreStageOptions) =>
      runStage(async () => raw, {
        fallback: SNAPSHOT_STAGE_ERROR,
        ...stageOptions,
      }),
    [runStage],
  );
  const apply = useCallback(
    () => (controller ? controller.apply() : Promise.resolve()),
    [controller],
  );
  const cancel = useCallback(() => {
    controller?.cancel();
  }, [controller]);
  const fail = useCallback(
    (error: unknown, fallback?: string) => {
      controller?.fail(error, fallback);
    },
    [controller],
  );
  const reset = useCallback(() => {
    controller?.reset();
  }, [controller]);

  return {
    staged: state.staged,
    busy: state.busy,
    isStaging: state.busy === 'staging',
    isApplying: state.busy === 'applying',
    error: state.error,
    notice: state.notice,
    source: state.source,
    runStage,
    stage,
    apply,
    cancel,
    fail,
    reset,
  };
}
