import path from "node:path";
import { expect, test } from "@playwright/test";
import { register } from "./helpers";

const NOTES = `Photosynthesis has two stages. The light reactions happen on the thylakoid
membrane: photosystem II splits water, releasing oxygen, and the electron transport chain
pumps protons into the thylakoid lumen. ATP synthase uses that gradient to make ATP, while
NADP+ is reduced to NADPH. The Calvin cycle happens in the stroma and uses ATP and NADPH to
fix CO2 with rubisco, producing G3P and regenerating RuBP.`;

test("chat answers a question", async ({ page }) => {
  await register(page);
  await page.goto("/dashboard/chat");

  await page
    .getByPlaceholder(/Ask about a concept/)
    .fill("Explain photosynthesis in two short sentences.");
  await page.getByRole("button", { name: "Send" }).click();

  // The copy button only renders once an assistant message has content.
  await expect(page.getByRole("button", { name: "copy" }).last()).toBeVisible({
    timeout: 120_000,
  });
  await expect(page.getByText(/photosynthesis/i).first()).toBeVisible();
});

test("summarizer produces key points", async ({ page }) => {
  await register(page);
  await page.goto("/dashboard/summarize");

  await page.getByLabel("Your notes").fill(NOTES);
  await page.getByRole("button", { name: "Summarise notes" }).click();

  await expect(page.getByText(/key points/i).first()).toBeVisible({ timeout: 90_000 });
});

test("flashcards generate and can be graded", async ({ page }) => {
  await register(page);
  await page.goto("/dashboard/flashcards");

  await page.getByLabel("Topic or notes").fill("Photosynthesis: light reactions and Calvin cycle");
  await page.getByRole("button", { name: "Generate cards" }).click();

  await expect(page.getByText("QUESTION").first()).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText(/due today/i).first()).toBeVisible();

  await page.getByRole("button", { name: "Review due today" }).click();
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: /^Good/ }).click();
  await expect(page.getByText(/Card 2 of/)).toBeVisible();
});

test("quiz scores answers and collects weak spots", async ({ page }) => {
  await register(page);
  await page.goto("/dashboard/quiz");

  await page.getByLabel("Topic or notes").fill("Cell respiration: glycolysis, Krebs cycle, ETC");
  await page.getByRole("button", { name: "Start quiz" }).click();
  await expect(page.getByText(/Question 1 of/)).toBeVisible({ timeout: 90_000 });

  for (let i = 0; i < 5; i += 1) {
    const options = page.getByTestId("quiz-option");
    await expect(options).toHaveCount(4);
    await options.last().click();
    await page.getByRole("button", { name: /Next question|See results/ }).click();
  }

  await expect(page.getByText(/\d+\/5 correct/)).toBeVisible();
  await expect(page.getByText(/Weak spots/).first()).toBeVisible();
});

test("planner builds a weekly schedule", async ({ page }) => {
  await register(page);
  await page.goto("/dashboard/planner");

  await page.getByPlaceholder("Subject 1").fill("Organic chemistry");
  await page.getByRole("button", { name: "Build my week" }).click();

  await expect(page.getByText(/Monday|Tuesday|Wednesday/).first()).toBeVisible({
    timeout: 90_000,
  });
});

test("document upload, library and summarise from the document", async ({ page }) => {
  await register(page);

  await page.goto("/dashboard/documents");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(path.join(__dirname, "fixtures", "sample.pdf"));

  await expect(page.getByText("sample.pdf").first()).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/characters extracted/i).first()).toBeVisible();

  await page.goto("/dashboard/summarize");
  await page.getByLabel("Source").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Summarise notes" }).click();
  await expect(page.getByText(/key points/i).first()).toBeVisible({ timeout: 90_000 });
});
