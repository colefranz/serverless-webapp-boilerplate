'use client';

import { Stack } from '@mui/material';
import { AppShell } from '../components/AppShell';
import { BackupRestorePanel } from '../components/BackupRestorePanel';
import { ItemsView } from '../components/ItemsView';

export default function HomePage() {
  return (
    <AppShell>
      <Stack spacing={3}>
        <ItemsView />
        <BackupRestorePanel />
      </Stack>
    </AppShell>
  );
}
