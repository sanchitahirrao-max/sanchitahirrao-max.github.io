import { test, expect } from '@playwright/test';
test('create a support ticket', async ({ page }) => {
  await page.goto(process.env.TP_BASE_URL || 'http://127.0.0.1:8088/demo-app.html');
  await page.getByLabel('Subject', { exact: true }).fill('Damaged delivery');
  await page.getByLabel('Description', { exact: true }).fill('The parcel arrived with damaged packaging.');
  await page.getByLabel('Priority', { exact: true }).selectOption('High');
  await page.getByRole('button', { name: 'Create Ticket', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Ticket created: Damaged delivery · Priority: High');
});
