import { expect, test } from "@playwright/test";

test("the example site keeps working offline after the first visit", async ({ page, context }) => {
  await page.goto("/");
  // Wait until the service worker controls the page and has precached the site.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (navigator.serviceWorker.controller === null) {
      await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true });
      });
    }
  });

  await context.setOffline(true);
  await page.goto("/quizzes/showcase-json/");
  await page.getByRole("button", { name: "Start quiz" }).click();
  await page.locator("#wqf-q1-b").check();
  await page.getByRole("button", { name: "Check answer", exact: true }).click();
  await expect(page.locator(".wqf-feedback")).toContainText("Correct");

  await page.goto("/");
  await expect(page.locator(".wqf-quiz-card")).toHaveCount(2);
  await context.setOffline(false);
});
