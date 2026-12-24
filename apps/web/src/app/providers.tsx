'use client';

import { CssBaseline, ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { SettingsProvider } from '../lib/settings/settings-context';
import { StorageProvider } from '../lib/storage/storage-context';
import { theme } from './theme';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <StorageProvider>
          <SettingsProvider>{children}</SettingsProvider>
        </StorageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
