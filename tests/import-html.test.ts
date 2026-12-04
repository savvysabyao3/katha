import assert from "node:assert/strict";
import test from "node:test";
import { convertHtml, normalizeArchivePath } from "../scripts/import-html";

test("imports Google Docs emphasis and sections while removing unsafe markup", () => {
  const result = convertHtml(`<html><head><style>.c1{font-style:italic}.c2{font-weight:700}</style></head><body><h2 id="original">Chapter one</h2><p onclick="evil()"><span class="c1">A quiet</span> <span class="c2">morning</span></p><script>evil()</script><a href="javascript:evil()">bad</a><iframe src="https://example.com"></iframe></body></html>`, new Map());
  assert.match(result.html, /<em>A quiet<\/em>/);
  assert.match(result.html, /<strong>morning<\/strong>/);
  assert.doesNotMatch(result.html, /onclick|javascript|script|iframe|class=/);
  assert.deepEqual(result.headings, [{ id: "section-1", text: "Chapter one", level: 2 }]);
  assert.equal(result.words, 6);
});

test("rewrites images with reserved dimensions and rejects missing images", () => {
  const result = convertHtml('<p><img src="images/my%20image.png" onerror="evil()"></p>', new Map([["images/my image.png", { src: "__KATHA_BASE_PATH__/illustrations/test/image.webp", width: 800, height: 600 }]]));
  assert.match(result.html, /src="__KATHA_BASE_PATH__\/illustrations\/test\/image.webp"/);
  assert.match(result.html, /width="800" height="600"/);
  assert.match(result.html, /alt="Story illustration"/);
  assert.doesNotMatch(result.html, /onerror/);
  assert.equal(result.images, 1);
  assert.throws(() => convertHtml('<img src="missing.png">', new Map()), /Missing/);
});

test("rejects archive traversal and remote image paths", () => {
  for (const path of ["../secret", "%2e%2e/secret", "/etc/passwd", "images/../../secret", "https://example.com/a.png", "C:\\secret.png"]) {
    assert.throws(() => normalizeArchivePath(path), /Unsafe archive path/);
  }
  assert.equal(normalizeArchivePath("./images/a%20b.png"), "images/a b.png");
});

test("unwraps Google redirect links but sanitizes their actual destination", () => {
  const result = convertHtml('<a href="https://www.google.com/url?q=https%3A%2F%2Fexample.com">safe</a><a href="https://www.google.com/url?q=javascript%3Aalert(1)">unsafe</a>', new Map());
  assert.match(result.html, /href="https:\/\/example.com"/);
  assert.doesNotMatch(result.html, /javascript/);
});

test("keeps document section links connected to their imported headings", () => {
  const result = convertHtml('<p><a href="#h.chapter">Go to chapter</a></p><h1 id="h.chapter">Chapter</h1>', new Map());
  assert.match(result.html, /href="#section-1"/);
  assert.match(result.html, /<h1 id="section-1">Chapter<\/h1>/);
});

const coverImage = { src: "__KATHA_BASE_PATH__/illustrations/story/cover.webp", width: 900, height: 1200 };
const chapterImage = { src: "__KATHA_BASE_PATH__/illustrations/story/chapter.webp", width: 1200, height: 800 };
const images = new Map([["images/chapter.png", chapterImage], ["images/cover.png", coverImage]]);

test("uses the first opening cover image in document order without removing it from the story", () => {
  const result = convertHtml('<p></p><p><img src="images/cover.png"></p><p><img src="images/chapter.png"></p><h1>Chapter one</h1><p>The story begins.</p>', images);
  assert.deepEqual(result.cover, coverImage);
  assert.equal(result.images, 2);
  assert.match(result.html, /cover.webp/);
});

test("allows a cover label and the story title before its cover image", () => {
  const result = convertHtml('<h1>Cover</h1><h2>A Quiet Morning</h2><p class="subtitle">A story</p><p><img src="images/cover.png"></p>', images, "A Quiet Morning");
  assert.deepEqual(result.cover, coverImage);
});

test("does not mistake an illustration in a chapter or after prose for a cover", () => {
  for (const html of ['<h1>Chapter one</h1><p><img src="images/chapter.png"></p>', '<p>The story begins.</p><p><img src="images/chapter.png"></p>', '<p class="title">A Quiet Morning</p><h1>Chapter one</h1><p><img src="images/chapter.png"></p>']) {
    assert.equal(convertHtml(html, images, "A Quiet Morning").cover, null);
  }
  assert.equal(convertHtml("<p>No cover illustration.</p>", images).cover, null);
});

test("does not choose an image after an explicit first-page break", () => {
  for (const html of ['<style>.page{page-break-after:always}</style><p class="title page">A Quiet Morning</p><p><img src="images/chapter.png"></p>', '<p class="title">A Quiet Morning</p><p style="break-before:page"><img src="images/chapter.png"></p>']) {
    assert.equal(convertHtml(html, images, "A Quiet Morning").cover, null);
  }
});
