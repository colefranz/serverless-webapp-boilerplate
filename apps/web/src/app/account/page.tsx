'use client';

import {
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
import { useRequireUser } from '../../hooks/useRequireUser';
import { useSignOut } from '../../hooks/useSignOut';
import { setStoredUser } from '../../lib/auth';

export default function AccountPage() {
  const { user, isLoading } = useRequireUser();
  const signOut = useSignOut();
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

        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="subtitle1">Sign out</Typography>
              <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                <Button variant="outlined" onClick={signOut}>
                  Logout
                </Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </Stack>
    </Container>
  );
}
