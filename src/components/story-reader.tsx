"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUp, Bookmark, Check, ChevronLeft, ChevronRight, Clock3, Monitor, Moon, Settings2, Sun, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Fandom, Story, StoryChapter } from "@/lib/types";
import { readingProgress } from "@/lib/reader-state";
import { chapterHref, overallProgress, savedChapterPosition } from "@/lib/chapters";
import { useReader } from "./reader-provider";
import { SiteHeader } from "./site-header";
import { ChapterMenu } from "./chapter-menu";

export function StoryReader({ story, chapter, fandom, html, nextStory }: { story: Story; chapter: StoryChapter; fandom: Fandom; html: string; nextStory?: Story }) {
  const router = useRouter();
  const { state, ready, updatePreferences, updateStory } = useReader();
  const { preferences } = state;
  const saved = state.stories[story.id];
  const article = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [resumeDismissed, setResumeDismissed] = useState(false);
  const [resumePosition, setResumePosition] = useState<{ chapter: StoryChapter; progress: number } | null>(null);
  const initialized = useRef(false);
  const chapterIndex = story.chapters.findIndex(item => item.id === chapter.id);
  const previousChapter = story.chapters[chapterIndex - 1];
  const nextChapter = story.chapters[chapterIndex + 1];
  const multipleChapters = story.chapters.length > 1;
  const namedChapter = chapter.anchorId !== null || multipleChapters;
  const hasNavigation = namedChapter || chapter.sections.length > 0;

  useEffect(() => {
    if (!ready || initialized.current) return;
    initialized.current = true;
    const position = savedChapterPosition(story, saved);
    setResumePosition(saved?.lastRead ? position : null);
    if (position?.chapter.id === chapter.id && new URLSearchParams(window.location.search).get("resume") === "1") {
      const frame = requestAnimationFrame(() => {
        if (!article.current) return;
        const bounds = article.current.getBoundingClientRect();
        window.scrollTo({ top: bounds.top + window.scrollY + position.progress * Math.max(0, bounds.height - window.innerHeight), behavior: "instant" });
        setResumeDismissed(true);
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [ready, saved, story, chapter.id]);

  useEffect(() => {
    const followLegacyAnchor = () => {
      const anchor = window.location.hash.slice(1);
      if (!anchor) return;
      const owner = story.chapters.find(item => item.anchorId === anchor || item.sections.some(section => section.id === anchor));
      if (owner && owner.id !== chapter.id) router.replace(`${chapterHref(story, owner)}#${anchor}`);
    };
    followLegacyAnchor();
    window.addEventListener("hashchange", followLegacyAnchor);
    return () => window.removeEventListener("hashchange", followLegacyAnchor);
  }, [story, chapter.id, router]);

  useEffect(() => {
    if (settingsOpen) dialog.current?.showModal();
    else dialog.current?.close();
  }, [settingsOpen]);

  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setTimeout>;
    let hasScrolled = false;
    let latestProgress = 0;
    const calculate = () => {
      if (!article.current) return 0;
      const bounds = article.current.getBoundingClientRect();
      return readingProgress(window.scrollY, bounds.top + window.scrollY, bounds.height, window.innerHeight);
    };
    const save = () => {
      if (hasScrolled) updateStory(story.id, {
        progress: overallProgress(story.chapters, chapter.id, latestProgress),
        chapterId: chapter.id, chapterProgress: latestProgress, lastRead: new Date().toISOString(),
      });
    };
    const scroll = () => {
      if (!article.current) return;
      hasScrolled = true;
      latestProgress = calculate();
      setProgress(latestProgress);
      clearTimeout(timer);
      timer = setTimeout(save, 650);
    };
    const visibility = () => { if (document.visibilityState === "hidden") save(); };
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(timer);
      save();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [ready, story.id, story.chapters, chapter.id, updateStory]);

  const resume = () => {
    if (!article.current || !resumePosition) return;
    const bounds = article.current.getBoundingClientRect();
    window.scrollTo({ top: bounds.top + window.scrollY + resumePosition.progress * Math.max(0, bounds.height - window.innerHeight), behavior: "instant" });
    setResumeDismissed(true);
  };
  return (
    <>
      <SiteHeader reader />
      <div className="reading-toolbar">
        <div className="reading-toolbar-inner"><Link href="/" className="back-link"><ArrowLeft size={16} /><span>The library</span></Link><span className="toolbar-title">{story.title}</span><div className="reading-actions">
          <button className="icon-button" disabled={!ready} aria-label={saved?.bookmarked ? "Remove story bookmark" : "Bookmark story"} aria-pressed={saved?.bookmarked || false} onClick={() => updateStory(story.id, {
            bookmarked: !saved?.bookmarked,
            ...(savedChapterPosition(story, saved)?.chapter.id !== chapter.id
              ? { chapterId: chapter.id, chapterProgress: progress, progress: overallProgress(story.chapters, chapter.id, progress), lastRead: new Date().toISOString() }
              : {}),
          })}><Bookmark size={18} fill={saved?.bookmarked ? "currentColor" : "none"} /></button>
          <button className="reader-settings-button" aria-label="Reading settings" onClick={() => setSettingsOpen(true)}><Settings2 size={17} /><span>Reading settings</span></button>
        </div></div>
        <div className="reading-progress-track"><span style={{ width: `${progress * 100}%` }} /></div>
      </div>
      <main className="reader-main">
        <header className="story-heading"><Link className="eyebrow story-fandom" href={`/?fandom=${fandom.id}`}>{fandom.name}<ChevronRight size={12} /></Link><h1>{story.title}</h1><div className="story-meta"><span>{chapter.words.toLocaleString("en")} words{multipleChapters ? " in this chapter" : ""}</span><span className="meta-dot">·</span><span><Clock3 size={14} />{chapter.readingMinutes < 60 ? `${chapter.readingMinutes} min` : `${Math.floor(chapter.readingMinutes / 60)}h ${chapter.readingMinutes % 60}m`} read</span>{chapter.images > 0 && <><span className="meta-dot">·</span><span>{chapter.images} illustrations</span></>}</div><div className="story-heading-divider">✦</div></header>
        {hasNavigation && <section className="chapter-heading">
          <div className="chapter-picker"><span className="eyebrow">{namedChapter ? `CHAPTER ${chapterIndex + 1} OF ${story.chapters.length}` : "EXPLORE THE STORY"}</span><div className="chapter-picker-controls">
            {previousChapter && <Link className="icon-button" aria-label="Previous chapter" href={chapterHref(story, previousChapter)}><ChevronLeft size={18} /></Link>}
            <ChapterMenu story={story} chapter={chapter} namedChapter={namedChapter} />
            {nextChapter && <Link className="icon-button" aria-label="Next chapter" href={chapterHref(story, nextChapter)}><ChevronRight size={18} /></Link>}
          </div></div>
          {namedChapter && <h2 id={chapter.anchorId || "chapter-heading"}>{chapter.title}</h2>}
        </section>}
        {ready && resumePosition && !resumeDismissed && ((resumePosition.chapter.id !== chapter.id && (saved?.progress || 0) < .99) || (resumePosition.progress > .01 && resumePosition.progress < .99)) && <div className="resume-notice"><div><Bookmark size={17} /><span>{resumePosition.chapter.id === chapter.id ? "Pick up where you left off." : `You were reading ${resumePosition.chapter.title}.`} <strong>{Math.round(resumePosition.progress * 100)}% of {multipleChapters ? "chapter" : "story"}</strong></span></div>{resumePosition.chapter.id === chapter.id ? <button onClick={resume}>Continue reading <ArrowRight size={14} /></button> : <Link className="resume-link" href={`${chapterHref(story, resumePosition.chapter)}?resume=1`}>Continue reading <ArrowRight size={14} /></Link>}<button className="icon-button" aria-label="Dismiss continue reading" onClick={() => setResumeDismissed(true)}><X size={15} /></button></div>}
        <article ref={article} aria-label={multipleChapters ? `${story.title}: ${chapter.title}` : story.title} className={`story-prose font-${preferences.font} reading-width-${preferences.width}`} style={{ "--reading-font-size": `${preferences.fontSize}px` } as CSSProperties} dangerouslySetInnerHTML={{ __html: html }} />
        <div className="story-end"><span className="end-ornament">✧</span><p>{nextChapter ? "The story continues." : "A good place to pause."}</p><span>Your progress is saved in this browser.</span><nav className="story-end-actions" aria-label="Chapter navigation">{previousChapter ? <Link href={chapterHref(story, previousChapter)} className="button secondary-button"><ArrowLeft size={15} /><span>Previous chapter<small>{previousChapter.title}</small></span></Link> : <Link href="/" className="button secondary-button"><ArrowLeft size={15} />Back to the library</Link>}{nextChapter ? <Link href={chapterHref(story, nextChapter)} className="button primary-button"><span>Next chapter<small>{nextChapter.title}</small></span><ArrowRight size={15} /></Link> : nextStory && <Link href={`/stories/${nextStory.id}/`} className="button primary-button">Another story <ArrowRight size={15} /></Link>}</nav>{multipleChapters && <Link className="chapter-library-link" href="/">Back to the library</Link>}<button className="back-to-top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><ArrowUp size={14} />Back to the {multipleChapters ? "chapter" : "beginning"}</button></div>
      </main>
      <div className="reading-status" aria-live="off"><span>{multipleChapters ? `Chapter ${chapterIndex + 1}/${story.chapters.length} · ` : ""}{Math.round(progress * 100)}% read</span><span>{Math.ceil(chapter.readingMinutes * (1 - progress))} min left{multipleChapters ? " in chapter" : ""}</span></div>
      <dialog ref={dialog} className="reader-dialog" aria-labelledby="reader-dialog-title" onCancel={() => setSettingsOpen(false)} onClose={() => setSettingsOpen(false)} onClick={event => { if (event.target === dialog.current) setSettingsOpen(false); }}>
        <div className="dialog-content"><div className="dialog-heading"><div><p className="eyebrow">MAKE YOURSELF COMFORTABLE</p><h2 id="reader-dialog-title">Your reading room</h2></div><button className="icon-button" autoFocus aria-label="Close dialog" onClick={() => setSettingsOpen(false)}><X size={20} /></button></div>
          <div className="settings-content">
            <fieldset><legend>Appearance</legend><div className="theme-options">{([{ id: "light", label: "Daylight", icon: Sun }, { id: "sepia", label: "Parchment", icon: Monitor }, { id: "dark", label: "Midnight", icon: Moon }] as const).map(({ id, label, icon: Icon }) => <button key={id} className={`theme-option theme-${id} ${preferences.theme === id ? "selected" : ""}`} aria-pressed={preferences.theme === id} onClick={() => updatePreferences({ theme: id })}><Icon size={20} /><span>{label}</span>{preferences.theme === id && <Check size={12} />}</button>)}</div></fieldset>
            <fieldset><legend>Typeface</legend><div className="font-options">{([{ id: "literary", label: "Literary" }, { id: "classic", label: "Classic" }, { id: "sans", label: "Modern" }] as const).map(({ id, label }) => <button className={`font-option font-${id} ${preferences.font === id ? "selected" : ""}`} aria-pressed={preferences.font === id} onClick={() => updatePreferences({ font: id })} key={id}><span>Aa</span>{label}</button>)}</div></fieldset>
            <fieldset><legend><label htmlFor="font-size">Text size</label><span>{preferences.fontSize}px</span></legend><div className="size-control"><span>A</span><input id="font-size" type="range" min="16" max="28" step="1" value={preferences.fontSize} onChange={event => updatePreferences({ fontSize: Number(event.target.value) })} /><span>A</span></div></fieldset>
            <fieldset><legend>Reading width</legend><div className="segmented-control">{(["comfortable", "wide"] as const).map(width => <button key={width} className={preferences.width === width ? "selected" : ""} aria-pressed={preferences.width === width} onClick={() => updatePreferences({ width })}>{width === "comfortable" ? "Comfortable" : "Wide"}</button>)}</div></fieldset>
            <p className="settings-note">A space that feels like yours. Preferences are saved in this browser.</p>
          </div>
        </div>
      </dialog>
    </>
  );
}
