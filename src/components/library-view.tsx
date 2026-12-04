"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDownWideNarrow, ArrowRight, BookOpen, Bookmark, Check, ChevronDown, Clock3, ImageIcon, LibraryBig, Search, Sparkles, X } from "lucide-react";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import type { Fandom, Library, Story } from "@/lib/types";
import { assetPath } from "@/lib/paths";
import { storyReadingHref } from "@/lib/chapters";
import { StoryArtwork } from "./story-artwork";
import { SiteHeader } from "./site-header";
import { useReader } from "./reader-provider";

function duration(minutes: number) {
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes} min`;
}

interface Filters { fandom: string; shelf: string }

function LibraryLocation({ onChange }: { onChange: (filters: Filters) => void }) {
  const searchParams = useSearchParams();
  const fandom = searchParams.get("fandom") || "all";
  const shelf = searchParams.get("shelf") === "bookmarks" ? "bookmarks" : "all";
  useEffect(() => onChange({ fandom, shelf }), [fandom, shelf, onChange]);
  return null;
}

function StoryCard({ story, fandom }: { story: Story; fandom: Fandom }) {
  const { state, updateStory, ready } = useReader();
  const entry = state.stories[story.id];
  return (
    <article className={`story-card ${!story.available ? "story-unavailable" : ""}`}>
      <div className="card-cover">
        <StoryArtwork cover={story.cover} fandom={fandom} />
        <span className="cover-fandom">{fandom.shortName}</span>
        {story.available && <button className={`card-bookmark ${entry?.bookmarked ? "is-saved" : ""}`} disabled={!ready} aria-label={`${entry?.bookmarked ? "Remove bookmark for" : "Bookmark"} ${story.title}`} aria-pressed={entry?.bookmarked || false} onClick={() => updateStory(story.id, { bookmarked: !entry?.bookmarked })}><Bookmark size={18} fill={entry?.bookmarked ? "currentColor" : "none"} /></button>}
        {entry?.progress > 0 && <div className="card-progress"><span style={{ width: `${entry.progress * 100}%` }} /></div>}
      </div>
      <div className="card-body">
        <div className="eyebrow card-category">{fandom.name}</div>
        <h3>{story.available ? <Link href={storyReadingHref(story, entry)}>{story.title}</Link> : story.title}</h3>
        <p className="card-subtitle">{!story.available ? "Awaiting a replacement export" : story.chapters.length > 1 ? `${story.chapters.length} chapters to get lost in` : "A story from the collection"}</p>
        <div className="card-bottom">
          {story.available ? <><span><BookOpen size={13} />{new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(story.words)} words</span><span><Clock3 size={13} />{duration(story.readingMinutes)}</span>{story.images > 0 && <span aria-label={`${story.images} illustrations`}><ImageIcon size={13} />{story.images}</span>}</> : <span className="unavailable-label">Not yet available</span>}
        </div>
      </div>
    </article>
  );
}

export function LibraryView({ library }: { library: Library }) {
  const { state, ready } = useReader();
  const router = useRouter();
  const [filters, setFilters] = useState<Filters>({ fandom: "all", shelf: "all" });
  const { fandom, shelf } = filters;
  const syncFilters = useCallback((next: Filters) => {
    const valid = { ...next, fandom: library.fandoms.some(f => f.id === next.fandom) ? next.fandom : "all" };
    setFilters(current => current.fandom === valid.fandom && current.shelf === valid.shelf ? current : valid);
  }, [library.fandoms]);
  const navigateFilters = (patch: Partial<Filters>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    const params = new URLSearchParams();
    if (next.fandom !== "all") params.set("fandom", next.fandom);
    if (next.shelf === "bookmarks") params.set("shelf", "bookmarks");
    router.replace(params.size ? `/?${params}` : "/", { scroll: false });
  };
  const setFandom = (value: string) => navigateFilters({ fandom: value });
  const setShelf = (value: string) => navigateFilters({ shelf: value });
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("collection");
  const [searchIndex, setSearchIndex] = useState<{ id: string; text: string }[] | null>(null);
  const [searchError, setSearchError] = useState(false);
  const [searchAttempt, setSearchAttempt] = useState(0);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!query.trim() || searchIndex) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError(false);
      try {
        const response = await fetch(assetPath("/search-index.json"), { signal: controller.signal });
        if (!response.ok) throw new Error(`Search index returned ${response.status}`);
        setSearchIndex(await response.json());
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Could not load story search", error);
          setSearchError(true);
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); setSearching(false); };
  }, [query, searchIndex, searchAttempt]);

  const visible = useMemo(() => {
    const term = query.trim().normalize("NFKC").toLowerCase();
    return library.stories.filter(story => {
      const category = library.fandoms.find(f => f.id === story.fandom)!;
      return (fandom === "all" || story.fandom === fandom)
        && (shelf !== "bookmarks" || state.stories[story.id]?.bookmarked)
        && (!term || `${story.title} ${category.name} ${category.shortName}`.toLowerCase().includes(term) || searchIndex?.find(s => s.id === story.id)?.text.includes(term));
    }).sort((a, b) => sort === "title" ? a.title.localeCompare(b.title) : sort === "shortest" ? (a.available ? a.words : Infinity) - (b.available ? b.words : Infinity) : sort === "longest" ? b.words - a.words : Number(b.available) - Number(a.available));
  }, [library, fandom, query, shelf, state.stories, sort, searchIndex]);
  const available = library.stories.filter(story => story.available);
  const recent = ready ? available.filter(s => state.stories[s.id]?.lastRead && state.stories[s.id].progress < 0.99).sort((a, b) => (state.stories[b.id].lastRead || "").localeCompare(state.stories[a.id].lastRead || ""))[0] : undefined;
  const featured = recent || available.find(s => s.fandom === "lotr") || available[0];
  const featuredFandom = library.fandoms.find(f => f.id === featured?.fandom);
  const bookmarkCount = Object.values(state.stories).filter(s => s.bookmarked).length;

  return (
    <>
      <Suspense fallback={null}><LibraryLocation onChange={syncFilters} /></Suspense>
      <SiteHeader />
      <main className="library-main">
        <section className="library-hero">
          <div className="hero-copy">
            <div className="eyebrow hero-eyebrow"><span className="tiny-line" /> A LITTLE ESCAPE, A WORLD AWAY</div>
            <h1>Familiar worlds.<br /><em>Unwritten possibilities.</em></h1>
            <p>A home for stories that stay with you.<br className="desktop-break" /> Find your next escape, and make yourself comfortable.</p>
            <a className="button primary-button" href="#collection">Explore the library <ArrowRight size={17} /></a>
            <div className="hero-stats"><span><strong>{available.length}</strong> stories to get lost in</span><i /><span><strong>{library.fandoms.length}</strong> worlds to explore</span></div>
          </div>
          {featured && featuredFandom && <Link className="featured-story" href={storyReadingHref(featured, recent ? state.stories[featured.id] : undefined, true)}>
            <StoryArtwork cover={featured.cover} fandom={featuredFandom} featured />
            <div className="featured-top"><span><Sparkles size={13} />{recent ? "PICK UP WHERE YOU LEFT OFF" : "FROM THE COLLECTION"}</span><ArrowRight size={18} /></div>
            <div className="featured-content"><span className="eyebrow">{featuredFandom.name}</span><h2>{featured.title}</h2><span className="featured-read">{recent ? `Continue reading · ${Math.round(state.stories[featured.id].progress * 100)}%` : `${duration(featured.readingMinutes)} read`}<ArrowRight size={16} /></span></div>
          </Link>}
        </section>

        <section id="collection" className="collection-section">
          <div className="collection-heading"><div><div className="eyebrow section-eyebrow">YOUR NEXT CHAPTER STARTS HERE</div><h2>The library<span className="heading-dot">.</span></h2></div><span className="collection-note"><LibraryBig size={16} /> Many worlds. One little library.</span></div>
          <div className="shelf-tabs" role="group" aria-label="Library shelf">
            <button className={shelf === "all" ? "selected" : ""} onClick={() => setShelf("all")}><BookOpen size={16} />All stories<span>{library.stories.length}</span></button>
            <button className={shelf === "bookmarks" ? "selected" : ""} onClick={() => setShelf("bookmarks")}><Bookmark size={16} />My bookmarks{ready && <span>{bookmarkCount}</span>}</button>
          </div>
          <div className="library-tools">
            <div className="search-field"><Search size={18} /><input type="search" aria-label="Search stories" placeholder="Search stories, fandoms, or a phrase…" value={query} onChange={event => setQuery(event.target.value)} />{query && <button className="icon-button" aria-label="Clear search" onClick={() => setQuery("")}><X size={15} /></button>}<span className="search-hint">Find a story</span></div>
            <div className="sort-field"><ArrowDownWideNarrow size={16} /><select aria-label="Sort stories" value={sort} onChange={event => setSort(event.target.value)}><option value="collection">Collection order</option><option value="title">Title: A to Z</option><option value="shortest">Shortest first</option><option value="longest">Longest first</option></select><ChevronDown size={14} /></div>
          </div>
          <div className="fandom-filters" role="group" aria-label="Filter by fandom"><button aria-pressed={fandom === "all"} className={fandom === "all" ? "selected" : ""} onClick={() => setFandom("all")}>{fandom === "all" && <Check size={13} />}All fandoms</button>{library.fandoms.map(category => <button key={category.id} aria-pressed={fandom === category.id} className={fandom === category.id ? "selected" : ""} onClick={() => setFandom(category.id)}>{category.shortName}<span>{library.stories.filter(s => s.fandom === category.id).length}</span></button>)}</div>
          <div className="results-meta" aria-live="polite"><span>{searching ? "Searching story text…" : `${visible.length} ${visible.length === 1 ? "story" : "stories"}${fandom !== "all" ? ` in ${library.fandoms.find(f => f.id === fandom)?.shortName}` : " in the collection"}`}</span><span>Find a world. Stay a while.</span></div>
          {searchError && <p className="inline-notice" role="alert">Story-text search could not load; title and fandom search still work. <button onClick={() => setSearchAttempt(n => n + 1)}>Retry</button></p>}
          {visible.length ? <div className="story-grid">{visible.map(story => <StoryCard key={story.id} story={story} fandom={library.fandoms.find(f => f.id === story.fandom)!} />)}</div> : <div className="empty-state"><Bookmark size={30} strokeWidth={1.2} /><h3>{shelf === "bookmarks" && !query ? "Your little shelf is waiting." : "No stories found."}</h3><p>{shelf === "bookmarks" && !query ? "Save a story with its bookmark button. It will be here when you return to this browser." : "Try another phrase or explore a different fandom."}</p><button className="button secondary-button" onClick={() => { setQuery(""); navigateFilters({ fandom: "all", shelf: "all" }); }}>Browse all stories <ArrowRight size={16} /></button></div>}
          <div className="library-footnote"><span className="footnote-mark">✧</span><p>A growing collection, thoughtfully kept.<br /><span>Some stories may contain mature themes. Bookmarks stay in this browser.</span></p></div>
        </section>
      </main>
      <footer className="site-footer"><Link className="footer-brand" href="/">katha.</Link><span>For the love of a good story.</span><span>Made for getting lost. And finding your way back.</span></footer>
    </>
  );
}
