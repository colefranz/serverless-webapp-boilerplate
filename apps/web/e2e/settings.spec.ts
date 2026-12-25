import { expect, test } from '@playwright/test';
import { openAsUser } from './support';

test('persists the archived expansion setting across reloads', async ({
  page,
}) => {
  await openAsUser(page);

  await page
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('Temporary');
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByRole('button', { name: 'Delete Temporary' }).click();

  const archivedItems = page.getByRole('list', {
    name: 'Archived items',
    includeHidden: true,
  });
  const archivedSummary = page.getByRole('button', {
    name: /Archived \(1\)/,
  });
  const archivedHeading = archivedItems.getByRole('heading', {
    name: 'Temporary',
    level: 3,
    includeHidden: true,
  });
  const expandArchivedSwitch = page.getByRole('switch', {
    name: 'Expand archived items by default',
  });

  await expect(archivedSummary).toBeVisible();
  await expect(archivedHeading).toBeAttached();
  await expect(expandArchivedSwitch).not.toBeChecked();
  await expect(archivedHeading).toBeHidden();

  await expandArchivedSwitch.check();

  await expect(expandArchivedSwitch).toBeChecked();
  await expect(archivedHeading).toBeVisible();

  await page.reload();

  await expect(archivedSummary).toBeVisible();
  await expect(expandArchivedSwitch).toBeChecked();
  await expect(archivedHeading).toBeVisible();
});
