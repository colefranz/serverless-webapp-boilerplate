import { expect, test } from '@playwright/test';
import { openAsUser } from './support';

test('shows the landing without app chrome when signed out', async ({
  page,
}) => {
  await page.goto('./');

  await expect(
    page.getByRole('heading', {
      name: 'Welcome to Local-first items',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Get started' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Home' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Account for / })).toHaveCount(
    0,
  );
});

test('redirects a signed-in visitor from / to /home', async ({ page }) => {
  await openAsUser(page, './');

  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Local-first items', level: 1 }),
  ).toBeVisible();
});

test('redirects a signed-out visitor from /home to the landing', async ({
  page,
}) => {
  await page.goto('./home/');

  await expect(
    page.getByRole('heading', {
      name: 'Welcome to Local-first items',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});
