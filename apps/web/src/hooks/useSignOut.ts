'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { clearStoredUser } from '../lib/auth';

export function useSignOut(): () => void {
  const queryClient = useQueryClient();
  const router = useRouter();

  return () => {
    clearStoredUser();
    queryClient.clear();
    router.replace('/');
  };
}
