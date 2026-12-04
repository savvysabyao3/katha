import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, rename, rm, readdir } from "node:fs/promises";
import path from "node:path";
import yauzl, { type Entry, type ZipFile } from "yauzl";
import sharp from "sharp";
import catalog from "../content/catalog.json";
import type { Library, Story } from "../src/lib/types";
import { convertHtml, normalizeArchivePath, type ImportedImage } from "./import-html";
import { splitChapters } from "./import-chapters";

const openZip = (filename: string): Promise<ZipFile> => new Promise((resolve, reject) => {
  yauzl.open(filename, { lazyEntries: true, autoClose: false }, (error, zip) => {
    if (error || !zip) reject(error || new Error("Unable to open ZIP"));
    else resolve(zip);
  });
});
const root = process.cwd();
const output = path.join(root, "content/generated");
const imageRoot = path.join(root, "public/illustrations");

async function entries(zip: ZipFile): Promise<Entry[]> {
  return new Promise((resolve, reject) => {
    const result: Entry[] = [];
    zip.on("entry", (entry: Entry) => {
      try {
        normalizeArchivePath(entry.fileName);
        result.push(entry);
        zip.readEntry();
      } catch (error) {
        reject(error);
      }
    });
    zip.on("end", () => resolve(result));
    zip.on("error", reject);
    zip.readEntry();
  });
}

async function readEntry(zip: ZipFile, entry: Entry): Promise<Buffer> {
  if (entry.uncompressedSize > 80 * 1024 * 1024) throw new Error(`Archive entry is too large: ${entry.fileName}`);
  return new Promise((resolve, reject) => {
    zip.openReadStream(entry, (error, stream) => {
      if (error || !stream) return reject(error || new Error("Unable to read ZIP entry"));
      const chunks: Buffer[] = [];
      stream.on("data", (chunk: Buffer) => chunks.push(chunk));
      stream.on("error", reject);
      stream.on("end", () => resolve(Buffer.concat(chunks)));
    });
  });
}

await mkdir(path.join(output, "stories"), { recursive: true });
await mkdir(imageRoot, { recursive: true });
let previous: Library = { fandoms: catalog.fandoms, stories: [] };
try {
  previous = JSON.parse(await readFile(path.join(output, "library.json"), "utf8"));
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}
const stories: Story[] = [];
const failures: { id: string; error: string }[] = [];
const omittedChapters: { id: string; titles: string[] }[] = [];
const search: { id: string; text: string }[] = [];
let previousSearch: { id: string; text: string }[] = [];
try {
  previousSearch = JSON.parse(await readFile(path.join(root, "public/search-index.json"), "utf8"));
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

for (const source of catalog.stories) {
  let zip: ZipFile | undefined;
  const staging = path.join(root, ".import-staging", source.id);
  try {
    if (!/^[a-z0-9-]+$/.test(source.id)) throw new Error("Invalid catalog story ID");
    zip = await openZip(path.join(root, "works", source.file));
    const files = await entries(zip);
    const documents = files.filter(f => /\.html?$/i.test(f.fileName));
    if (documents.length !== 1) throw new Error("Expected exactly one HTML document");
    const document = documents[0];
    const html = (await readEntry(zip, document)).toString("utf8");
    const documentDir = path.posix.dirname(normalizeArchivePath(document.fileName));
    const imageMap = new Map<string, ImportedImage>();
    const hash = createHash("sha256").update(html);
    await mkdir(staging, { recursive: true });
    for (const entry of files.filter(f => /\.(png|jpe?g|gif|webp)$/i.test(f.fileName))) {
      const bytes = await readEntry(zip, entry);
      hash.update(bytes);
      const name = `${createHash("sha256").update(bytes).digest("hex").slice(0, 24)}.webp`;
      const info = await sharp(bytes, { limitInputPixels: 100_000_000 }).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(staging, name));
      const relative = path.posix.relative(documentDir, normalizeArchivePath(entry.fileName));
      imageMap.set(relative, { src: `__KATHA_BASE_PATH__/illustrations/${source.id}/${name}`, width: info.width, height: info.height });
    }
    const converted = convertHtml(html, imageMap, source.title);
    const split = splitChapters(converted.html, "chapters" in source ? source.chapters : undefined);
    const revision = hash.digest("hex");
    const old = previous.stories.find(s => s.id === source.id);
    const story: Story = {
      id: source.id, title: source.title, fandom: source.fandom, available: true,
      words: converted.words, readingMinutes: Math.max(1, Math.ceil(converted.words / 230)),
      images: converted.images, revision,
      cover: converted.cover ? { ...converted.cover, src: converted.cover.src.replace("__KATHA_BASE_PATH__", "") } : null,
      updatedAt: old?.revision === revision ? old.updatedAt : new Date().toISOString(),
      headings: converted.headings,
      chapters: split.chapters.map(chapter => chapter.metadata),
    };
    const destination = path.join(imageRoot, source.id);
    await mkdir(destination, { recursive: true });
    const newImages = await readdir(staging);
    for (const name of newImages) await rename(path.join(staging, name), path.join(destination, name));
    const htmlDestination = path.join(output, "stories", `${source.id}.html`);
    await writeFile(`${htmlDestination}.tmp`, split.html);
    await rename(`${htmlDestination}.tmp`, htmlDestination);
    const chapterDirectory = path.join(output, "chapters", source.id);
    await mkdir(chapterDirectory, { recursive: true });
    for (const chapter of split.chapters) {
      const chapterFile = path.join(chapterDirectory, `${chapter.metadata.id}.html`);
      await writeFile(`${chapterFile}.tmp`, chapter.html);
      await rename(`${chapterFile}.tmp`, chapterFile);
    }
    await rm(staging, { recursive: true, force: true });
    stories.push(story);
    search.push({ id: source.id, text: converted.text.normalize("NFKC").toLowerCase() });
    if (split.omitted.length) omittedChapters.push({ id: source.id, titles: split.omitted });
    console.log(`Imported ${source.title}: ${story.chapters.length} chapter(s), ${story.words.toLocaleString()} words, ${story.images} images${story.cover ? ", cover found" : ""}`);
    if (split.omitted.length) console.log(`Omitted empty chapters: ${split.omitted.join(", ")}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    failures.push({ id: source.id, error: message });
    console.error(`FAILED ${source.title}: ${message}`);
    const old = previous.stories.find(s => s.id === source.id);
    stories.push(old ? { ...old, cover: old.cover || null } : { id: source.id, title: source.title, fandom: source.fandom, available: false, words: 0, readingMinutes: 0, images: 0, cover: null, updatedAt: null, revision: null, headings: [], chapters: [] });
    const oldSearch = previousSearch.find(s => s.id === source.id);
    if (oldSearch) search.push(oldSearch);
    await rm(staging, { recursive: true, force: true });
  } finally {
    zip?.close();
  }
}
await writeFile(path.join(output, "library.json"), `${JSON.stringify({ fandoms: catalog.fandoms, stories }, null, 2)}\n`);
await writeFile(path.join(output, "import-report.json"), `${JSON.stringify({ failures, omittedChapters }, null, 2)}\n`);
await writeFile(path.join(root, "public/search-index.json"), JSON.stringify(search));
if (failures.length) {
  console.error(`${failures.length} import(s) failed. Previous published versions, if any, were preserved. See content/generated/import-report.json.`);
  process.exitCode = 1;
}
