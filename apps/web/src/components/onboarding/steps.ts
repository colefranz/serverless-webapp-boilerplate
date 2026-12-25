'use client';

import type { ComponentType } from 'react';
import { AccountStep } from './AccountStep';
import { FinishStep } from './FinishStep';
import { InstallStep } from './InstallStep';

export interface OnboardingStepContext {
  readonly hasActiveUser: boolean;
  readonly isStandalone: boolean;
}

export interface OnboardingStepProps {
  readonly accountName: string | null;
}

export interface OnboardingStep {
  readonly id: string;
  readonly title: string;
  readonly isApplicable: (context: OnboardingStepContext) => boolean;
  readonly Component: ComponentType<OnboardingStepProps>;
}

export const INSTALL_STEP: OnboardingStep = {
  id: 'install',
  title: 'Install',
  isApplicable: ({ isStandalone }) => !isStandalone,
  Component: InstallStep,
};

export const ACCOUNT_STEP: OnboardingStep = {
  id: 'account',
  title: 'Account',
  isApplicable: ({ hasActiveUser }) => !hasActiveUser,
  Component: AccountStep,
};

export const FINISH_STEP: OnboardingStep = {
  id: 'finish',
  title: 'Finish',
  isApplicable: () => true,
  Component: FinishStep,
};

export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  INSTALL_STEP,
  ACCOUNT_STEP,
  FINISH_STEP,
];
