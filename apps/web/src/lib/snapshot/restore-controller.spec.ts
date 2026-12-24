import {
  STORAGE_SNAPSHOT_VERSION,
  type StorageSnapshot,
} from '@branz/contracts';
import { describe, expect, it, vi } from 'vitest';
import { APP_ERROR_CODES, AppError } from '../../core/app-error';
import {
  InvalidSnapshotError,
  type SnapshotApplyOutcome,
  type StagedSnapshot,
} from '../../core/snapshot';
import {
  INITIAL_RESTORE_STATE,
  SNAPSHOT_APPLY_ERROR,
  createRestoreController,
  snapshotErrorMessage,
} from './restore-controller';

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(reason: unknown): void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function staged(name = 'Incoming'): StagedSnapshot {
  const snapshot: StorageSnapshot = {
    version: STORAGE_SNAPSHOT_VERSION,
    exportedAt: '2026-12-01T09:00:00.000Z',
    items: [
      {
        id: '00000000-0000-4000-8000-000000000001',
        name,
        notes: '',
        createdAt: '2026-12-01T09:00:00.000Z',
        updatedAt: '2026-12-01T09:00:00.000Z',
        deletedAt: null,
      },
    ],
  };
  return {
    snapshot,
    counts: { items: 1, active: 1, archived: 0 },
    localCounts: { items: 0, active: 0, archived: 0 },
    changes: { added: 1, updated: 0, unchanged: 0, removed: 0, tombstones: 0 },
    warnings: [],
  };
}

const outcome: SnapshotApplyOutcome = {
  counts: { items: 1, active: 1, archived: 0 },
};

function createController(stageResult: StagedSnapshot = staged()) {
  const stage = vi.fn<(value: unknown) => Promise<StagedSnapshot>>(
    async () => stageResult,
  );
  const apply = vi.fn<(value: unknown) => Promise<SnapshotApplyOutcome>>(
    async () => outcome,
  );
  const controller = createRestoreController({
    snapshot: { stage, apply },
    successNotice: 'Restored.',
  });
  return { controller, stage, apply };
}

describe('restore controller', () => {
  it('marks staging busy before awaiting readRaw and stages the result', async () => {
    const read = deferred<unknown>();
    const stageResult = staged('Loaded');
    const { controller, stage } = createController(stageResult);

    const run = controller.runStage(() => read.promise);
    expect(controller.getState()).toEqual({
      staged: null,
      busy: 'staging',
      error: null,
      notice: null,
      source: null,
    });

    read.resolve('raw');
    await run;

    expect(stage).toHaveBeenCalledWith('raw');
    expect(controller.getState()).toEqual({
      staged: stageResult,
      busy: 'idle',
      error: null,
      notice: null,
      source: null,
    });
  });

  it('ignores a second stage request while the first read is still pending', async () => {
    const read = deferred<unknown>();
    const secondRead = vi.fn(async () => 'raw-b');
    const stageResult = staged('A');
    const { controller, stage } = createController(stageResult);

    const first = controller.runStage(() => read.promise);
    const second = controller.runStage(secondRead);
    await second;

    expect(secondRead).not.toHaveBeenCalled();
    expect(controller.getState()).toEqual({
      staged: null,
      busy: 'staging',
      error: null,
      notice: null,
      source: null,
    });

    read.resolve('raw-a');
    await first;

    expect(stage).toHaveBeenCalledTimes(1);
    expect(stage).toHaveBeenCalledWith('raw-a');
    expect(controller.getState()).toEqual({
      staged: stageResult,
      busy: 'idle',
      error: null,
      notice: null,
      source: null,
    });
  });

  it('keeps the staged source and uses its success notice on apply', async () => {
    const stageResult = staged('A');
    const { controller } = createController(stageResult);

    await controller.runStage(async () => 'raw', {
      source: 'Transfer code',
      successNotice: 'Transfer code restored.',
    });

    expect(controller.getState()).toMatchObject({
      staged: stageResult,
      source: 'Transfer code',
    });

    await controller.apply();

    expect(controller.getState()).toEqual({
      staged: null,
      busy: 'idle',
      error: null,
      notice: 'Transfer code restored.',
      source: null,
    });
  });

  it('maps readRaw rejections to fallback without staging a snapshot', async () => {
    const { controller, stage } = createController();

    await controller.runStage(
      async () => {
        throw new Error('NotReadableError: file blocked');
      },
      { fallback: 'Could not read file.' },
    );

    expect(stage).not.toHaveBeenCalled();
    expect(controller.getState()).toEqual({
      staged: null,
      busy: 'idle',
      error: 'Could not read file.',
      notice: null,
      source: null,
    });
  });

  it('passes friendly allowlisted app error messages from readRaw', async () => {
    const { controller } = createController();

    await controller.runStage(
      async () => {
        throw new AppError('Friendly read error', APP_ERROR_CODES.fileRead);
      },
      { fallback: 'Fallback' },
    );

    expect(controller.getState().error).toBe('Friendly read error');
  });

  it('falls back for arbitrary app errors from readRaw', async () => {
    const { controller } = createController();

    await controller.runStage(
      async () => {
        throw new AppError('Raw internal detail', 'unexpected-code');
      },
      { fallback: 'Fallback' },
    );

    expect(controller.getState().error).toBe('Fallback');
  });

  it('ignores late fail calls that would clear a staged dialog', async () => {
    const stageResult = staged('A');
    const { controller } = createController(stageResult);
    await controller.runStage(async () => 'raw');

    const stagedState = controller.getState();
    expect(stagedState.staged).toBe(stageResult);
    controller.fail(
      new AppError('Late error', APP_ERROR_CODES.fileRead),
      'Fallback',
    );

    expect(controller.getState()).toBe(stagedState);
    expect(controller.getState()).toEqual({
      staged: stageResult,
      busy: 'idle',
      error: null,
      notice: null,
      source: null,
    });
  });

  it('discards pending stages after reset, cancel, and dispose', async () => {
    const stageResult = staged('A');
    const { controller, stage } = createController(stageResult);

    const resetRead = deferred<unknown>();
    const resetRun = controller.runStage(() => resetRead.promise);
    controller.reset();
    resetRead.resolve('raw');
    await resetRun;

    const cancelRead = deferred<unknown>();
    const cancelRun = controller.runStage(() => cancelRead.promise);
    controller.cancel();
    cancelRead.resolve('raw');
    await cancelRun;

    const disposeRead = deferred<unknown>();
    const disposeRun = controller.runStage(() => disposeRead.promise);
    controller.dispose();
    disposeRead.resolve('raw');
    await disposeRun;

    const rejectRead = deferred<unknown>();
    const rejectRun = controller.runStage(() => rejectRead.promise, {
      fallback: 'Fallback',
    });
    controller.reset();
    rejectRead.reject(new Error('late failure'));
    await rejectRun;

    expect(stage).not.toHaveBeenCalled();
    expect(controller.getState()).toEqual(INITIAL_RESTORE_STATE);
  });

  it('ignores double apply, cancel during apply, and stage during apply', async () => {
    const applyDeferred = deferred<SnapshotApplyOutcome>();
    const stageResult = staged('A');
    const stage = vi.fn(async (): Promise<StagedSnapshot> => stageResult);
    const apply = vi.fn(
      async (): Promise<SnapshotApplyOutcome> => applyDeferred.promise,
    );
    const controller = createRestoreController({
      snapshot: { stage, apply },
      successNotice: 'Restored.',
    });
    await controller.runStage(async () => 'raw');

    const firstApply = controller.apply();
    expect(controller.getState().busy).toBe('applying');
    const secondApply = controller.apply();
    controller.cancel();
    const readRaw = vi.fn(async () => 'other');
    const stageDuringApply = controller.runStage(readRaw);

    expect(apply).toHaveBeenCalledOnce();
    expect(readRaw).not.toHaveBeenCalled();
    expect(controller.getState()).toMatchObject({
      staged: stageResult,
      busy: 'applying',
    });

    applyDeferred.resolve(outcome);
    await Promise.all([firstApply, secondApply, stageDuringApply]);

    expect(controller.getState()).toEqual({
      staged: null,
      busy: 'idle',
      error: null,
      notice: 'Restored.',
      source: null,
    });
  });

  it('retains staged snapshot and error on apply failure, then clears on retry', async () => {
    const stageResult = staged('A');
    const stage = vi.fn(async (): Promise<StagedSnapshot> => stageResult);
    const failure = new AppError(
      'Apply failed friendly',
      APP_ERROR_CODES.invalidSnapshot,
    );
    const apply = vi
      .fn(async (): Promise<SnapshotApplyOutcome> => {
        throw failure;
      })
      .mockImplementationOnce(async () => {
        throw failure;
      });
    const controller = createRestoreController({
      snapshot: { stage, apply },
      successNotice: 'Restored.',
    });
    await controller.runStage(async () => 'raw');

    await controller.apply();

    expect(controller.getState()).toEqual({
      staged: stageResult,
      busy: 'idle',
      error: 'Apply failed friendly',
      notice: null,
      source: null,
    });

    apply.mockImplementationOnce(async () => outcome);
    await controller.apply();

    expect(controller.getState()).toEqual({
      staged: null,
      busy: 'idle',
      error: null,
      notice: 'Restored.',
      source: null,
    });
  });

  it('maps unknown apply failures to the apply fallback and preserves staged', async () => {
    const stageResult = staged('A');
    const stage = vi.fn(async (): Promise<StagedSnapshot> => stageResult);
    const apply = vi.fn(async (): Promise<SnapshotApplyOutcome> => {
      throw new Error('IndexedDB transaction aborted');
    });
    const controller = createRestoreController({
      snapshot: { stage, apply },
      successNotice: 'Restored.',
    });
    await controller.runStage(async () => 'raw');

    await controller.apply();

    expect(controller.getState()).toEqual({
      staged: stageResult,
      busy: 'idle',
      error: SNAPSHOT_APPLY_ERROR,
      notice: null,
      source: null,
    });
  });

  it('clears errors when the next action starts', async () => {
    const read = deferred<unknown>();
    const stageResult = staged('A');
    const { controller } = createController(stageResult);
    await controller.runStage(
      async () => {
        throw new Error('raw failure');
      },
      { fallback: 'Fallback' },
    );
    expect(controller.getState().error).toBe('Fallback');

    const run = controller.runStage(() => read.promise);
    expect(controller.getState()).toEqual({
      staged: null,
      busy: 'staging',
      error: null,
      notice: null,
      source: null,
    });
    read.resolve('raw');
    await run;
    expect(controller.getState().error).toBeNull();
  });
});

describe('snapshotErrorMessage', () => {
  it('passes only allowlisted app-facing error messages', () => {
    expect(snapshotErrorMessage(new InvalidSnapshotError(), 'Fallback')).toBe(
      'This is not a valid local-first boilerplate snapshot.',
    );
    expect(
      snapshotErrorMessage(
        new AppError('Friendly', APP_ERROR_CODES.fileRead),
        'Fallback',
      ),
    ).toBe('Friendly');
    expect(
      snapshotErrorMessage(
        new AppError('Copy failed', APP_ERROR_CODES.clipboardWrite),
        'Fallback',
      ),
    ).toBe('Copy failed');
  });

  it('falls back for unknown app error codes, generic errors, and empty messages', () => {
    expect(
      snapshotErrorMessage(
        new AppError('Raw detail', 'unexpected'),
        'Fallback',
      ),
    ).toBe('Fallback');
    expect(
      snapshotErrorMessage(new Error('NotAllowedError: denied'), 'Fallback'),
    ).toBe('Fallback');
    expect(
      snapshotErrorMessage(
        new DOMException('denied', 'NotAllowedError'),
        'Fallback',
      ),
    ).toBe('Fallback');
    expect(snapshotErrorMessage('nope', 'Fallback')).toBe('Fallback');
    expect(snapshotErrorMessage(null, 'Fallback')).toBe('Fallback');
    expect(
      snapshotErrorMessage(
        new AppError('   ', APP_ERROR_CODES.fileRead),
        'Fallback',
      ),
    ).toBe('Fallback');
  });
});
