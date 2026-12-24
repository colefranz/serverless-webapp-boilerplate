'use client';

import { useCallback, useRef, useState } from 'react';
import type { SnapshotWriter } from '../core/transports';
import {
  exportSnapshotThroughTransport,
  type SnapshotExportService,
} from '../lib/snapshot/export-snapshot';

export interface SnapshotExportRequest {
  readonly action?: string;
  readonly successNotice: string;
  readonly errorFallback: string;
}

export interface UseSnapshotExportOptions {
  readonly snapshot: SnapshotExportService | null;
  readonly restoreBusy: boolean;
  readonly resetRestore: () => void;
  readonly failRestore: (error: unknown, fallback?: string) => void;
}

export interface UseSnapshotExportResult {
  readonly isExporting: boolean;
  readonly exportingAction: string | null;
  readonly notice: string | null;
  readonly exportWith: (
    createTransport: () => SnapshotWriter,
    request: SnapshotExportRequest,
  ) => Promise<void>;
  readonly clearNotice: () => void;
}

export function useSnapshotExport(
  options: UseSnapshotExportOptions,
): UseSnapshotExportResult {
  const { snapshot, restoreBusy, resetRestore, failRestore } = options;
  const [isExporting, setIsExporting] = useState(false);
  const [exportingAction, setExportingAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const exporting = useRef(false);

  const clearNotice = useCallback(() => {
    setNotice(null);
  }, []);

  const exportWith = useCallback(
    async (
      createTransport: () => SnapshotWriter,
      request: SnapshotExportRequest,
    ) => {
      if (exporting.current || !snapshot || restoreBusy) {
        return;
      }
      exporting.current = true;
      setIsExporting(true);
      setExportingAction(request.action ?? null);
      setNotice(null);
      resetRestore();
      try {
        await exportSnapshotThroughTransport(snapshot, createTransport);
        setNotice(request.successNotice);
      } catch (error) {
        failRestore(error, request.errorFallback);
      } finally {
        exporting.current = false;
        setIsExporting(false);
        setExportingAction(null);
      }
    },
    [snapshot, restoreBusy, resetRestore, failRestore],
  );

  return {
    isExporting,
    exportingAction,
    notice,
    exportWith,
    clearNotice,
  };
}
