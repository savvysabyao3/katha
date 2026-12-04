import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Library } from "./types";

export async function getLibrary(): Promise<Library> {
  return JSON.parse(await readFile(path.join(process.cwd(), "content/generated/library.json"), "utf8"));
}

export async function getStoryHtml(id: string): Promise<string> {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error("Invalid story ID");
  return readFile(path.join(process.cwd(), "content/generated/stories", `${id}.html`), "utf8");
}
