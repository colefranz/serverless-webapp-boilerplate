import { expect, test } from '@playwright/test';
import { openAsUser } from './support';

test('creates an item and keeps it after reload', async ({ page }) => {
  await openAsUser(page);

  await page
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('Buy milk');
  await page
    .getByRole('textbox', { name: 'Notes (optional)', exact: true })
    .fill('Two liters');
  await page.getByRole('button', { name: 'Add item' }).click();

  const activeItems = page.getByRole('list', { name: 'Active items' });
  await expect(
    activeItems.getByRole('heading', { name: 'Buy milk', level: 3 }),
  ).toBeVisible();
  await expect(activeItems.getByText('Two liters')).toBeVisible();

  await page.reload();

  await expect(
    activeItems.getByRole('heading', { name: 'Buy milk', level: 3 }),
  ).toBeVisible();
  await expect(activeItems.getByText('Two liters')).toBeVisible();
});

test('edits an item name and keeps it after reload', async ({ page }) => {
  await openAsUser(page);

  await page
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('Original');
  await page.getByRole('button', { name: 'Add item' }).click();

  const activeItems = page.getByRole('list', { name: 'Active items' });
  await expect(
    activeItems.getByRole('heading', { name: 'Original', level: 3 }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Edit Original' }).click();
  await page
    .getByRole('textbox', { name: 'Edit name', exact: true })
    .fill('Renamed');
  await page.getByRole('button', { name: 'Save Original' }).click();

  await expect(
    activeItems.getByRole('heading', { name: 'Renamed', level: 3 }),
  ).toBeVisible();
  await expect(
    activeItems.getByRole('heading', { name: 'Original', level: 3 }),
  ).toHaveCount(0);

  await page.reload();

  await expect(
    activeItems.getByRole('heading', { name: 'Renamed', level: 3 }),
  ).toBeVisible();
});

test('ignores empty or whitespace-only names and keeps the form usable', async ({
  page,
}) => {
  await openAsUser(page);

  const nameInput = page.getByRole('textbox', { name: 'Name', exact: true });
  const addButton = page.getByRole('button', { name: 'Add item' });
  const activeItems = page.getByRole('list', { name: 'Active items' });

  await nameInput.fill('Keep me');
  await addButton.click();
  await expect(
    activeItems.getByRole('heading', { name: 'Keep me', level: 3 }),
  ).toBeVisible();

  await nameInput.fill('   ');
  await expect(addButton).toBeDisabled();
  await nameInput.press('Enter');
  await expect(activeItems.getByRole('heading', { level: 3 })).toHaveCount(1);

  await nameInput.fill('');
  await expect(addButton).toBeDisabled();
  await nameInput.press('Enter');
  await expect(activeItems.getByRole('heading', { level: 3 })).toHaveCount(1);

  await nameInput.fill('Second');
  await expect(addButton).toBeEnabled();
  await addButton.click();

  await expect(
    activeItems.getByRole('heading', { name: 'Second', level: 3 }),
  ).toBeVisible();
  await expect(
    activeItems.getByRole('heading', { name: 'Keep me', level: 3 }),
  ).toBeVisible();
});

test('archives an item and restores it', async ({ page }) => {
  await openAsUser(page);

  await page
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('Temporary');
  await page.getByRole('button', { name: 'Add item' }).click();

  const activeItems = page.getByRole('list', { name: 'Active items' });
  const archivedItems = page.getByRole('list', { name: 'Archived items' });
  await expect(
    activeItems.getByRole('heading', { name: 'Temporary', level: 3 }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Delete Temporary' }).click();

  await expect(
    activeItems.getByRole('heading', { name: 'Temporary', level: 3 }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: /Archived \(1\)/ }).click();
  await expect(
    archivedItems.getByRole('heading', { name: 'Temporary', level: 3 }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Restore Temporary' }).click();

  await expect(
    activeItems.getByRole('heading', { name: 'Temporary', level: 3 }),
  ).toBeVisible();
  await expect(
    archivedItems.getByRole('heading', { name: 'Temporary', level: 3 }),
  ).toHaveCount(0);
});
