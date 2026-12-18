import { expect, type Page } from "@playwright/test";

export const TEST_PASSWORD = "playwright-pass-123";

export function uniqueEmail(): string {
  return `pw-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@studymate.test`;
}

/** Registers a brand-new account and lands on the dashboard. */
export async function register(page: Page, email: string = uniqueEmail()): Promise<string> {
  await page.goto("/register");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  return email;
}

export async function login(page: Page, email: string, password = TEST_PASSWORD): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}
