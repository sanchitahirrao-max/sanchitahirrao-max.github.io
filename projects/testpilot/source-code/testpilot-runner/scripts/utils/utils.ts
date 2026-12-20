import { Browser, Page } from '@playwright/test';
export class Utils {
  static async newPage(browser: Browser): Promise<Page> { return browser.newPage(); }
  static async login(page: Page): Promise<void> {
    await page.goto(process.env.TP_BASE_URL || 'http://127.0.0.1:8088/demo-app.html');
    if (!process.env.TP_USERNAME || !process.env.TP_PASSWORD) return;
    await page.getByLabel(/username|email/i).first().fill(process.env.TP_USERNAME);
    await page.getByLabel(/password/i).fill(process.env.TP_PASSWORD);
    await page.getByRole('button', { name: /sign in|log in/i }).click();
  }
  static async fillAppInput(page: Page, label: string, value: string) { await page.getByLabel(label, { exact: true }).fill(value); }
  static async clickAppButton(page: Page, label: string) { await page.getByRole('button', { name: label, exact: true }).click(); }
  static async selectAppOption(page: Page, label: string, value: string) { await page.getByLabel(label, { exact: true }).selectOption({ label: value }); }
  static async clickAppTab(page: Page, label: string) { await page.getByRole('tab', { name: label, exact: true }).click(); }
  static async checkAppCheckbox(page: Page, label: string, value = true) { await page.getByLabel(label, { exact: true }).setChecked(value); }
  static async handleUnactivatedModal(page: Page) { /* Optional app-specific onboarding can be supplied by the tester. */ }
}
