'use client';

import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import {
  promptInstall,
  useCanPromptInstall,
  type InstallOutcome,
} from '../../lib/pwa/install';
import { useIsIos } from '../../lib/pwa/standalone';

const BROWSER_STEPS = [
  'Open your browser menu or look for the install icon in the address bar.',
  'Choose Install app (or Add to Home Screen).',
] as const;

export function InstallGuidance() {
  const canPrompt = useCanPromptInstall();
  const isIos = useIsIos();
  const [outcome, setOutcome] = useState<InstallOutcome>(null);
  const [isPending, setIsPending] = useState(false);

  const handleInstall = async () => {
    setIsPending(true);
    const result = await promptInstall();
    setIsPending(false);
    setOutcome(result);
  };

  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        Open Local-first items full screen from your home screen. It works
        offline and asks for no permissions beyond what your browser already
        has.
      </Typography>

      {outcome === 'accepted' ? (
        <Alert severity="success">
          Local-first items is on your home screen.
        </Alert>
      ) : (
        <>
          {canPrompt ? (
            <Box>
              <Button
                variant="contained"
                disabled={isPending}
                onClick={handleInstall}
              >
                Add to home screen
              </Button>
            </Box>
          ) : isIos ? (
            <Typography variant="body2" color="text.secondary">
              Share &rarr; Add to Home Screen. Takes a few seconds — no App
              Store download.
            </Typography>
          ) : (
            <Box
              component="ol"
              sx={{ m: 0, pl: 2.5, display: 'grid', rowGap: 0.75 }}
            >
              {BROWSER_STEPS.map((step) => (
                <Typography
                  key={step}
                  component="li"
                  variant="body2"
                  color="text.secondary"
                >
                  {step}
                </Typography>
              ))}
            </Box>
          )}

          {outcome === 'dismissed' && (
            <Alert severity="info">
              No problem. You can install it later from Account.
            </Alert>
          )}
        </>
      )}
    </Stack>
  );
}
