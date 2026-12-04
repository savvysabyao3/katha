import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Library, Story, StoryChapter } from "./types";
import { basePath } from "./paths";
import { chapterHref } from "./chapters";

export async function getLibrary(): Promise<Library> {
  return JSON.parse(await readFile(path.join(process.cwd(), "content/generated/library.json"), "utf8"));
}

export async function getChapterHtml(story: Story, chapter: StoryChapter): Promise<string> {
  if (![story.id, chapter.id].every(id => /^[a-z0-9-]+$/.test(id))) throw new Error("Invalid story or chapter ID");
  let html = await readFile(path.join(process.cwd(), "content/generated/chapters", story.id, `${chapter.id}.html`), "utf8");
  html = html.replaceAll("__KATHA_BASE_PATH__", basePath);
  for (const target of story.chapters) {
    html = html.replaceAll(`__KATHA_CHAPTER_${target.id}__`, `${basePath}${chapterHref(story, target)}`);
  }
  return html;
}
