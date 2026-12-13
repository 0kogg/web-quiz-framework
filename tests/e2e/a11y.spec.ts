import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { finishQuiz, openQuiz } from "./helpers";

/** Fails on any WCAG 2.1 A/AA violation axe finds on the current page state. */
async function expectNoViolations(page: Page, screen: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.map(
    (violation) =>
      `${violation.id} (${violation.impact ?? "?"}): ${violation.help}\n    ${violation.nodes
        .slice(0, 3)
        .map((node) => node.target.join(" "))
        .join("\n    ")}`,
  );
  expect(summary, `${screen} has accessibility violations`).toEqual([]);
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`accessibility scan (${colorScheme})`, () => {
    test.use({ colorScheme });

    test("catalog, filters, and settings", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator(".wqf-quiz-card").first()).toBeVisible();
      await expectNoViolations(page, "catalog");
      await page.getByRole("button", { name: "Settings" }).click();
      await expectNoViolations(page, "settings dialog");
    });

    test("quiz intro, questions, and results", async ({ page }) => {
      await page.goto("/quizzes/showcase-json/index.html");
      await expectNoViolations(page, "quiz intro");
      await openQuiz(page);
      await expectNoViolations(page, "question");
      await page.locator("#wqf-q1-b").check();
      await page.getByRole("button", { name: "Check answer", exact: true }).click();
      await expectNoViolations(page, "question feedback");
      await finishQuiz(page);
      await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();
      await expectNoViolations(page, "results");
    });

    test("flashcards", async ({ page }) => {
      await page.goto("/quizzes/showcase-json/index.html");
      await page.getByRole("button", { name: "Study with flashcards" }).click();
      await expectNoViolations(page, "flashcard front");
      await page.getByRole("button", { name: "Show answer" }).click();
      await expectNoViolations(page, "flashcard back");
    });
  });
}
