import { test, expect } from '@playwright/test';
import { openWithChild } from './helpers';

test("a parent can send a child's records as a locked file and another phone can add them", async ({ page }) => {
  await openWithChild(page, 'ethics');
  const send = page.locator('form').filter({ has: page.getByRole('button', { name: 'Save Share File' }) });
  await send.getByLabel(/File password/).fill('correct horse battery');
  await send.getByLabel('Repeat password').fill('correct horse battery');
  const download = page.waitForEvent('download');
  await send.getByRole('button', { name: 'Save Share File' }).click();
  const saved = await download;
  expect(saved.suggestedFilename()).toMatch(/^paeds-pouch-share-\d{4}-\d{2}-\d{2}\.json$/);
  const filePath = await saved.path();

  // Now act as the other parent's phone, which has a different child.
  await page.evaluate(() => {
    localStorage.setItem('pedipulse_children', JSON.stringify({ activeId: 'c2', children: [{ id: 'c2', name: 'Max', medications: [], previousMedications: [], allergies: [] }] }));
  });
  await page.reload();

  const open = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Open a share file' }) });
  await open.locator('input[type=file]').setInputFiles(filePath);
  await open.getByLabel('File password').fill('wrong passphrase');
  await open.getByRole('button', { name: 'Open File' }).click();
  await expect(open.getByRole('alert')).toHaveText("That password doesn't open this file.");

  await open.getByLabel('File password').fill('correct horse battery');
  await open.getByRole('button', { name: 'Open File' }).click();
  const dialog = page.getByRole('alertdialog').or(page.getByRole('dialog'));
  await expect(dialog.getByText('Add Mia to this phone?')).toBeVisible();
  await dialog.getByRole('button', { name: 'Add' }).click();

  await page.waitForLoadState('load');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('pedipulse_children')!).children.map((c: { name: string }) => c.name))).toEqual(['Max', 'Mia']);
});
