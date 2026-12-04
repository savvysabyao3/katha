import { expect, test, type Page } from "@playwright/test";

async function expectChapterCount(page: Page, count: number) {
  await page.getByRole("button", { name: "Choose chapter", exact: true }).click();
  await expect(page.getByRole("navigation", { name: "Story chapters" }).getByRole("link")).toHaveCount(count);
  await page.keyboard.press("Escape");
}

async function chooseChapter(page: Page, title: string) {
  await page.getByRole("button", { name: "Choose chapter", exact: true }).click();
  await page.getByRole("navigation", { name: "Story chapters" }).getByRole("link").filter({ hasText: title }).click();
}

test("navigates the eight confirmed Parent Trap chapters as separate static pages", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("stories/the-parent-trap/");
  await expect(page.getByRole("heading", { name: "Anamnesis", exact: true })).toBeVisible();
  await expectChapterCount(page, 8);
  await expect(page.locator(".story-prose #section-2")).toHaveCount(0);
  await page.getByRole("link", { name: "Next chapter", exact: true }).click();
  await expect(page).toHaveURL(/\/chapters\/miasma\/$/);
  await expect(page.getByRole("heading", { name: "Miasma", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Miasma", exact: true })).toBeVisible();
  await chooseChapter(page, "Aletheia");
  await expect(page).toHaveURL(/\/chapters\/aletheia\/$/);
  await expect(page.getByRole("link", { name: "Next chapter", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Choose chapter", exact: true }).click();
  const chapters = page.getByRole("navigation", { name: "Story chapters" });
  await expect(chapters.getByRole("link")).toHaveCount(8);
  await chapters.getByRole("link").filter({ hasText: "Anamnesis" }).click();
  await expect(page).toHaveURL(/\/stories\/the-parent-trap\/$/);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test("uses confirmed HR chapter names and one flat level of in-chapter sections", async ({ page }) => {
  await page.goto("stories/hr-nightmare/");
  await page.getByRole("button", { name: "Choose chapter", exact: true }).click();
  const chapters = page.getByRole("navigation", { name: "Story chapters" });
  await expect(chapters.getByRole("link")).toHaveCount(3);
  await expect(chapters).toContainText("Prologue");
  await expect(chapters).toContainText("Prism");
  await expect(chapters).toContainText("Malevola I");
  await expect(chapters).not.toContainText("Malevola II");
  const sections = page.getByRole("navigation", { name: "Story sections" });
  await expect(sections.locator("nav")).toHaveCount(0);
  await sections.getByRole("link").filter({ hasText: "SDN Level 2" }).click();
  await expect(page).toHaveURL(/#section-5$/);
  await expect(page.locator("#section-5")).toBeInViewport();
  await page.getByRole("link", { name: "Next chapter", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Prism", exact: true })).toBeVisible();
  await expect(page.locator(".story-prose")).not.toContainText("Operation Cheer-Up Robert");
});

test("remembers a chapter position through navigation and resumes it from the library", async ({ page }) => {
  await page.goto("stories/the-parent-trap/chapters/miasma/");
  await page.evaluate(() => {
    const article = document.querySelector(".story-prose")!;
    const bounds = article.getBoundingClientRect();
    window.scrollTo({ top: bounds.top + window.scrollY + (bounds.height - window.innerHeight) * .4, behavior: "instant" });
  });
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem("katha-reader-v1") || "{}").stories?.["the-parent-trap"]?.chapterProgress || 0)).toBeGreaterThan(.3);
  await page.locator(".back-link").click();
  await expect(page.locator(".featured-story")).toContainText("The Parent Trap");
  await expect(page.locator(".featured-story")).toHaveAttribute("href", /\/chapters\/miasma\/\?resume=1$/);
  const savedProgress = await page.evaluate(() => JSON.parse(localStorage.getItem("katha-reader-v1")!).stories["the-parent-trap"].chapterProgress);
  expect(savedProgress).toBeGreaterThan(.3);
  await page.locator(".featured-story").click();
  await expect(page).toHaveURL(/\/chapters\/miasma\/\?resume=1$/);
  await expect.poll(() => page.evaluate(() => {
    const article = document.querySelector(".story-prose")!;
    const bounds = article.getBoundingClientRect();
    return (window.scrollY - (bounds.top + window.scrollY)) / (bounds.height - window.innerHeight);
  })).toBeGreaterThan(.3);
});

test("keeps old section links working after their chapter moves to a separate page", async ({ page }) => {
  await page.goto("stories/the-parent-trap/#section-3");
  await expect(page).toHaveURL(/\/chapters\/lacuna\/#section-3$/);
  await expect(page.getByRole("heading", { name: "Lacuna", exact: true })).toBeInViewport();
});

test("uses paragraph titles as chapters and keeps viewpoint headings within their chapter", async ({ page }) => {
  await page.goto("stories/from-the-ashes-a-rose/chapters/the-kings-peace/");
  await expect(page.getByRole("heading", { name: "The King's Peace", exact: true })).toBeVisible();
  await expectChapterCount(page, 14);
  await expect(page.locator(".story-prose").getByRole("heading", { name: "Rhaegar", exact: true })).toBeAttached();
  await chooseChapter(page, "Revelation");
  await expect(page.getByRole("heading", { name: "Revelation", exact: true })).toBeVisible();
  await page.goto("stories/winter-high-sins/chapters/halloween/");
  await expectChapterCount(page, 12);
  await expect(page.getByRole("heading", { name: "Halloween", exact: true })).toBeVisible();
  await expect(page.locator(".story-prose").getByRole("heading", { name: "Jon VIII", exact: true })).toBeAttached();
});

test("honors author-confirmed boundaries where the export omitted or misleveled chapter titles", async ({ page }) => {
  await page.goto("stories/please-please-please/");
  await expectChapterCount(page, 4);
  await expect(page.getByRole("heading", { name: "Prologue: The Height of Pride", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Next chapter", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Bimbofication", exact: true })).toBeVisible();
  await expect(page.locator(".story-prose p").filter({ hasText: /\S/ }).first()).toContainText(/Sabrina[’']s fingers/);
  await page.goto("stories/the-last-choice-of-arwen-undomiel/chapters/arwens-intervention/");
  await expectChapterCount(page, 9);
  await expect(page.getByRole("heading", { name: "Arwen's Intervention", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Choose chapter", exact: true }).click();
  await expect(page.getByRole("navigation", { name: "Story sections" })).toContainText("The Power Shift");
  await expect(page.getByRole("navigation", { name: "Story chapters" }).getByRole("link")).toHaveCount(9);
});

test("provides one chapter chooser with keyboard navigation and native dismissal", async ({ page }) => {
  await page.goto("stories/the-parent-trap/chapters/miasma/");
  const trigger = page.getByRole("button", { name: "Choose chapter", exact: true });
  const menu = page.getByRole("dialog", { name: "Find your chapter" });
  await expect(trigger).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Table of contents" })).toHaveCount(0);
  await expect(page.locator(".chapter-picker select")).toHaveCount(0);
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.press("ArrowDown");
  await expect(menu).toBeVisible();
  const current = menu.locator('[aria-current="page"]');
  await expect(current).toContainText("Miasma");
  await expect(current).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menu.getByRole("link").filter({ hasText: "Lacuna" })).toBeFocused();
  await page.keyboard.press("Home");
  await expect(menu.getByRole("link").first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(menu.getByRole("link").last()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await page.mouse.click(4, 4);
  await expect(menu).not.toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await page.getByRole("button", { name: "Close chapter menu" }).click();
  await expect(menu).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test("matches every reading theme and fits a narrow viewport with long chapter lists", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("stories/from-the-ashes-a-rose/chapters/revelation/");
  const trigger = page.getByRole("button", { name: "Choose chapter", exact: true });
  const menu = page.getByRole("dialog", { name: "Find your chapter" });
  for (const theme of ["Daylight", "Parchment", "Midnight"]) {
    await page.getByRole("button", { name: "Reading settings" }).click();
    await page.getByRole("button", { name: theme, exact: true }).click();
    await page.getByRole("button", { name: "Close dialog" }).click();
    const surface = await page.locator(".reader-dialog").evaluate(element => getComputedStyle(element).backgroundColor);
    await trigger.click();
    await expect(menu).toBeVisible();
    await expect(menu).toHaveCSS("background-color", surface);
    await expect(menu.getByRole("navigation", { name: "Story chapters" }).getByRole("link")).toHaveCount(14);
    await expect(menu.locator('[aria-current="page"]')).toBeInViewport();
    const bounds = await menu.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(12);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(308);
    expect(bounds!.y).toBeGreaterThanOrEqual(12);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(628);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.keyboard.press("Escape");
  }
});
