'use client';

import { Stack, Typography } from '@mui/material';
import { browserIdentity } from '../../core/identity';
import { OnboardingActions } from './OnboardingActions';
import { useOnboardingNavigation } from './navigation';
import type { OnboardingStepProps } from './steps';

export function FinishStep({ accountName }: OnboardingStepProps) {
  const { exit } = useOnboardingNavigation();

  const handleStart = () => {
    if (!accountName) {
      return;
    }

    browserIdentity.completeOnboarding();
    exit();
  };

  return (
    <Stack sx={{ flex: 1 }} spacing={3}>
      <Stack spacing={1.5}>
        {accountName ? (
          <>
            <Typography variant="h4" component="h1" tabIndex={-1}>
              {"You're all set"}
            </Typography>
            <Typography color="text.secondary">
              {`Nice work, ${accountName}. Your app is ready — add your first item whenever you like.`}
            </Typography>
          </>
        ) : (
          <>
            <Typography variant="h4" component="h1" tabIndex={-1}>
              Add a name to finish
            </Typography>
            <Typography color="text.secondary">
              Go back and add a name so we know what to call you.
            </Typography>
          </>
        )}
      </Stack>

      <OnboardingActions
        primaryLabel="Open app"
        primaryDisabled={!accountName}
        hideBack={Boolean(accountName)}
        onPrimary={handleStart}
      />
    </Stack>
  );
}
