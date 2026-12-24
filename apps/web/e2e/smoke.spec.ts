import { expect, test } from '@playwright/test';

test('renders the scaffold home page', async ({ page }) => {
  await page.goto('./');

  const heading = page.getByRole('heading', {
    name: 'Local-first boilerplate',
    level: 1,
  });

  await expect(heading).toBeVisible();
  await expect(heading).toHaveCSS('font-weight', '600');
  await expect(
    page.getByText(
      'A browser-only starter backed by IndexedDB and localStorage.',
    ),
  ).toBeVisible();
});
