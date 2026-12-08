// Automated WCAG 2.2 AA checks with axe (PROJECT.md §9 "Accessibility"), on each screen state:
// the start page, an open card, a result with its explanation, the builder, and the privacy page.
// axe finds only part of the problems; keyboard and screen-reader checks stay manual.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function check(page: Page) {
  // axe measures contrast as painted, and the result list fades in from 50 % opacity:
  // wait until the list is loaded and no fade is running
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  await page.evaluate("Promise.allSettled(document.getAnimations().map((a) => a.finished))"); // a string: these files are typechecked without the DOM types
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const found = violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
  expect(found).toEqual([]);
}

for (const locale of ["en-GB", "de-DE"]) {
  test.describe(locale, () => {
    test.use({ locale });
    const nameCard = locale === "de-DE" ? /^Name oder SMILES/ : /^Name or SMILES/;

    test.beforeEach(async ({ page }) => {
      await page.goto("./");
      await expect(page.getByRole("button", { name: nameCard })).toBeEnabled();
    });

    test("start page", async ({ page }) => check(page));

    test("a result with its explanation", async ({ page }) => {
      await page.getByRole("button", { name: nameCard }).click();
      await check(page); // the open card
      await page.getByRole("textbox", { name: nameCard }).fill("Cc1ccc(Cl)cc1");
      await page.keyboard.press("Enter");
      await expect(page.getByRole("heading", { level: 3 }).first()).toBeVisible();
      await check(page);
    });

    test("the Structure Builder", async ({ page }) => {
      await page.getByRole("button", { name: locale === "de-DE" ? /^Struktur bauen/ : /^Build structure/ }).click();
      await check(page);
    });

    test("the privacy page", async ({ page }) => {
      await page.getByRole("link", { name: locale === "de-DE" ? /Datenschutz/ : /Privacy and licences/ }).click();
      await check(page);
    });
  });
}
