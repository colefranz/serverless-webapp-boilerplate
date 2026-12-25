'use client';

import {
  Box,
  Container,
  IconButton,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { browserIdentity, resolveStepIndex } from '../../core/identity';
import { useIsStandalone } from '../../lib/pwa/standalone';
import {
  SAFE_AREA_BOTTOM,
  SAFE_AREA_LEFT,
  SAFE_AREA_RIGHT,
  SAFE_AREA_TOP,
} from '../../lib/safe-area';
import { OnboardingNavigationProvider } from './navigation';
import {
  ONBOARDING_STEPS,
  type OnboardingStep,
  type OnboardingStepContext,
} from './steps';

interface OnboardingFlowProps {
  readonly accountName: string | null;
  readonly initialStepId: string | null;
  readonly exitHref?: string;
  readonly stepRegistry?: readonly OnboardingStep[];
}

export function OnboardingFlow({
  accountName,
  initialStepId,
  exitHref = '/home',
  stepRegistry = ONBOARDING_STEPS,
}: OnboardingFlowProps): ReactNode {
  const router = useRouter();
  const isStandalone = useIsStandalone();
  const [isStandaloneAtMount] = useState(isStandalone);
  const stepContext = useMemo<OnboardingStepContext>(
    () => ({
      hasActiveUser: accountName !== null,
      isStandalone: isStandaloneAtMount,
    }),
    [accountName, isStandaloneAtMount],
  );
  const steps = useMemo(
    () => stepRegistry.filter((step) => step.isApplicable(stepContext)),
    [stepContext, stepRegistry],
  );
  const [stepIndex, setStepIndex] = useState(() =>
    resolveStepIndex(steps, initialStepId),
  );
  const clampedIndex = Math.min(stepIndex, Math.max(steps.length - 1, 0));
  const finished = useRef(false);
  const stepRef = useRef<HTMLDivElement>(null);

  const exit = useCallback(() => {
    if (finished.current) {
      return;
    }

    finished.current = true;
    router.replace(exitHref);
  }, [exitHref, router]);

  const next = useCallback(() => {
    if (steps.length === 0 || clampedIndex + 1 >= steps.length) {
      exit();
      return;
    }

    setStepIndex(clampedIndex + 1);
  }, [clampedIndex, exit, steps.length]);

  const back = useCallback(() => {
    setStepIndex(Math.max(0, clampedIndex - 1));
  }, [clampedIndex]);

  const currentStep = steps.length === 0 ? undefined : steps[clampedIndex];

  useEffect(() => {
    if (!currentStep || finished.current) {
      return;
    }

    browserIdentity.writeOnboardingSession({ stepId: currentStep.id });

    const activeElement = document.activeElement;
    const focusFellBack =
      !activeElement ||
      activeElement === document.body ||
      activeElement === document.documentElement;

    if (focusFellBack) {
      stepRef.current?.querySelector<HTMLElement>('h1')?.focus();
    }
  }, [clampedIndex, currentStep]);

  const navigation = useMemo(
    () => ({
      stepIndex: clampedIndex,
      stepCount: steps.length,
      next,
      back,
      exit,
    }),
    [back, clampedIndex, exit, next, steps.length],
  );

  if (!currentStep) {
    return null;
  }

  const Step = currentStep.Component;
  const progress = ((clampedIndex + 1) / steps.length) * 100;

  return (
    <OnboardingNavigationProvider value={navigation}>
      <Box
        component="main"
        sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}
      >
        <Container
          maxWidth="sm"
          sx={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            pt: `calc(${SAFE_AREA_TOP} + 24px)`,
            pb: `calc(${SAFE_AREA_BOTTOM} + 24px)`,
            pl: `calc(${SAFE_AREA_LEFT} + 16px)`,
            pr: `calc(${SAFE_AREA_RIGHT} + 16px)`,
          }}
        >
          <Stack spacing={1.5} sx={{ mb: 4 }}>
            <Stack
              direction="row"
              sx={{ alignItems: 'center', justifyContent: 'space-between' }}
            >
              <Typography component="p" variant="h6" sx={{ fontWeight: 700 }}>
                Local-first items
              </Typography>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography variant="caption" color="text.secondary">
                  {`Step ${clampedIndex + 1} of ${steps.length}`}
                </Typography>
                {clampedIndex === 0 && currentStep.id !== 'finish' && (
                  <IconButton
                    aria-label="Exit onboarding"
                    onClick={exit}
                    sx={{ width: 44, height: 44 }}
                  >
                    <Box component="span" aria-hidden sx={{ lineHeight: 1 }}>
                      &times;
                    </Box>
                  </IconButton>
                )}
              </Stack>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={progress}
              aria-label="Onboarding progress"
              aria-valuetext={`Step ${clampedIndex + 1} of ${steps.length}: ${currentStep.title}`}
              sx={{ borderRadius: 999, height: 6 }}
            />
          </Stack>

          <Box
            ref={stepRef}
            sx={{ display: 'flex', flexDirection: 'column', flex: 1 }}
          >
            <Step accountName={accountName} />
          </Box>
        </Container>
      </Box>
    </OnboardingNavigationProvider>
  );
}
