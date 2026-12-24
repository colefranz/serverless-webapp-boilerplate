import {
  isBackupError,
  type BackupErrorReason,
} from '@branz/local-first/backup';
import {
  APP_ERROR_CODES,
  AppError,
  isUserFacingAppErrorCode,
  type UserFacingAppErrorCode,
} from '../app-error';

const reasonCodes: Readonly<Record<BackupErrorReason, UserFacingAppErrorCode>> =
  {
    'clipboard-read': APP_ERROR_CODES.clipboardRead,
    'clipboard-empty': APP_ERROR_CODES.emptyTransferCode,
    'clipboard-unavailable': APP_ERROR_CODES.clipboardUnavailable,
    'clipboard-write': APP_ERROR_CODES.clipboardWrite,
    'invalid-transfer-code': APP_ERROR_CODES.invalidTransferCode,
    'file-read': APP_ERROR_CODES.fileRead,
    'invalid-json': APP_ERROR_CODES.invalidJson,
    'file-write': APP_ERROR_CODES.fileWrite,
  };

export function toAppError(
  error: unknown,
  fallbackMessage: string,
  fallbackCode: UserFacingAppErrorCode,
): AppError {
  if (error instanceof AppError && isUserFacingAppErrorCode(error.code)) {
    return error;
  }
  if (isBackupError(error)) {
    return new AppError(error.message, reasonCodes[error.reason]);
  }
  return new AppError(fallbackMessage, fallbackCode);
}
