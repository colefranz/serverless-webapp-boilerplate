'use client';

import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { useId } from 'react';
import type { StagedSnapshot } from '../core/snapshot';

export interface RestoreSnapshotDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly source?: string;
  readonly staged: StagedSnapshot | null;
  readonly isApplying: boolean;
  readonly error?: string | null;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

export function RestoreSnapshotDialog({
  open,
  title,
  source,
  staged,
  isApplying,
  error = null,
  onCancel,
  onConfirm,
}: RestoreSnapshotDialogProps) {
  const titleId = useId();
  const warningId = useId();

  return (
    <Dialog
      open={open && staged !== null}
      onClose={() => {
        if (!isApplying) {
          onCancel();
        }
      }}
      aria-labelledby={titleId}
      aria-describedby={staged ? warningId : undefined}
      maxWidth="xs"
      fullWidth
    >
      {staged ? (
        <>
          <DialogTitle id={titleId}>{title}</DialogTitle>
          <DialogContent>
            <Stack spacing={1.5}>
              {source ? (
                <Typography variant="overline" color="text.secondary">
                  {source}
                </Typography>
              ) : null}
              <DialogContentText>
                {`Incoming backup: ${staged.counts.active} active and ${staged.counts.archived} archived.`}
              </DialogContentText>
              <DialogContentText>
                {`This device currently has ${staged.localCounts.items} items.`}
              </DialogContentText>
              <DialogContentText id={warningId}>
                Restoring replaces all local items on this device. Device
                settings are not changed.
              </DialogContentText>
              <Stack spacing={0.5}>
                <Typography variant="body2">
                  {`Added: ${staged.changes.added}`}
                </Typography>
                <Typography variant="body2">
                  {`Updated: ${staged.changes.updated}`}
                </Typography>
                <Typography variant="body2">
                  {`Unchanged: ${staged.changes.unchanged}`}
                </Typography>
                <Typography variant="body2">
                  {`Removed: ${staged.changes.removed}`}
                </Typography>
                <Typography variant="body2">
                  {`Tombstones: ${staged.changes.tombstones}`}
                </Typography>
              </Stack>
              {staged.warnings.map((warning) => (
                <Alert key={warning} severity="warning">
                  {warning}
                </Alert>
              ))}
              {error ? <Alert severity="error">{error}</Alert> : null}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={onCancel} disabled={isApplying}>
              Cancel
            </Button>
            <Button
              onClick={onConfirm}
              variant="contained"
              disabled={isApplying}
            >
              {isApplying ? 'Restoring…' : 'Replace data'}
            </Button>
          </DialogActions>
        </>
      ) : null}
    </Dialog>
  );
}
