import { expect, test } from "@playwright/test";
import { TEST_PASSWORD, login, register, uniqueEmail } from "./helpers";

test.describe("authentication", () => {
  test("register, log out, log back in", async ({ page }) => {
    const email = await register(page);

    await expect(page.getByText(email)).toBeVisible();
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/$/);

    await login(page, email);
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(email)).toBeVisible();
  });

  test("wrong password shows a safe error", async ({ page }) => {
    const email = uniqueEmail();
    await register(page);
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/$/);

    await login(page, email, "definitely-wrong-password");
    await expect(page.getByRole("alert").filter({ hasText: /incorrect/i })).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("dashboard redirects signed-out visitors to login", async ({ page }) => {
    await page.goto("/dashboard/flashcards");
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  test("duplicate email is rejected", async ({ page }) => {
    const email = await register(page);
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/register");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /already/i })).toBeVisible();
  });
});
