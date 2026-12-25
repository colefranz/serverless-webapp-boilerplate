'use client';

import {
  createRestoreController,
  INITIAL_RESTORE_STATE,
  type RestoreBusyState,
  type RestoreState,
  type RestoreStageOptions,
} from '@branz/local-first/snapshot';
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import type { StagedSnapshot } from '../core/snapshot';
import {
  SNAPSHOT_RESTORE_MESSAGES,
  snapshotErrorMessage,
} from '../core/snapshot/restore-messages';
import { useStorageState } from '../lib/storage/storage-context';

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
  readonly apply: () => Promise<void>;
  readonly cancel: () => void;
  readonly fail: (error: unknown, fallback?: string) => void;
  readonly reset: () => void;
}

const noopSubscribe = () => () => undefined;

export function useSnapshotRestore(
  options: UseSnapshotRestoreOptions = {},
): UseSnapshotRestoreResult {
  const { successNotice = SNAPSHOT_RESTORE_MESSAGES.success } = options;
  const storage = useStorageState();
  const snapshot = storage.status === 'ready' ? storage.runtime.snapshot : null;
  const controller = useMemo(
    () =>
      snapshot
        ? createRestoreController({
            snapshot: {
              stage: (value) => snapshot.stage(value),
              apply: (staged) => snapshot.apply(staged.snapshot),
            },
            messages: { ...SNAPSHOT_RESTORE_MESSAGES, success: successNotice },
            errorMessage: snapshotErrorMessage,
          })
        : null,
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
  const getSnapshot = useCallback((): RestoreState<StagedSnapshot> => {
    return controller ? controller.getState() : INITIAL_RESTORE_STATE;
  }, [controller]);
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
  const apply = useCallback(
    () =>
      controller ? controller.apply().then(() => undefined) : Promise.resolve(),
    [controller],
  );
  const cancel = useCallback(() => {
    controller?.reset();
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
    apply,
    cancel,
    fail,
    reset,
  };
}
