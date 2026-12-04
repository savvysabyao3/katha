import assert from "node:assert/strict";
import test from "node:test";
import { chapterHref, overallProgress, savedChapterPosition, storyReadingHref } from "../src/lib/chapters";
import { parseState } from "../src/lib/reader-state";
import type { StoryChapter } from "../src/lib/types";

const chapters: StoryChapter[] = [100, 300, 100].map((words, index) => ({ id: `chapter-${index + 1}`, title: `Chapter ${index + 1}`, words, readingMinutes: 1, images: 0, sections: [], anchorId: null }));
const story = { id: "example", chapters };

test("maps legacy whole-story progress into the correct chapter", () => {
  const saved = { progress: .5, bookmarked: true, lastRead: "2026-01-01T00:00:00Z" };
  assert.deepEqual(savedChapterPosition(story, saved), { chapter: chapters[1], progress: .5 });
  assert.equal(overallProgress(chapters, "chapter-2", .5), .5);
  assert.equal(storyReadingHref(story, saved, true), "/stories/example/chapters/chapter-2/?resume=1");
  assert.equal(chapterHref(story, chapters[0]), "/stories/example/");
});

test("preserves saved chapter positions when chapter lengths change", () => {
  const saved = { progress: .5, chapterId: "chapter-3", chapterProgress: .4, bookmarked: true, lastRead: "2026-01-01T00:00:00Z" };
  assert.deepEqual(savedChapterPosition(story, saved), { chapter: chapters[2], progress: .4 });
  assert.equal(savedChapterPosition(story, { ...saved, chapterId: "removed-chapter" })?.chapter.id, "chapter-2");
});

test("restores chapter-aware data without discarding existing bookmarks", () => {
  const restored = parseState(JSON.stringify({ stories: { example: { progress: .5, chapterId: "chapter-2", chapterProgress: 8, bookmarked: true } } }));
  assert.equal(restored.stories.example.bookmarked, true);
  assert.equal(restored.stories.example.chapterId, "chapter-2");
  assert.equal(restored.stories.example.chapterProgress, 1);
});

test("continues at the next chapter after reaching the end of a chapter", () => {
  const saved = { progress: .2, chapterId: "chapter-1", chapterProgress: 1, bookmarked: false, lastRead: "2026-01-01T00:00:00Z" };
  assert.deepEqual(savedChapterPosition(story, saved), { chapter: chapters[1], progress: 0 });
  assert.equal(storyReadingHref(story, saved, true), "/stories/example/chapters/chapter-2/");
});
