import { expect, test } from '@playwright/test';
import { openAsUser } from './support';

test('renders the home heading and active home tab', async ({ page }) => {
  await openAsUser(page);

  const heading = page.getByRole('heading', {
    name: 'Local-first items',
    level: 1,
  });

  await expect(heading).toBeVisible();
  await expect(heading).toHaveCSS('font-weight', '600');
  await expect(page.getByRole('tab', { name: 'Home' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});
