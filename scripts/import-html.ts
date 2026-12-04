import { load, type CheerioAPI } from "cheerio";
import sanitizeHtml from "sanitize-html";
import type { StoryCover } from "../src/lib/types";

export function normalizeArchivePath(value: string): string {
  const decoded = decodeURIComponent(value).replaceAll("\\", "/");
  if (decoded.startsWith("/") || decoded.split("/").some(part => part === "..") || /^[a-z]+:/i.test(decoded)) {
    throw new Error(`Unsafe archive path: ${value}`);
  }
  return decoded.replace(/^\.\//, "");
}

export type ImportedImage = StoryCover;

function findCover($: CheerioAPI, styles: Map<string, string>, imageMap: Map<string, ImportedImage>, title: string): StoryCover | null {
  const normalizeTitle = (text: string) => text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
  const storyTitle = normalizeTitle(title);
  for (const node of $("body").find("p,h1,h2,h3,h4,h5,h6,blockquote,li,table,img,hr,br").toArray()) {
    const element = $(node);
    const classes = (element.attr("class") || "").split(/\s+/);
    const css = `${classes.map(c => styles.get(c) || "").join(";")};${element.attr("style") || ""}`;
    if (/(?:page-)?break-before\s*:\s*(always|page|left|right)\b/i.test(css)) return null;
    const text = normalizeTitle(element.text());
    const isTitle = text === "cover" || (storyTitle && text === storyTitle) || classes.some(c => c === "title" || c === "subtitle");
    if (text && !isTitle) return null;
    const image = node.tagName === "img" ? element : element.find("img").first();
    if (image.length) return imageMap.get(normalizeArchivePath(image.attr("src") || "")) || null;
    if (/(?:page-)?break-after\s*:\s*(always|page|left|right)\b/i.test(css)) return null;
  }
  return null;
}

export function convertHtml(html: string, imageMap: Map<string, ImportedImage>, title = "") {
  const $ = load(html);
  const styles = new Map<string, string>();
  $("style").each((_, node) => {
    for (const match of $(node).text().matchAll(/\.([\w-]+)\s*\{([^}]+)\}/g)) styles.set(match[1], match[2]);
  });
  $("script,style,iframe,object,embed,form,input,button,svg,link,meta").remove();
  const cover = findCover($, styles, imageMap, title);
  $("[class], [style]").each((_, node) => {
    const element = $(node);
    const css = `${(element.attr("class") || "").split(/\s+/).map(c => styles.get(c) || "").join(";")};${element.attr("style") || ""}`;
    if (/font-style\s*:\s*italic/i.test(css)) element.wrapInner("<em></em>");
    if (/font-weight\s*:\s*(bold|[6-9]00)/i.test(css)) element.wrapInner("<strong></strong>");
    if (/text-decoration[^;]*:\s*underline/i.test(css)) element.wrapInner("<u></u>");
  });
  let images = 0;
  $("img").each((_, node) => {
    const element = $(node);
    const source = normalizeArchivePath(element.attr("src") || "");
    const output = imageMap.get(source);
    if (!output) throw new Error(`Missing or unsupported story image: ${source}`);
    element.attr("src", output.src).attr("loading", "lazy").attr("decoding", "async");
    element.attr("width", String(output.width)).attr("height", String(output.height));
    element.attr("alt", element.attr("alt") || "Story illustration");
    images++;
  });
  const headings: { id: string; text: string; level: number }[] = [];
  const anchors = new Map<string, string>();
  $("h1,h2,h3,h4,h5,h6").each((index, node) => {
    const element = $(node);
    const id = `section-${index + 1}`;
    const originalId = element.attr("id");
    if (originalId) anchors.set(originalId, id);
    element.attr("id", id);
    headings.push({ id, text: element.text().trim(), level: Number(node.tagName.slice(1)) });
  });
  $("a").each((_, node) => {
    const element = $(node);
    const href = element.attr("href") || "";
    if (href.startsWith("https://www.google.com/url?")) {
      const url = new URL(href);
      element.attr("href", url.searchParams.get("q") || href);
    }
    if (href.startsWith("#")) {
      const target = anchors.get(decodeURIComponent(href.slice(1)));
      if (target) element.attr("href", `#${target}`);
      else element.removeAttr("href");
    }
  });
  const searchBody = $("body").clone();
  searchBody.find("br,hr").replaceWith(" ");
  searchBody.find("p,div,h1,h2,h3,h4,h5,h6,li,td,th").append(" ");
  const text = searchBody.text().replace(/\s+/g, " ").trim();
  const clean = sanitizeHtml($("body").html() || "", {
    allowedTags: ["p", "div", "span", "br", "hr", "strong", "b", "em", "i", "u", "s", "blockquote", "h1", "h2", "h3", "h4", "h5", "h6", "a", "img", "ul", "ol", "li", "table", "thead", "tbody", "tr", "td", "th", "sup", "sub"],
    allowedAttributes: { a: ["href", "title"], img: ["src", "alt", "loading", "decoding", "width", "height"], "h1": ["id"], "h2": ["id"], "h3": ["id"], "h4": ["id"], "h5": ["id"], "h6": ["id"] },
    allowedSchemes: ["https", "http", "mailto"],
    allowProtocolRelative: false,
  });
  return { html: clean, text, words: text.split(/\s+/).filter(Boolean).length, images, headings, cover };
}
