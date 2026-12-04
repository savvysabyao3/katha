import { expect, test } from "@playwright/test";

test("browses fandoms, searches story text, and keeps bookmarks across reloads", async ({ page, request }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Familiar worlds." })).toBeVisible();
  await expect(page.locator(".story-card")).toHaveCount(8);
  await page.getByRole("button", { name: "Harry Potter 1", exact: true }).click();
  await expect(page.locator(".story-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Bookmark The Philosopher's Stone Redux", exact: true }).click();
  await page.getByRole("link", { name: "My bookmarks", exact: true }).click();
  await expect(page.locator(".story-card")).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole("button", { name: "Remove bookmark for The Philosopher's Stone Redux" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /All stories/ }).click();
  await page.getByRole("button", { name: "All fandoms" }).click();
  await page.getByRole("searchbox", { name: "Search stories" }).fill("Arwen");
  await expect(page.locator(".story-card").first()).toBeVisible();
  await expect(page.locator(".story-card").filter({ hasText: "The Last Choice of Arwen Undómiel" })).toHaveCount(1);
  const index: { id: string; text: string }[] = await (await request.get("search-index.json")).json();
  const phrase = index.find(s => s.id === "the-philosophers-stone-redux")!.text.slice(400, 450);
  await page.getByRole("searchbox", { name: "Search stories" }).fill(phrase);
  await expect(page.locator(".story-card")).toHaveCount(1);
  await expect(page.locator(".story-card h3")).toHaveText("The Philosopher's Stone Redux");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test("reader preferences, bookmarks, section navigation, and progress persist", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("stories/the-philosophers-stone-redux/");
  await expect(page.getByRole("heading", { name: "The Philosopher's Stone Redux", exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Reading settings" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.getByRole("button", { name: "Parchment" }).click();
  await page.getByRole("button", { name: "Aa Modern" }).click();
  await page.getByLabel("Text size").fill("24");
  await page.getByRole("button", { name: "Wide", exact: true }).click();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "sepia");
  await expect(page.locator(".story-prose")).toHaveClass(/font-sans reading-width-wide/);
  await page.getByRole("button", { name: "Bookmark story", exact: true }).click();
  await page.getByRole("button", { name: "Choose chapter", exact: true }).click();
  await expect(dialog.getByRole("navigation", { name: "Story chapters" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    const article = document.querySelector(".story-prose")!;
    const bounds = article.getBoundingClientRect();
    window.scrollTo({ top: bounds.top + window.scrollY + (bounds.height - window.innerHeight) * .4, behavior: "instant" });
  });
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem("katha-reader-v1") || "{}").stories?.["the-philosophers-stone-redux"]?.progress || 0)).toBeGreaterThan(.3);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "sepia");
  await expect(page.locator(".story-prose")).toHaveClass(/font-sans reading-width-wide/);
  await expect(page.getByRole("button", { name: "Remove story bookmark" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Continue reading", exact: true })).toBeAttached();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.getByRole("button", { name: "Continue reading", exact: true }).click();
  await expect.poll(async () => page.evaluate(() => {
    const article = document.querySelector(".story-prose")!;
    const bounds = article.getBoundingClientRect();
    return (window.scrollY - (bounds.top + window.scrollY)) / (bounds.height - window.innerHeight);
  })).toBeGreaterThan(.3);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test("exported image routes work beneath the repository base path", async ({ page, request }) => {
  await page.goto("stories/hr-nightmare/chapters/prism/");
  const image = page.locator(".story-prose img").first();
  const source = await image.getAttribute("src");
  expect(source).toMatch(/^\/katha\/illustrations\//);
  expect(Number(await image.getAttribute("width"))).toBeGreaterThan(0);
  const response = await request.get(source!);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/webp");
});

test("blocked browser storage reports an explicit warning", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Storage blocked", "QuotaExceededError"); };
  });
  await page.goto("./");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "could not save" })).toBeVisible();
});

test("shows imported covers, retains fallback artwork, and uses covers for continued stories", async ({ page, request }) => {
  await page.goto("./");
  const covered = page.locator(".story-card").filter({ has: page.getByRole("heading", { name: "Winter High Sins", exact: true }) });
  const image = covered.locator(".story-cover-image");
  await expect(image).toBeVisible();
  const source = await image.getAttribute("src");
  expect(source).toMatch(/^\/katha\/illustrations\/winter-high-sins\//);
  expect((await request.get(source!)).status()).toBe(200);
  await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(covered.locator(".artwork")).toHaveCount(0);
  const withoutCover = page.locator(".story-card").filter({ has: page.getByRole("heading", { name: "HR Nightmare", exact: true }) });
  await expect(withoutCover.locator(".artwork")).toBeVisible();
  await expect(withoutCover.locator(".story-cover-image")).toHaveCount(0);
  await page.evaluate(() => {
    localStorage.setItem("katha-reader-v1", JSON.stringify({ stories: { "winter-high-sins": { progress: .4, bookmarked: true, lastRead: new Date().toISOString() } } }));
  });
  await page.reload();
  await expect(page.locator(".featured-story .story-cover-image")).toHaveAttribute("src", source!);
  await expect(page.locator(".featured-story")).toContainText("Continue reading");
});
