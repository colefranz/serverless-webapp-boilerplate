'use client';

import { alpha, Box, Stack, Typography } from '@mui/material';
import { useIsIos } from '../../lib/pwa/standalone';
import { InstallGuidance } from './InstallGuidance';
import { OnboardingActions } from './OnboardingActions';
import { useOnboardingNavigation } from './navigation';

export function InstallStep() {
  const { next } = useOnboardingNavigation();
  const isIos = useIsIos();

  return (
    <Stack sx={{ flex: 1 }} spacing={3}>
      <Stack spacing={1.5}>
        <Typography variant="h4" component="h1" tabIndex={-1}>
          Keep Local-first items one tap away
        </Typography>
        <Typography color="text.secondary">
          Adding Local-first items to your home screen makes it feel like a
          regular app: one tap to open, full screen, and available offline. You
          can also install later from Account.
        </Typography>
        {isIos && (
          <Typography color="text.secondary">
            Apple keeps Safari data separate from Home Screen apps, so
            installing now keeps your items together in the app — no manual
            transfer later.
          </Typography>
        )}
      </Stack>

      <Box
        sx={(theme) => ({
          border: `1px solid ${alpha(theme.palette.primary.main, 0.5)}`,
          borderRadius: 2,
          backgroundColor: alpha(theme.palette.primary.main, 0.08),
          p: 2,
        })}
      >
        <InstallGuidance />
      </Box>

      <OnboardingActions
        primaryLabel={isIos ? 'Try in browser first' : 'Continue in browser'}
        primaryVariant="text"
        primarySx={{ color: 'text.secondary' }}
        primaryHint={
          isIos
            ? 'Installing later is fine — you can install it from Account.'
            : 'You can also install later from Account.'
        }
        onPrimary={next}
      />
    </Stack>
  );
}
