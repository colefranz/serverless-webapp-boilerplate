import { describe, expect, it } from 'vitest';
import { APP_ERROR_CODES, AppError } from '../app-error';
import { InvalidSnapshotError } from './snapshot';
import { snapshotErrorMessage } from './restore-messages';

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
