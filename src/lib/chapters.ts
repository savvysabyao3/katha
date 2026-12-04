import type { ReadingEntry, Story, StoryChapter } from "./types";

export function chapterHref(story: Pick<Story, "id" | "chapters">, chapter: Pick<StoryChapter, "id">): string {
  return chapter.id === story.chapters[0]?.id ? `/stories/${story.id}/` : `/stories/${story.id}/chapters/${chapter.id}/`;
}

export function overallProgress(chapters: StoryChapter[], chapterId: string, progress: number): number {
  const index = chapters.findIndex(chapter => chapter.id === chapterId);
  if (index < 0 || !chapters.length) return 0;
  const weight = (chapter: StoryChapter) => Math.max(1, chapter.words);
  const total = chapters.reduce((sum, chapter) => sum + weight(chapter), 0);
  const before = chapters.slice(0, index).reduce((sum, chapter) => sum + weight(chapter), 0);
  return (before + weight(chapters[index]) * Math.min(1, Math.max(0, progress))) / total;
}

export function savedChapterPosition(story: Pick<Story, "chapters">, saved?: ReadingEntry): { chapter: StoryChapter; progress: number } | null {
  const chapters = story.chapters;
  if (!chapters.length) return null;
  const chapter = chapters.find(item => item.id === saved?.chapterId);
  if (chapter && saved?.chapterProgress !== undefined) {
    const next = chapters[chapters.indexOf(chapter) + 1];
    return next && saved.chapterProgress === 1 ? { chapter: next, progress: 0 } : { chapter, progress: saved.chapterProgress };
  }
  const total = chapters.reduce((sum, item) => sum + Math.max(1, item.words), 0);
  let remaining = (saved?.progress || 0) * total;
  for (const [index, item] of chapters.entries()) {
    const words = Math.max(1, item.words);
    if (remaining < words || index === chapters.length - 1) return { chapter: item, progress: Math.min(1, remaining / words) };
    remaining -= words;
  }

  return null;
}

export function storyReadingHref(story: Pick<Story, "id" | "chapters">, saved?: ReadingEntry, resume = false): string {
  const position = savedChapterPosition(story, saved);
  if (!position || !saved?.lastRead) return `/stories/${story.id}/`;
  return `${chapterHref(story, position.chapter)}${resume && position.progress > 0 ? "?resume=1" : ""}`;
}
