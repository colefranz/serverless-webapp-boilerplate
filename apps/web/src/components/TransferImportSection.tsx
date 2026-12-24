'use client';

import {
  Box,
  Button,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useId, useState } from 'react';

export interface TransferImportSectionProps {
  readonly busy: boolean;
  readonly isCopying: boolean;
  readonly onCopy: () => void;
  readonly onRestoreCode: (code: string) => void;
  readonly onPaste: () => void;
}

export function TransferImportSection({
  busy,
  isCopying,
  onCopy,
  onRestoreCode,
  onPaste,
}: TransferImportSectionProps) {
  const [code, setCode] = useState('');
  const headingId = useId();
  const canRestoreCode = !busy && code.trim().length > 0;

  function handleRestoreCode() {
    if (!canRestoreCode) {
      return;
    }
    onRestoreCode(code);
  }

  return (
    <Box component="section" aria-labelledby={headingId}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack spacing={2}>
          <Typography id={headingId} component="h2" variant="h6">
            Transfer code
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Copy a transfer code to move items to another device, or paste a
            code to review and restore. Device settings are not included.
          </Typography>
          <Button variant="outlined" onClick={onCopy} disabled={busy}>
            {isCopying ? 'Copying…' : 'Copy transfer code'}
          </Button>
          <TextField
            label="Transfer code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            multiline
            minRows={3}
            fullWidth
            size="small"
            disabled={busy}
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button
              variant="contained"
              onClick={handleRestoreCode}
              disabled={!canRestoreCode}
            >
              Restore code
            </Button>
            <Button variant="outlined" onClick={onPaste} disabled={busy}>
              Paste from clipboard
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Box>
  );
}
