import type { Metadata, Viewport } from 'next';
import { Quicksand as Font } from 'next/font/google';
import type { ReactNode } from 'react';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v16-appRouter';
import { AppShell } from '../components/AppShell';
import { ServiceWorkerRegistrar } from '../components/ServiceWorkerRegistrar';
import { Providers } from './providers';
import { themeBackground } from './theme';
import { withBasePath } from '../lib/base-path';
import './globals.css';

const font = Font({
  weight: '500',
  subsets: ['latin'],
  display: 'swap',
  variable: '--app-font-face',
});

export const metadata: Metadata = {
  title: 'Local-first items',
  description: 'A local-first, browser-only item list backed by IndexedDB',
  icons: {
    apple: withBasePath('/icons/apple-touch-icon.png'),
    icon: withBasePath('/icons/icon-192.png'),
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: themeBackground,
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${font.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <AppRouterCacheProvider options={{ enableCssLayer: true }}>
          <Providers>
            <AppShell>{children}</AppShell>
          </Providers>
        </AppRouterCacheProvider>
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
