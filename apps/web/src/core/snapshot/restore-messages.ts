import type { RestoreMessages } from '@branz/local-first/snapshot';
import { AppError, isUserFacingAppErrorCode } from '../app-error';

export const SNAPSHOT_STAGE_ERROR =
  'This backup could not be read. Check the file and try again.';

export const SNAPSHOT_APPLY_ERROR =
  'This backup could not be restored. Please try again.';

export const SNAPSHOT_GENERIC_ERROR = 'Something went wrong. Please try again.';

export const SNAPSHOT_RESTORE_MESSAGES: RestoreMessages = {
  stage: SNAPSHOT_STAGE_ERROR,
  apply: SNAPSHOT_APPLY_ERROR,
  generic: SNAPSHOT_GENERIC_ERROR,
  success: 'Backup restored.',
};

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
