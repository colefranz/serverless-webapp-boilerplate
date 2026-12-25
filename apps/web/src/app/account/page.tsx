'use client';

import {
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState, type FormEvent } from 'react';
import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { BackupRestorePanel } from '../../components/BackupRestorePanel';
import { InstallGuidance } from '../../components/onboarding/InstallGuidance';
import { useRequireUser } from '../../hooks/useRequireUser';
import { useSignOut } from '../../hooks/useSignOut';
import { setStoredUser } from '../../lib/auth';
import { useIsStandalone } from '../../lib/pwa/standalone';

export default function AccountPage() {
  const { user, isLoading } = useRequireUser();
  const signOut = useSignOut();
  const isStandalone = useIsStandalone();
  const [nameDraft, setNameDraft] = useState<string | null>(null);

  if (isLoading || typeof user !== 'string') {
    return <AppLoadingOverlay />;
  }

  const name = nameDraft ?? user;
  const isDirty = name.trim() !== user;

  const handleRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmed = name.trim();
    if (!trimmed || !isDirty) {
      return;
    }

    setStoredUser(trimmed);
    setNameDraft(null);
  };

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
          Account
        </Typography>

        <Card variant="outlined">
          <CardContent>
            <Stack component="form" onSubmit={handleRename} spacing={2}>
              <Box>
                <Typography variant="subtitle1">Name</Typography>
                <Typography variant="body2" color="text.secondary">
                  Shown on this device.
                </Typography>
              </Box>
              <TextField
                fullWidth
                label="Name"
                value={name}
                slotProps={{ htmlInput: { maxLength: 60 } }}
                onChange={(event) => setNameDraft(event.target.value)}
              />
              <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                <Button
                  type="submit"
                  variant="contained"
                  size="small"
                  disabled={!name.trim() || !isDirty}
                >
                  Save name
                </Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>

        <BackupRestorePanel />

        {!isStandalone && (
          <Card variant="outlined">
            <CardContent>
              <Stack spacing={1.5}>
                <Typography variant="subtitle1">Install app</Typography>
                <InstallGuidance />
              </Stack>
            </CardContent>
          </Card>
        )}

        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="subtitle1">Sign out</Typography>
              <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                <Button variant="outlined" onClick={signOut}>
                  Sign out
                </Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </Stack>
    </Container>
  );
}
