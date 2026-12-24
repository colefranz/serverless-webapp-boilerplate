import { expect, test } from '@playwright/test';

test('renders the app shell heading', async ({ page }) => {
  await page.goto('./');

  const heading = page.getByRole('heading', {
    name: 'Local-first items',
    level: 1,
  });

  await expect(heading).toBeVisible();
  await expect(heading).toHaveCSS('font-weight', '600');
});
