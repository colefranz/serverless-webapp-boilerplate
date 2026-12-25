'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useActiveUser } from '../lib/auth';

export interface UseRequireUserResult {
  readonly user: string | null | undefined;
  readonly isLoading: boolean;
}

export function useRequireUser(): UseRequireUserResult {
  const router = useRouter();
  const user = useActiveUser();

  useEffect(() => {
    if (user === null) {
      router.replace('/');
    }
  }, [user, router]);

  return {
    user,
    isLoading: user === undefined,
  };
}
