'use client';

import { AppShell } from '../components/AppShell';
import { ItemsView } from '../components/ItemsView';

export default function HomePage() {
  return (
    <AppShell>
      <ItemsView />
    </AppShell>
  );
}
