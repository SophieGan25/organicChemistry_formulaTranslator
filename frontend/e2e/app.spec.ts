// End-to-end flows of PROJECT.md §9 "Frontend": the input cards, the builder, the isomer list,
// the language switch and the exports. Every test also checks the privacy rule (§4.10):
// the page loads nothing from another server.
import { expect, test, type Page } from "@playwright/test";

let foreign: string[];
test.beforeEach(async ({ page, baseURL }) => {
  foreign = [];
  const own = new URL(baseURL!).origin;
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.protocol.startsWith("http") && url.origin !== own) foreign.push(r.url());
  });
  await page.goto("./");
  // the cards are enabled once RDKit has loaded
  await expect(page.getByRole("button", { name: /^Name or SMILES/ })).toBeEnabled();
});
test.afterEach(() => expect(foreign, "requests to other servers").toEqual([]));

/** Opens an "Enter as" card, types into its field and converts. */
async function enter(page: Page, card: RegExp, text: string) {
  await page.getByRole("button", { name: card }).click();
  await page.getByRole("textbox", { name: card }).fill(text);
  await page.getByRole("button", { name: "Convert" }).click();
}

const resultHeading = (page: Page, name: string) => page.getByRole("heading", { level: 3, name, exact: true });

test("a molecular formula lists every structure", async ({ page }) => {
  await enter(page, /^Molecular formula/, "C4H10");
  await expect(page.getByText("butane", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("2-methylpropane", { exact: true }).first()).toBeVisible();
});

test("a nitrogen compound is found from its formula, with both resonance structures", async ({ page }) => {
  await page.getByRole("button", { name: /^Molecular formula/ }).click();
  const field = page.getByRole("textbox", { name: /^Molecular formula/ });
  await field.fill("C8H9NO2");
  await expect(field).toHaveValue("C₈H₉NO₂"); // counts turn into subscripts while typing
  await page.getByRole("button", { name: "Convert" }).click();
  await page.getByText("N-(4-hydroxyphenyl)ethanamide", { exact: true }).first().click();
  await expect(page.getByTestId("resonance").locator("svg").nth(1)).toBeVisible();
  await expect(page.locator(".lone-pair").first()).toBeVisible();
});

test("a name gives its structure", async ({ page }) => {
  await enter(page, /^Name or SMILES/, "2-methylpropane");
  await expect(resultHeading(page, "2-methylpropane")).toBeVisible();
});

test("SMILES gives the name", async ({ page }) => {
  await enter(page, /^Name or SMILES/, "CCO");
  await expect(resultHeading(page, "ethanol")).toBeVisible();
});

test("a condensed formula gives the name", async ({ page }) => {
  await enter(page, /^Condensed structural formula/, "CH3CH2CH2OH");
  await expect(resultHeading(page, "propan-1-ol")).toBeVisible();
});

test("the language switch renders names in German", async ({ page }) => {
  await enter(page, /^Name or SMILES/, "CCO");
  await expect(resultHeading(page, "ethanol")).toBeVisible();
  await page.getByRole("button", { name: "DE", exact: true }).click();
  await expect(resultHeading(page, "Ethanol")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
});

test("the Structure Builder shows its result", async ({ page }) => {
  await page.getByRole("button", { name: /^Build structure/ }).click();
  await page.getByRole("button", { name: "Show result" }).click();
  await expect(page.getByRole("heading", { level: 3 }).first()).toBeVisible();
});

test("the result can be saved as SVG and PNG", async ({ page }) => {
  await enter(page, /^Name or SMILES/, "CCO");
  await expect(resultHeading(page, "ethanol")).toBeVisible();
  for (const kind of ["SVG", "PNG"]) {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: kind, exact: true }).click();
    expect((await download).suggestedFilename()).toMatch(new RegExp(`\\.${kind.toLowerCase()}$`));
  }
});
