import type { ReaderState, ReadingEntry } from "./types";

export const STORAGE_KEY = "katha-reader-v1";
export const DEFAULT_STATE: ReaderState = {
  preferences: { theme: "light", font: "literary", fontSize: 20, width: "comfortable" },
  stories: {},
};
export const EMPTY_ENTRY: ReadingEntry = { progress: 0, bookmarked: false, lastRead: null };

export function parseState(raw: string | null): ReaderState {
  if (!raw) return DEFAULT_STATE;
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object") throw new Error("Invalid saved reader data");
  const data = parsed as Record<string, unknown>;
  const p = data.preferences as Record<string, unknown> | undefined;
  const preferences = { ...DEFAULT_STATE.preferences };
  if (p && typeof p === "object") {
    if (p.theme === "light" || p.theme === "dark" || p.theme === "sepia") preferences.theme = p.theme;
    if (p.font === "literary" || p.font === "classic" || p.font === "sans") preferences.font = p.font;
    if (typeof p.fontSize === "number" && Number.isFinite(p.fontSize)) preferences.fontSize = Math.min(28, Math.max(16, p.fontSize));
    if (p.width === "comfortable" || p.width === "wide") preferences.width = p.width;
  }
  const stories: ReaderState["stories"] = {};
  if (data.stories && typeof data.stories === "object") {
    for (const [id, value] of Object.entries(data.stories)) {
      if (!/^[a-z0-9-]+$/.test(id) || !value || typeof value !== "object") continue;
      const item = value as Record<string, unknown>;
      stories[id] = {
        progress: typeof item.progress === "number" && Number.isFinite(item.progress) ? Math.min(1, Math.max(0, item.progress)) : 0,
        bookmarked: item.bookmarked === true,
        lastRead: typeof item.lastRead === "string" && Number.isFinite(Date.parse(item.lastRead)) ? item.lastRead : null,
        ...(typeof item.chapterId === "string" && /^[a-z0-9-]+$/.test(item.chapterId) && typeof item.chapterProgress === "number" && Number.isFinite(item.chapterProgress)
          ? { chapterId: item.chapterId, chapterProgress: Math.min(1, Math.max(0, item.chapterProgress)) }
          : {}),
      };
    }
  }
  return { preferences, stories };
}

export function readingProgress(scrollY: number, articleTop: number, articleHeight: number, viewportHeight: number): number {
  const distance = articleHeight - viewportHeight;
  if (distance <= 0) return scrollY >= articleTop ? 1 : 0;
  return Math.min(1, Math.max(0, (scrollY - articleTop) / distance));
}
