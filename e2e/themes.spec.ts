import { test, expect } from "@playwright/test";

const THEMES = ["fashion", "electronics", "grocery", "honey-landing"];

test.describe("StoreBlocks Visual Regression", () => {
  for (const theme of THEMES) {
    test(`renders /themes/${theme} without errors`, async ({ page }) => {
      await page.goto(`/themes/${theme}`);
      await expect(page.locator("body")).toBeVisible();
      await expect(page).toHaveScreenshot(`${theme}.png`, { fullPage: false, maxDiffPixelRatio: 0.05 });
    });
  }
});
