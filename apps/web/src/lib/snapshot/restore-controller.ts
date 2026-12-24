import { AppError, isUserFacingAppErrorCode } from '../../core/app-error';
import type { SnapshotApplyOutcome, StagedSnapshot } from '../../core/snapshot';

export const SNAPSHOT_STAGE_ERROR =
  'This backup could not be read. Check the file and try again.';

export const SNAPSHOT_APPLY_ERROR =
  'This backup could not be restored. Please try again.';

export const SNAPSHOT_GENERIC_ERROR = 'Something went wrong. Please try again.';

export type RestoreBusyState = 'idle' | 'staging' | 'applying';

export interface RestoreStageOptions {
  readonly fallback?: string;
  readonly successNotice?: string;
  readonly source?: string;
}

export interface RestoreControllerState {
  readonly staged: StagedSnapshot | null;
  readonly busy: RestoreBusyState;
  readonly error: string | null;
  readonly notice: string | null;
  readonly source: string | null;
}

export const INITIAL_RESTORE_STATE: RestoreControllerState = {
  staged: null,
  busy: 'idle',
  error: null,
  notice: null,
  source: null,
};

export interface RestoreSnapshotPort {
  stage(value: unknown): Promise<StagedSnapshot>;
  apply(value: unknown): Promise<SnapshotApplyOutcome>;
}

export interface RestoreControllerOptions {
  readonly snapshot: RestoreSnapshotPort;
  readonly successNotice?: string;
}

export interface RestoreController {
  getState(): RestoreControllerState;
  subscribe(listener: () => void): () => void;
  runStage(
    readRaw: () => Promise<unknown>,
    options?: RestoreStageOptions,
  ): Promise<void>;
  apply(): Promise<void>;
  cancel(): void;
  fail(error: unknown, fallback?: string): void;
  reset(): void;
  dispose(): void;
}

export function snapshotErrorMessage(error: unknown, fallback: string): string {
  if (
    error instanceof AppError &&
    isUserFacingAppErrorCode(error.code) &&
    error.message.trim().length > 0
  ) {
    return error.message;
  }
  return fallback;
}

export function createRestoreController(
  options: RestoreControllerOptions,
): RestoreController {
  const { snapshot, successNotice = 'Backup restored.' } = options;
  let state: RestoreControllerState = INITIAL_RESTORE_STATE;
  const listeners = new Set<() => void>();
  let requestId = 0;
  let pendingSuccessNotice = successNotice;

  function publish(next: RestoreControllerState): void {
    state = next;
    for (const listener of [...listeners]) {
      listener();
    }
  }

  async function runStage(
    readRaw: () => Promise<unknown>,
    stageOptions: RestoreStageOptions = {},
  ): Promise<void> {
    if (state.busy !== 'idle') {
      return;
    }
    const {
      fallback = SNAPSHOT_STAGE_ERROR,
      successNotice: stageNotice,
      source = null,
    } = stageOptions;
    const id = ++requestId;
    pendingSuccessNotice = stageNotice ?? successNotice;
    publish({
      staged: null,
      busy: 'staging',
      error: null,
      notice: null,
      source,
    });
    try {
      const raw = await readRaw();
      if (id !== requestId) {
        return;
      }
      const next = await snapshot.stage(raw);
      if (id !== requestId) {
        return;
      }
      publish({
        staged: next,
        busy: 'idle',
        error: null,
        notice: null,
        source,
      });
    } catch (caught) {
      if (id !== requestId) {
        return;
      }
      publish({
        staged: null,
        busy: 'idle',
        error: snapshotErrorMessage(caught, fallback),
        notice: null,
        source: null,
      });
    }
  }

  async function apply(): Promise<void> {
    if (state.busy !== 'idle' || state.staged === null) {
      return;
    }
    const id = ++requestId;
    const value = state.staged.snapshot;
    publish({
      ...state,
      busy: 'applying',
      error: null,
      notice: null,
    });
    try {
      await snapshot.apply(value);
      if (id !== requestId) {
        return;
      }
      publish({
        staged: null,
        busy: 'idle',
        error: null,
        notice: pendingSuccessNotice,
        source: null,
      });
    } catch (caught) {
      if (id !== requestId) {
        return;
      }
      publish({
        staged: state.staged,
        busy: 'idle',
        error: snapshotErrorMessage(caught, SNAPSHOT_APPLY_ERROR),
        notice: null,
        source: state.source,
      });
    }
  }

  function cancel(): void {
    if (state.busy === 'applying') {
      return;
    }
    requestId += 1;
    pendingSuccessNotice = successNotice;
    publish(INITIAL_RESTORE_STATE);
  }

  function fail(
    error: unknown,
    fallback: string = SNAPSHOT_GENERIC_ERROR,
  ): void {
    if (state.busy !== 'idle' || state.staged !== null) {
      return;
    }
    publish({
      ...state,
      busy: 'idle',
      error: snapshotErrorMessage(error, fallback),
      notice: null,
    });
  }

  function reset(): void {
    if (state.busy === 'applying') {
      return;
    }
    requestId += 1;
    pendingSuccessNotice = successNotice;
    publish(INITIAL_RESTORE_STATE);
  }

  function dispose(): void {
    requestId += 1;
    pendingSuccessNotice = successNotice;
    state = INITIAL_RESTORE_STATE;
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    runStage,
    apply,
    cancel,
    fail,
    reset,
    dispose,
  };
}
