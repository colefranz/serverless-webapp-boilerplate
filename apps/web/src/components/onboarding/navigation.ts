'use client';

import { createContext, useContext } from 'react';

export interface OnboardingNavigation {
  readonly stepIndex: number;
  readonly stepCount: number;
  next(): void;
  back(): void;
  exit(): void;
}

const OnboardingNavigationContext = createContext<OnboardingNavigation | null>(
  null,
);

export const OnboardingNavigationProvider =
  OnboardingNavigationContext.Provider;

export function useOnboardingNavigation(): OnboardingNavigation {
  const navigation = useContext(OnboardingNavigationContext);

  if (!navigation) {
    throw new Error(
      'useOnboardingNavigation must be used within an OnboardingFlow',
    );
  }

  return navigation;
}
