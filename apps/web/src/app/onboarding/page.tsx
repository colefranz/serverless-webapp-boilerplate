'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { OnboardingFlow } from '../../components/onboarding/OnboardingFlow';
import { browserIdentity } from '../../core/identity';
import { getStoredUser, useActiveUser } from '../../lib/auth';

type EntryDecision =
  | { readonly status: 'redirect' }
  | { readonly status: 'flow'; readonly initialStepId: string | null };

function resolveEntry(): EntryDecision {
  const storedUser = getStoredUser();

  if (storedUser !== null && browserIdentity.isOnboardingComplete()) {
    return { status: 'redirect' };
  }

  const session = browserIdentity.readOnboardingSession();
  const isStale = storedUser === null && session?.stepId === 'finish';

  return {
    status: 'flow',
    initialStepId: isStale ? null : (session?.stepId ?? null),
  };
}

export default function OnboardingPage() {
  const router = useRouter();
  const user = useActiveUser();
  const [entry] = useState<EntryDecision>(() => resolveEntry());

  useEffect(() => {
    if (entry.status === 'redirect') {
      router.replace('/home');
    }
  }, [entry.status, router]);

  if (user === undefined || entry.status === 'redirect') {
    return <AppLoadingOverlay />;
  }

  return (
    <OnboardingFlow
      accountName={user}
      initialStepId={entry.initialStepId}
      exitHref={user ? '/home' : '/'}
    />
  );
}
