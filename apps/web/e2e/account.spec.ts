import { expect, test } from '@playwright/test';
import { openAsUser, TEST_USER } from './support';

test('renames the account and keeps it after reload', async ({ page }) => {
  await openAsUser(page);
  await page.goto('./account/');

  await page
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('Renamed User');
  await page.getByRole('button', { name: 'Save name' }).click();

  await expect(
    page.getByRole('button', { name: 'Account for Renamed User' }),
  ).toBeVisible();

  await page.reload();

  await expect(
    page.getByRole('textbox', { name: 'Name', exact: true }),
  ).toHaveValue('Renamed User');
});

test('shows backup controls on the account page only', async ({ page }) => {
  await openAsUser(page, './account/');

  await expect(
    page.getByRole('button', { name: 'Export backup' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Import backup' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Copy transfer code' }),
  ).toBeVisible();

  await page.goto('./home/');
  await expect(page.getByRole('button', { name: 'Export backup' })).toHaveCount(
    0,
  );
});

test('shows install guidance on the account page', async ({ page }) => {
  await openAsUser(page, './account/');

  await expect(
    page.getByRole('heading', { name: 'Install app' }),
  ).toBeVisible();
});

test('signs out from the account card and returns to the landing', async ({
  page,
}) => {
  await openAsUser(page, './account/');

  await page.getByRole('button', { name: 'Sign out' }).click();

  await expect(
    page.getByRole('heading', {
      name: 'Welcome to Local-first items',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect(page).not.toHaveURL(/\/account\/?$/);
});

test('signs out from the account menu and returns to the landing', async ({
  page,
}) => {
  await openAsUser(page, './account/');

  await page.getByRole('button', { name: `Account for ${TEST_USER}` }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();

  await expect(
    page.getByRole('heading', {
      name: 'Welcome to Local-first items',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect(page).not.toHaveURL(/\/account\/?$/);
});
