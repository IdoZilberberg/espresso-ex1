import path from 'node:path';

import { expect, test } from '@playwright/test';

const SAMPLE_CSV = path.resolve(import.meta.dirname, '../issues.csv');
const SAMPLE_CSV_ROWS = 8;
const E2E_SITES = [
  ['Site-101', 'US'],
  ['Site-202', 'EU'],
  ['Site-303', 'UK'],
  ['Site-404', 'JP'],
  ['Site-999', 'US'],
] as const;

test('create, find, resolve, import, count and delete issues', async ({ page }) => {
  const title = `E2E issue ${Date.now()}`;

  await page.goto('/');
  await page.getByRole('link', { name: 'Admin' }).click();
  for (const [name, location] of E2E_SITES) {
    await page.getByTestId('site-name').fill(name);
    await page.getByTestId('site-location').click();
    await page.getByRole('option', { name: location, exact: true }).click();
    await page.getByTestId('site-add').click();
    await expect(page.getByTestId('site-row').filter({ hasText: name })).toHaveCount(1);
  }

  await page.getByRole('link', { name: 'Issues' }).click();
  await page.getByTestId('create-open').click();
  await page.getByTestId('create-title').fill(title);
  await page.getByTestId('create-description').fill('Created by the end-to-end test');
  await page.getByTestId('create-site').click();
  await page.getByRole('option', { name: 'Site-999' }).click();
  await page.getByTestId('create-severity').click();
  await page.getByRole('option', { name: 'Major' }).click();
  await page.getByTestId('create-submit').click();
  await expect(page.getByText('Issue created')).toBeVisible();

  const createdRow = page.getByTestId('issue-row').filter({ hasText: title });
  await expect(createdRow).toHaveCount(1);

  await page.getByLabel('Import CSV file').setInputFiles(SAMPLE_CSV);
  await expect(page.getByText(`Imported ${SAMPLE_CSV_ROWS} issues`)).toBeVisible();
  await expect(
    page.getByTestId('issue-row').filter({ hasText: 'Drug temp excursion' }),
  ).toHaveCount(1);

  await page.getByTestId('filter-search').fill(title);
  await expect(page.getByTestId('issue-row')).toHaveCount(1);

  await createdRow.getByRole('button', { name: 'Resolve' }).click();
  await expect(createdRow.getByRole('button', { name: 'Resolve' })).toHaveCount(0);
  await expect(createdRow.getByText('Resolved')).toBeVisible();

  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByTestId('count-status-open')).toHaveText('Open: 4');
  await expect(page.getByTestId('count-status-in_progress')).toHaveText('In Progress: 2');
  await expect(page.getByTestId('count-status-resolved')).toHaveText('Resolved: 3');
  await expect(page.getByTestId('count-severity-minor')).toHaveText('Minor: 2');
  await expect(page.getByTestId('count-severity-major')).toHaveText('Major: 5');
  await expect(page.getByTestId('count-severity-critical')).toHaveText('Critical: 2');

  await page.getByRole('link', { name: 'Issues' }).click();
  await page.getByTestId('filter-search').fill(title);
  await page
    .getByTestId('issue-row')
    .filter({ hasText: title })
    .getByRole('button', { name: 'Delete' })
    .click();
  await page.getByTestId('delete-confirm').click();
  await expect(page.getByText('Issue deleted')).toBeVisible();
  await expect(page.getByTestId('issue-row').filter({ hasText: title })).toHaveCount(0);
});
