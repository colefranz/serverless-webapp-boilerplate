export const APP_ERROR_CODES = {
  fileRead: 'file-read',
  fileWrite: 'file-write',
  invalidJson: 'invalid-json',
  invalidSnapshot: 'invalid-snapshot',
  emptyTransferCode: 'empty-transfer-code',
  invalidTransferCode: 'invalid-transfer-code',
  clipboardRead: 'clipboard-read',
  clipboardWrite: 'clipboard-write',
  clipboardEmpty: 'clipboard-empty',
  clipboardUnavailable: 'clipboard-unavailable',
} as const;

export type UserFacingAppErrorCode =
  (typeof APP_ERROR_CODES)[keyof typeof APP_ERROR_CODES];

const userFacingAppErrorCodes: ReadonlySet<string> = new Set(
  Object.values(APP_ERROR_CODES),
);

export function isUserFacingAppErrorCode(
  code: string,
): code is UserFacingAppErrorCode {
  return userFacingAppErrorCodes.has(code);
}

export class AppError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = 'AppError';
    this.code = code;
  }
}
