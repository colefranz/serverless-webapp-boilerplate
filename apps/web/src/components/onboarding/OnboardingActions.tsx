'use client';

import {
  Button,
  CircularProgress,
  Stack,
  Typography,
  type SxProps,
  type Theme,
} from '@mui/material';
import { useOnboardingNavigation } from './navigation';

interface OnboardingActionsProps {
  readonly primaryLabel: string;
  readonly onPrimary?: () => void;
  readonly primaryType?: 'button' | 'submit';
  readonly primaryVariant?: 'contained' | 'outlined' | 'text';
  readonly primarySx?: SxProps<Theme>;
  readonly primaryHint?: string;
  readonly primaryDisabled?: boolean;
  readonly primaryPending?: boolean;
  readonly hideBack?: boolean;
  readonly onBack?: () => void;
  readonly backPending?: boolean;
}

export function OnboardingActions({
  primaryLabel,
  onPrimary,
  primaryType = 'button',
  primaryVariant = 'contained',
  primarySx,
  primaryHint,
  primaryDisabled = false,
  primaryPending = false,
  hideBack = false,
  onBack,
  backPending = false,
}: OnboardingActionsProps) {
  const { stepIndex, back } = useOnboardingNavigation();

  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{
        alignItems: 'center',
        justifyContent: 'space-between',
        pt: 4,
        mt: 'auto',
      }}
    >
      {stepIndex > 0 && !hideBack ? (
        <Button
          type="button"
          disabled={primaryPending || backPending}
          onClick={onBack ?? back}
        >
          Back
        </Button>
      ) : (
        <span />
      )}

      <Stack spacing={0.5} sx={{ alignItems: 'flex-end' }}>
        <Button
          type={primaryType}
          variant={primaryVariant}
          sx={primarySx}
          startIcon={
            primaryPending ? (
              <CircularProgress size={16} color="inherit" />
            ) : null
          }
          disabled={primaryDisabled || primaryPending}
          onClick={onPrimary}
        >
          {primaryLabel}
        </Button>
        {primaryHint && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ maxWidth: 240, textAlign: 'right' }}
          >
            {primaryHint}
          </Typography>
        )}
      </Stack>
    </Stack>
  );
}
