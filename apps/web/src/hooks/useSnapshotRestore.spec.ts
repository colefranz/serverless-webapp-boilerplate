import { describe, expect, it } from 'vitest';
import {
  SNAPSHOT_APPLY_ERROR,
  SNAPSHOT_GENERIC_ERROR,
  SNAPSHOT_STAGE_ERROR,
  snapshotErrorMessage,
} from '../lib/snapshot/restore-controller';
import {
  SNAPSHOT_APPLY_ERROR as HOOK_APPLY_ERROR,
  SNAPSHOT_GENERIC_ERROR as HOOK_GENERIC_ERROR,
  SNAPSHOT_STAGE_ERROR as HOOK_STAGE_ERROR,
  snapshotErrorMessage as hookSnapshotErrorMessage,
} from './useSnapshotRestore';

describe('useSnapshotRestore bindings', () => {
  it('re-exports restore controller errors and message helper', () => {
    expect(hookSnapshotErrorMessage).toBe(snapshotErrorMessage);
    expect(HOOK_STAGE_ERROR).toBe(SNAPSHOT_STAGE_ERROR);
    expect(HOOK_APPLY_ERROR).toBe(SNAPSHOT_APPLY_ERROR);
    expect(HOOK_GENERIC_ERROR).toBe(SNAPSHOT_GENERIC_ERROR);
  });
});
