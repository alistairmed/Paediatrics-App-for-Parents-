import { test, expect } from '@playwright/test';
import { openWithChild } from './helpers';

const ON = process.env.VITE_ENABLE_MOMENTS === 'true';

test('Moments album is hidden in the normal build', async ({ page }) => {
  test.skip(ON, 'Flag is on for this run');
  await openWithChild(page, 'moments');
  await expect(page.getByRole('heading', { name: /moments/i, level: 2 })).toHaveCount(0);
});

// Run with: VITE_ENABLE_MOMENTS=true npx playwright test e2e/moments.e2e.ts --project=phone
test('Collect, edit and remove a moment', async ({ page }) => {
  test.skip(!ON, 'Needs a build with VITE_ENABLE_MOMENTS=true');
  await openWithChild(page, 'moments');
  await expect(page.getByRole('heading', { name: "Mia's moments" })).toBeVisible();
  await expect(page.getByText('0 moments collected')).toBeVisible();
  await page.getByRole('button', { name: 'First smile. Add this moment' }).click();
  await page.getByLabel('When').fill('2026-01-10');
  await page.getByLabel('Note (optional)').fill('At bath time');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('1 moment collected')).toBeVisible();
  await expect(page.getByRole('button', { name: /First smile, collected 10 Jan 2026/ })).toBeVisible();
  await page.reload();
  await expect(page.getByText('1 moment collected')).toBeVisible();
  await page.getByRole('button', { name: /First smile, collected/ }).click();
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('0 moments collected')).toBeVisible();
});
