# Katha

A quiet, modern fanfiction library built with Next.js, TypeScript, and Tailwind CSS. The initial version is entirely static and works on GitHub Pages.

## Local development

Use Node.js 24 or newer.

```sh
npm ci
npm run dev
```

Open the address printed by Next.js. Published story content is already included; the original ZIPs are not needed to build or deploy.

## Publishing on GitHub Pages

1. Create an empty GitHub repository, preferably named `katha`.
2. Push this project to its `main` branch, including `content/generated/`, `public/illustrations/`, and `public/search-index.json`.
3. In repository **Settings > Pages > Build and deployment**, select **GitHub Actions**.
4. Run the **Deploy reader to GitHub Pages** workflow, or push a change to `main`.

The workflow detects the repository base path, including custom domains and `username.github.io` repositories. No hosting secrets or database are needed. The site normally appears at `https://USERNAME.github.io/katha/`.

To reproduce a project-site export locally:

```sh
NEXT_PUBLIC_BASE_PATH=/katha npm run build
```

The static website is generated in `out/`. Serve it with a static file server, not `next start`. When testing a base-path export, mount `out/` at `/katha/`.

**Everything deployed is public.** Do not add private drafts, confidential information, or material you do not have the right to publish. A private source repository does not automatically make a Pages site private.

## Adding or updating a story

1. Place the Google Docs HTML ZIP in `works/FANDOM/`.
2. Add its entry to `content/catalog.json` if it is new. Give it a permanent, unique lowercase kebab-case `id`. To update an existing story, keep its ID and replace its ZIP or change its `file` path.
3. Run `npm run import:stories`.
4. Review `content/generated/import-report.json`, the imported content, and the local reader.
5. Commit and push the generated content and images with the catalog changes.

The importer preserves basic formatting, creates section navigation, strips unsafe markup, rewrites image paths, and converts images to appropriately sized WebP files. An image in the opening cover/title section becomes the library cover, with the original illustration retained in the reader. Google Docs HTML exports flatten the document tabs, so cover detection stops at story prose, a chapter heading, or an explicit page break rather than selecting an illustration from later in the story. Stories without a cover keep the generated fandom artwork.

Importing the same source does not change its revision or update date. Browser bookmarks belong to the stable story ID; reading progress is a percentage and may shift when the text changes.

### Chapter pages

Chapter maps use the author's confirmed tab names and source boundaries rather than splitting on every HTML heading. The current library includes 14 chapters for From the Ashes, A Rose, eight for The Parent Trap, 12 for Winter High Sins, four for Please Please Please, one for The Philosopher's Stone Redux, and nine for The Last Choice of Arwen Undómiel. HR Nightmare contains three populated chapters in its current export: Prologue, Prism, and Malevola I; the remaining named tabs have no identifiable content in that export. The Vikings story remains a single page.

To configure chapters, add a `chapters` array to the story's entry in `content/catalog.json`:

```json
"chapters": [
  { "id": "prologue", "title": "Prologue", "heading": "Prologue" },
  { "id": "prism", "title": "Prism", "heading": "Chapter 2" }
]
```

`heading` matches a unique top-level heading or title paragraph's text, in document order; `title` is the reader-facing tab name. Whitespace and curly apostrophes are normalized when matching. This supports title paragraphs such as Revelation and Halloween without promoting ordinary viewpoint headings into chapters.

Each definition must use exactly one boundary: `heading`, `fromStart: true` for an opening chapter without an exported title, or `after: "A distinctive ending sentence."` to start immediately after a uniquely matching paragraph. Prose boundaries must be confirmed by the author, not inferred. Keep chapter IDs permanent when changing titles or reimporting. A missing, ambiguous, or out-of-order boundary fails the import explicitly rather than guessing. Without a chapter list, the whole story remains one page. Chapters containing only headings, whitespace, and separators are omitted; image-only chapters are retained. The importer records omitted chapter titles in the import report.

Generated chapter files live in `content/generated/chapters/` and must be committed with the rest of the generated content. The first chapter keeps the original story URL; later chapters use `/stories/STORY/chapters/CHAPTER/`. Each chapter has previous/next navigation and a themed chapter menu with one flat level of section links. Cover/front matter is retained at the start of the first non-empty chapter. Links between exported sections are rewritten to their chapter pages.

New reading progress records retain the chapter ID and position as well as overall story progress. Existing browser bookmarks are preserved; legacy whole-story progress is mapped approximately to a chapter by word count.

An unreadable ZIP is reported explicitly, makes the import command exit unsuccessfully, and retains an existing published version if one exists. A story with no successful import is shown as unavailable. Import failures are listed in the import report. The build does not rerun imports, so these failures do not prevent deployment of readable stories.

Original ZIPs are ignored by Git because some exceed GitHub's regular file-size limit. Back them up separately. Generated images are content-addressed; older image files may remain after an update to avoid breaking an existing published version during a failed import. Review and remove unreferenced images when necessary.

## Reader features

- Fandom filtering, sorting, title and full-story-text search.
- Light, sepia, and dark themes; three typefaces; text size and reading width controls.
- Story bookmarks, reading progress, and a resume prompt stored in the current browser.
- Separate pages for confirmed chapters, previous/next navigation, and section links where the source document contains headings.
- Responsive layouts, keyboard navigation, reduced-motion support, and locally rendered typography.

There are no accounts, private drafts, online editor, cloud sync, or reader tracking. Clearing browser storage removes local bookmarks and progress. Source-provided image descriptions are preserved; images without descriptions use a generic fallback that should be replaced with meaningful alt text in the source.

## Checks

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

Browser tests start their own local static server on port 4173 and exercise an actual `/katha/` export:

```sh
npx playwright install chromium
NEXT_PUBLIC_BASE_PATH=/katha npm run build
npm run test:e2e
```

If a preview is already running on port 4173, use `KATHA_PREVIEW_PORT=4174 npm run test:e2e` to run the browser checks separately without stopping it.

## Future platform

The static reader deliberately has no pretend authentication or publishing interface. Next.js can move to server-capable hosting when accounts and writing are introduced. PostgreSQL/Prisma, Auth.js, a Tiptap editor, and object storage can then back the existing story identities and reading interface.
