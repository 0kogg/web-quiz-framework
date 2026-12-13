import { expect, test, type Page } from "@playwright/test";
import { finishQuiz, openQuiz } from "./helpers";

// Screenshot comparisons depend on the browser build and installed fonts, so
// they only run when asked: `npm run test:visual:update` records baselines on
// your machine (they are gitignored), `npm run test:visual` compares against them.
test.skip(
  process.env.WQF_VISUAL !== "1",
  "Visual tests run with WQF_VISUAL=1 (npm run test:visual)",
);

async function snap(page: Page, name: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true, maxDiffPixelRatio: 0.002 });
}

const VIEWPORTS = {
  desktop: { width: 1280, height: 800 },
  phone: { width: 375, height: 740 },
} as const;

for (const colorScheme of ["light", "dark"] as const) {
  for (const [device, viewport] of Object.entries(VIEWPORTS)) {
    test.describe(`${device} ${colorScheme}`, () => {
      test.use({ colorScheme, viewport });

      test("catalog", async ({ page }) => {
        await page.goto("/");
        await expect(page.locator(".wqf-quiz-card").first()).toBeVisible();
        await snap(page, `catalog-${device}-${colorScheme}`);
      });

      test("quiz", async ({ page }) => {
        await page.goto("/quizzes/showcase-json/index.html");
        await snap(page, `quiz-intro-${device}-${colorScheme}`);
        await openQuiz(page);
        await page.locator("#wqf-q1-b").check();
        await page.getByRole("button", { name: "Check answer", exact: true }).click();
        await snap(page, `quiz-feedback-${device}-${colorScheme}`);
        await finishQuiz(page);
        await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();
        // The attempt history shows the current time.
        await page.locator(".wqf-history").evaluateAll((elements) => {
          for (const element of elements) {
            element.remove();
          }
        });
        await snap(page, `results-${device}-${colorScheme}`);
      });

      test("flashcards", async ({ page }) => {
        await page.goto("/quizzes/showcase-json/index.html");
        await page.getByRole("button", { name: "Study with flashcards" }).click();
        await page.getByRole("button", { name: "Show answer" }).click();
        await snap(page, `flashcards-${device}-${colorScheme}`);
      });
    });
  }
}
