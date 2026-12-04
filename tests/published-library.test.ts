import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { load } from "cheerio";
import type { Library } from "../src/lib/types";

test("every published story and illustration resolves with usable metadata", async () => {
  const library: Library = JSON.parse(await readFile("content/generated/library.json", "utf8"));
  const index: { id: string; text: string }[] = JSON.parse(await readFile("public/search-index.json", "utf8"));
  assert.equal(new Set(library.stories.map(s => s.id)).size, library.stories.length);
  for (const story of library.stories.filter(s => s.available)) {
    assert.ok(library.fandoms.some(f => f.id === story.fandom));
    assert.ok(story.words > 0);
    assert.ok(index.some(item => item.id === story.id && item.text.length > 0));
    const html = await readFile(`content/generated/stories/${story.id}.html`, "utf8");
    const $ = load(html);
    assert.equal($("img").length, story.images);
    assert.equal($("script,iframe,[style],[onclick],[onerror]").length, 0);
    for (const image of $("img").toArray()) {
      const src = $(image).attr("src")!;
      assert.ok(src.startsWith(`__KATHA_BASE_PATH__/illustrations/${story.id}/`));
      const file = path.join("public", src.replace("__KATHA_BASE_PATH__/", ""));
      assert.ok((await stat(file)).size > 0);
      assert.ok(Number($(image).attr("width")) > 0);
      assert.ok(Number($(image).attr("height")) > 0);
    }
    for (const heading of story.headings) assert.equal($(`[id="${heading.id}"]`).length, 1);
    if (story.cover) {
      assert.equal($("img").first().attr("src"), `__KATHA_BASE_PATH__${story.cover.src}`);
      assert.ok(story.cover.width > 0 && story.cover.height > 0);
    }
  }
});
