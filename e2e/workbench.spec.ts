import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // The bundled preset references a public holiday feed. Keep tests offline.
  await page.route("https://**", route => route.abort());
  await page.goto("/");
  await expect(page.locator("#status-pill")).toContainText("Ready");
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test("default preset renders a visible journal page", async ({ page }) => {
  await expect(page.locator(".page-card svg").first()).toBeVisible();
});

const journal = `calendar: {year: 2027, start_date: "2027-01-01", end_date: "2027-01-31"}
paper: {preset: slim-tall, page_mode: single}
pages:
  - name: Notes
    page: {text: Hello}`;

async function edit(page: Page, yaml: string) {
  await page.locator(".cm-content").press("ControlOrMeta+a");
  await page.keyboard.insertText(yaml);
}

async function showNotes(page: Page) {
  await edit(page, journal);
  await expect(page.locator(".page-sheet")).toHaveCount(1);
  await expect(page.locator(".page-label")).toContainText("Notes");
}

test("editing YAML replaces the preview with one page", async ({ page }) => {
  await showNotes(page);
  await expect(page.locator("#page-meta")).toContainText("94×188mm");
});

test("invalid alignment reports a config error and a corrected edit recovers", async ({ page }) => {
  await edit(page, "pages: [{page: {text: Hello, x_align: 2}}]");
  await expect(page.locator("#error-bar")).toContainText("x_align");
  await showNotes(page);
  await expect(page.locator("#error-bar")).toBeHidden();
  await expect(page.locator("#status-pill")).toContainText("Ready");
});

test("full PDF contains the edited journal", async ({ page }) => {
  await showNotes(page);
  const pending = page.waitForEvent("download");
  await page.locator("#dl-pdf").click();
  const file = await (await pending).path();
  expect(execFileSync("pdfinfo", [file], { encoding: "utf8" })).toMatch(/Pages:\s+1\b/);
  expect(execFileSync("pdftotext", [file, "-"], { encoding: "utf8" })).toContain("Hello");
});

test("loose-leaf preview imposes the journal on A4 sheets", async ({ page }) => {
  await showNotes(page);
  await page.locator("#print-mode").selectOption("loose-leaf");
  await page.locator("#print-preview-imposed").check();
  await expect(page.locator("#page-meta")).toHaveText(/A4 .*sides \(loose-leaf\)/);
  await expect(page.locator(".page-sheet").first()).toBeVisible();
  const ratio = await page.locator(".page-sheet").evaluate((svg: SVGSVGElement) => {
    const { width, height } = svg.viewBox.baseVal;
    return width / height;
  });
  expect(ratio).toBeCloseTo(297 / 210, 2);
});
