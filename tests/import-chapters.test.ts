import assert from "node:assert/strict";
import test from "node:test";
import { load } from "cheerio";
import { splitChapters } from "../scripts/import-chapters";

const definitions = [
  { id: "opening", title: "Opening", heading: "Chapter one" },
  { id: "middle", title: "Middle", heading: "Chapter two" },
  { id: "ending", title: "Ending", heading: "Chapter three" },
];

test("splits only configured chapter boundaries, retaining front matter and flattening section navigation", () => {
  const result = splitChapters('<p><img src="/cover.webp"></p><h1 id="one">Chapter one</h1><h2 id="scene">Scene</h2><p>First chapter.</p><h4 id="view">Another view</h4><p>More words.</p><h1 id="two">Chapter two</h1><p>Second chapter.</p><h1 id="three">Chapter three</h1><p>Final chapter.</p>', definitions);
  assert.equal(result.chapters.length, 3);
  const first = result.chapters[0];
  assert.match(first.html, /cover.webp/);
  assert.doesNotMatch(first.html, /Second chapter/);
  assert.deepEqual(first.metadata.sections, [{ id: "scene", text: "Scene" }, { id: "view", text: "Another view" }]);
  assert.match(first.html, /<h3 id="view">Another view<\/h3>/);
  assert.equal(first.metadata.anchorId, "one");
  assert.equal(first.metadata.images, 1);
});

test("omits heading-only empty chapters but retains image-only chapters and adjacent content", () => {
  const result = splitChapters('<p>Front matter.</p><h1 id="one">Chapter one</h1><p> </p><h2 id="empty">Empty section</h2><h1 id="two">Chapter two</h1><h2 id="image"><img src="/image.webp"></h2><h1 id="three">Chapter three</h1><p>A final paragraph.</p>', definitions);
  assert.deepEqual(result.omitted, ["Opening"]);
  assert.deepEqual(result.chapters.map(chapter => chapter.metadata.id), ["middle", "ending"]);
  assert.match(result.chapters[0].html, /Front matter/);
  assert.equal(result.chapters[0].metadata.images, 1);
  assert.match(result.chapters[1].html, /A final paragraph/);
});

test("rewrites cross-chapter links and removes links into omitted empty chapters", () => {
  const result = splitChapters('<h1 id="one">Chapter one</h1><p><a href="#three">Finale</a><a href="#two">Empty</a><a href="#scene">Local</a></p><h2 id="scene">Scene</h2><p>Content.</p><h1 id="two">Chapter two</h1><h1 id="three">Chapter three</h1><p>Final chapter.</p>', definitions);
  assert.match(result.chapters[0].html, /href="__KATHA_CHAPTER_ending__#three"/);
  assert.doesNotMatch(result.chapters[0].html, /href="#two"/);
  assert.match(result.chapters[0].html, /href="#scene"/);
});

test("does not split unconfigured stories or lose unwrapped opening text", () => {
  const html = 'Opening text.<h1 id="one">A heading</h1><p>A paragraph.</p><h1 id="two">Another heading</h1><p>More prose.</p>';
  const result = splitChapters(html);
  assert.equal(result.chapters.length, 1);
  assert.equal(load(result.chapters[0].html)("body").text(), load(html)("body").text());
});

test("fails explicitly for missing, ambiguous, or out-of-order chapter definitions", () => {
  assert.throws(() => splitChapters("<h1>Chapter one</h1><p>Text.</p>", definitions), /Expected one chapter heading/);
  assert.throws(() => splitChapters("<h1>Chapter one</h1><p>Text.</p><h1>Chapter one</h1>", definitions.slice(0, 1)), /found 2/);
  assert.throws(() => splitChapters("<h1>Chapter two</h1><p>Text.</p><h1>Chapter one</h1><p>More.</p>", definitions.slice(0, 2)), /document order/);
  assert.throws(() => splitChapters("<h1>Chapter one</h1>", definitions.slice(0, 1)), /no non-empty chapters/);
});

test("recognizes chapter titles exported as paragraphs without splitting misleveled section headings", () => {
  const result = splitChapters('<h1 id="one">The King’s Peace</h1><h1 id="view">A viewpoint</h1><p>First chapter.</p><p><strong>Revelation</strong></p><h2 id="scene">A scene</h2><p>Second chapter.</p>', [
    { id: "peace", title: "The King's Peace", heading: "The King's Peace" },
    { id: "revelation", title: "Revelation", heading: "Revelation" },
  ]);
  assert.equal(result.chapters.length, 2);
  assert.equal(result.chapters[0].metadata.sections[0].text, "A viewpoint");
  assert.equal(result.chapters[1].metadata.anchorId, "chapter-revelation");
  assert.match(result.html, /<p id="chapter-revelation">/);
  assert.doesNotMatch(result.chapters[0].html, /Second chapter/);
});

test("uses a confirmed prose ending when an opening chapter title was not exported", () => {
  const result = splitChapters('<p>The opening scene.</p><p>The door was closed.</p><p></p><p>A new day began.</p><h1 id="last">Finale</h1><p>The ending.</p>', [
    { id: "opening", title: "Opening", fromStart: true },
    { id: "new-day", title: "A new day", after: "The door was closed." },
    { id: "finale", title: "Finale", heading: "Finale" },
  ]);
  assert.match(result.chapters[0].html, /The opening scene/);
  assert.match(result.chapters[0].html, /The door was closed/);
  assert.doesNotMatch(result.chapters[0].html, /A new day began/);
  assert.match(result.chapters[1].html, /A new day began/);
  assert.doesNotMatch(result.chapters[1].html, /The ending/);
  assert.equal(result.chapters[0].metadata.anchorId, "chapter-opening");
});

test("rejects ambiguous prose boundaries and conflicting boundary definitions", () => {
  assert.throws(() => splitChapters("<p>The end.</p><p>The end.</p>", [
    { id: "opening", title: "Opening", fromStart: true },
    { id: "next", title: "Next", after: "The end." },
  ]), /found 2/);
  assert.throws(() => splitChapters("<h1>Opening</h1><p>Text.</p>", [
    { id: "opening", title: "Opening", fromStart: true, heading: "Opening" },
  ]), /exactly one boundary/);
});
