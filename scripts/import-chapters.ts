import { load } from "cheerio";
import type { ChapterDefinition, StoryChapter } from "../src/lib/types";

interface ImportedChapter {
  metadata: StoryChapter;
  html: string;
}

export function splitChapters(html: string, definitions?: ChapterDefinition[]): { chapters: ImportedChapter[]; omitted: string[]; html: string } {
  const $ = load(html);
  const normalize = (text: string) => text.normalize("NFKC").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
  const blocks = $("body").contents().toArray();
  const candidates: { definition: ChapterDefinition; start: number; removeHeading: boolean; anchorId: string | null }[] = [];
  if (definitions) {
    const ids = new Set<string>();
    for (const definition of definitions) {
      if (!/^[a-z0-9-]+$/.test(definition.id) || ids.has(definition.id)) throw new Error(`Invalid or duplicate chapter ID: ${definition.id}`);
      ids.add(definition.id);
      if ([definition.heading !== undefined, definition.after !== undefined, definition.fromStart === true].filter(Boolean).length !== 1) {
        throw new Error(`Chapter "${definition.title}" needs exactly one boundary: heading, after, or fromStart`);
      }
      let matches: number[];
      if (definition.fromStart) matches = [0];
      else if (definition.after !== undefined) {
        const ending = normalize(definition.after);
        if (!ending) throw new Error("A prose boundary must not be empty");
        matches = blocks.flatMap((block, index) => block.type === "tag" && normalize($(block).text()).endsWith(ending) ? [index + 1] : []);
      } else {
        const heading = normalize(definition.heading || "");
        if (!heading) throw new Error("A chapter heading must not be empty");
        matches = blocks.flatMap((block, index) => block.type === "tag" && /^(h[1-6]|p)$/.test(block.tagName) && normalize($(block).text()) === heading ? [index] : []);
      }
      if (matches.length !== 1) throw new Error(`Expected one chapter ${definition.after !== undefined ? "prose boundary" : "heading"} "${definition.after ?? definition.heading ?? definition.title}", found ${matches.length}`);
      if (candidates.length && matches[0] <= candidates[candidates.length - 1].start) throw new Error("Chapter definitions are not in document order");
      const boundary = definition.heading !== undefined ? $(blocks[matches[0]]) : null;
      const anchorId = boundary?.attr("id") || `chapter-${definition.id}`;
      boundary?.attr("id", anchorId);
      candidates.push({ definition, start: matches[0], removeHeading: definition.heading !== undefined, anchorId });
    }
    if (!candidates.length) throw new Error("A chapter list must not be empty");
  } else {
    candidates.push({ definition: { id: "full-story", title: "Full story" }, start: 0, removeHeading: false, anchorId: null });
  }

  const chapters: ImportedChapter[] = [];
  const omitted: string[] = [];
  let opening = definitions ? blocks.slice(0, candidates[0].start).map(block => $.html(block)).join("") : "";
  for (const [index, candidate] of candidates.entries()) {
    const end = candidates[index + 1]?.start ?? blocks.length;
    const content = load(blocks.slice(candidate.start, end).map(block => $.html(block)).join(""));
    const rootHeading = candidate.removeHeading ? content("body").children().first() : null;
    const anchorId = candidate.anchorId;
    rootHeading?.remove();
    const hasImages = content("img").length > 0;
    const body = content("body").clone();
    body.find("h1,h2,h3,h4,h5,h6,hr,br").remove();
    const hasContent = body.text().replace(/[\s\u200b\u00a0]/g, "").length > 0 || hasImages;
    if (!hasContent) {
      omitted.push(candidate.definition.title);
      continue;
    }
    if (opening) {
      content("body").prepend(opening);
      opening = "";
    }
    const textBody = content("body").clone();
    textBody.find("br,hr").replaceWith(" ");
    textBody.find("p,div,h1,h2,h3,h4,h5,h6,li,td,th").append(" ");
    const words = normalize(textBody.text()).split(/\s+/).filter(Boolean).length;
    const sections = content("h1,h2,h3,h4,h5,h6").toArray().flatMap(heading => {
      const text = normalize(content(heading).text());
      const id = content(heading).attr("id");
      return text && id ? [{ id, text }] : [];
    });
    if (definitions) {
      content("h1,h2,h3,h4,h5,h6").each((_, heading) => {
        const element = content(heading);
        const normalized = content("<h3></h3>").html(element.html() || "");
        const id = element.attr("id");
        if (id) normalized.attr("id", id);
        element.replaceWith(normalized);
      });
    }
    chapters.push({
      metadata: { id: candidate.definition.id, title: candidate.definition.title, anchorId, words, readingMinutes: Math.max(1, Math.ceil(words / 230)), images: content("img").length, sections },
      html: content("body").html() || "",
    });
  }
  if (!chapters.length) throw new Error("Story has no non-empty chapters");

  const owners = new Map<string, { chapter: ImportedChapter; anchor: string }>();
  for (const chapter of chapters) {
    if (chapter.metadata.anchorId) owners.set(chapter.metadata.anchorId, { chapter, anchor: chapter.metadata.anchorId });
    const content = load(chapter.html);
    content("[id]").each((_, element) => {
      const id = content(element).attr("id")!;
      owners.set(id, { chapter, anchor: id });
    });
  }
  for (const chapter of chapters) {
    const content = load(chapter.html);
    content('a[href^="#"]').each((_, element) => {
      const anchor = (content(element).attr("href") || "").slice(1);
      const target = owners.get(anchor);
      if (!target) content(element).removeAttr("href");
      else if (target.chapter !== chapter) {
        content(element).attr("href", `__KATHA_CHAPTER_${target.chapter.metadata.id}__#${target.anchor}`);
      }
    });
    chapter.html = content("body").html() || "";
  }
  return { chapters, omitted, html: $("body").html() || "" };
}
