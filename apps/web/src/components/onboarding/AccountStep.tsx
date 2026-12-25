'use client';

import { Stack, TextField, Typography } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { setStoredUser } from '../../lib/auth';
import { OnboardingActions } from './OnboardingActions';
import { useOnboardingNavigation } from './navigation';

export function AccountStep() {
  const { next } = useOnboardingNavigation();
  const [name, setName] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmed = name.trim();
    if (!trimmed) {
      return;
    }

    setStoredUser(trimmed);
    next();
  };

  return (
    <Stack
      component="form"
      onSubmit={handleSubmit}
      sx={{ flex: 1 }}
      spacing={3}
    >
      <Stack spacing={1.5}>
        <Typography variant="h4" component="h1" tabIndex={-1}>
          What should we call you?
        </Typography>
        <TextField
          autoFocus
          fullWidth
          label="Name"
          value={name}
          helperText="Used to greet you on this device. You can change it later in Account."
          slotProps={{ htmlInput: { maxLength: 60 } }}
          onChange={(event) => setName(event.target.value)}
        />
      </Stack>

      <OnboardingActions
        primaryLabel="Continue"
        primaryType="submit"
        primaryDisabled={!name.trim()}
      />
    </Stack>
  );
}
