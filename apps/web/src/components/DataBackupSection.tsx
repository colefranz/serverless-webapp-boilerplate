'use client';

import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { useId, useRef, type ChangeEvent } from 'react';

export interface DataBackupSectionProps {
  readonly busy: boolean;
  readonly isExporting: boolean;
  readonly onExport: () => void;
  readonly onImportFile: (file: File) => void;
}

export function DataBackupSection({
  busy,
  isExporting,
  onExport,
  onImportFile,
}: DataBackupSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const headingId = useId();

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (!file || busy) {
      return;
    }
    onImportFile(file);
  }

  return (
    <Box component="section" aria-labelledby={headingId}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack spacing={2}>
          <Typography id={headingId} component="h2" variant="h6">
            Backup &amp; restore
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Export all items, including archived items, to a JSON file, or
            restore a backup file. Device settings are not included.
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button variant="contained" onClick={onExport} disabled={busy}>
              {isExporting ? 'Exporting…' : 'Export backup'}
            </Button>
            <Button
              variant="outlined"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
            >
              Import backup
            </Button>
          </Stack>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            aria-label="Import backup file"
            hidden
            disabled={busy}
            onChange={(event) => {
              handleFileChange(event);
            }}
          />
        </Stack>
      </Paper>
    </Box>
  );
}
