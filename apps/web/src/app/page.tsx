'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { AppLoadingOverlay } from '../components/AppLoadingOverlay';
import { PublicLanding } from '../components/PublicLanding';
import { useActiveUser } from '../lib/auth';

export default function LandingPage() {
  const router = useRouter();
  const user = useActiveUser();

  useEffect(() => {
    if (typeof user === 'string') {
      router.replace('/home');
    }
  }, [user, router]);

  if (user === undefined || typeof user === 'string') {
    return <AppLoadingOverlay />;
  }

  return <PublicLanding />;
}
