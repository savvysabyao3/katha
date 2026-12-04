"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUp, Bookmark, Check, ChevronRight, Clock3, List, Monitor, Moon, Settings2, Sun, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Fandom, Story } from "@/lib/types";
import { readingProgress } from "@/lib/reader-state";
import { useReader } from "./reader-provider";
import { SiteHeader } from "./site-header";

export function StoryReader({ story, fandom, html, nextStory }: { story: Story; fandom: Fandom; html: string; nextStory?: Story }) {
  const { state, ready, updatePreferences, updateStory } = useReader();
  const { preferences } = state;
  const saved = state.stories[story.id];
  const article = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [panel, setPanel] = useState<"settings" | "contents" | null>(null);
  const [progress, setProgress] = useState(0);
  const [resumeDismissed, setResumeDismissed] = useState(false);
  const [resumeProgress, setResumeProgress] = useState(0);
  const initialized = useRef(false);

  useEffect(() => {
    if (!ready || initialized.current) return;
    initialized.current = true;
    setResumeProgress(saved?.progress || 0);
  }, [ready, saved?.progress]);

  useEffect(() => {
    if (panel) dialog.current?.showModal();
    else dialog.current?.close();
  }, [panel]);

  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setTimeout>;
    let hasScrolled = false;
    const calculate = () => {
      if (!article.current) return 0;
      const bounds = article.current.getBoundingClientRect();
      return readingProgress(window.scrollY, bounds.top + window.scrollY, bounds.height, window.innerHeight);
    };
    const save = () => {
      if (hasScrolled) updateStory(story.id, { progress: calculate(), lastRead: new Date().toISOString() });
    };
    const scroll = () => {
      hasScrolled = true;
      setProgress(calculate());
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
  }, [ready, story.id, updateStory]);

  const resume = () => {
    if (!article.current) return;
    const bounds = article.current.getBoundingClientRect();
    window.scrollTo({ top: bounds.top + window.scrollY + resumeProgress * Math.max(0, bounds.height - window.innerHeight), behavior: "instant" });
    setResumeDismissed(true);
  };
  return (
    <>
      <SiteHeader reader />
      <div className="reading-toolbar">
        <div className="reading-toolbar-inner"><Link href="/" className="back-link"><ArrowLeft size={16} /><span>The library</span></Link><span className="toolbar-title">{story.title}</span><div className="reading-actions">
          {story.headings.length > 0 && <button className="icon-button" aria-label="Table of contents" onClick={() => setPanel("contents")}><List size={19} /></button>}
          <button className="icon-button" disabled={!ready} aria-label={saved?.bookmarked ? "Remove story bookmark" : "Bookmark story"} aria-pressed={saved?.bookmarked || false} onClick={() => updateStory(story.id, { bookmarked: !saved?.bookmarked })}><Bookmark size={18} fill={saved?.bookmarked ? "currentColor" : "none"} /></button>
          <button className="reader-settings-button" aria-label="Reading settings" onClick={() => setPanel("settings")}><Settings2 size={17} /><span>Reading settings</span></button>
        </div></div>
        <div className="reading-progress-track"><span style={{ width: `${progress * 100}%` }} /></div>
      </div>
      <main className="reader-main">
        <header className="story-heading"><Link className="eyebrow story-fandom" href={`/?fandom=${fandom.id}`}>{fandom.name}<ChevronRight size={12} /></Link><h1>{story.title}</h1><div className="story-meta"><span>{story.words.toLocaleString("en")} words</span><span className="meta-dot">·</span><span><Clock3 size={14} />{story.readingMinutes < 60 ? `${story.readingMinutes} min` : `${Math.floor(story.readingMinutes / 60)}h ${story.readingMinutes % 60}m`} read</span>{story.images > 0 && <><span className="meta-dot">·</span><span>{story.images} illustrations</span></>}</div><div className="story-heading-divider">✦</div></header>
        {ready && resumeProgress > 0.01 && resumeProgress < 0.99 && !resumeDismissed && <div className="resume-notice"><div><Bookmark size={17} /><span>You left a little of this world behind. <strong>{Math.round(resumeProgress * 100)}% read</strong></span></div><button onClick={resume}>Continue reading <ArrowRight size={14} /></button><button className="icon-button" aria-label="Dismiss continue reading" onClick={() => setResumeDismissed(true)}><X size={15} /></button></div>}
        <article ref={article} aria-label={story.title} className={`story-prose font-${preferences.font} reading-width-${preferences.width}`} style={{ "--reading-font-size": `${preferences.fontSize}px` } as CSSProperties} dangerouslySetInnerHTML={{ __html: html }} />
        <div className="story-end"><span className="end-ornament">✧</span><p>A good place to pause.</p><span>Your progress is saved in this browser.</span><div className="story-end-actions"><Link href="/" className="button secondary-button"><ArrowLeft size={15} />Back to the library</Link>{nextStory && <Link href={`/stories/${nextStory.id}/`} className="button primary-button">Another story <ArrowRight size={15} /></Link>}</div><button className="back-to-top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><ArrowUp size={14} />Back to the beginning</button></div>
      </main>
      <div className="reading-status" aria-live="off"><span>{Math.round(progress * 100)}% read</span><span>{Math.ceil(story.readingMinutes * (1 - progress))} min left</span></div>
      <dialog ref={dialog} className="reader-dialog" aria-labelledby="reader-dialog-title" onCancel={() => setPanel(null)} onClose={() => setPanel(null)} onClick={event => { if (event.target === dialog.current) setPanel(null); }}>
        <div className="dialog-content"><div className="dialog-heading"><div><p className="eyebrow">MAKE YOURSELF COMFORTABLE</p><h2 id="reader-dialog-title">{panel === "contents" ? "In this story" : "Your reading room"}</h2></div><button className="icon-button" autoFocus aria-label="Close dialog" onClick={() => setPanel(null)}><X size={20} /></button></div>
          {panel === "settings" ? <div className="settings-content">
            <fieldset><legend>Appearance</legend><div className="theme-options">{([{ id: "light", label: "Daylight", icon: Sun }, { id: "sepia", label: "Parchment", icon: Monitor }, { id: "dark", label: "Midnight", icon: Moon }] as const).map(({ id, label, icon: Icon }) => <button key={id} className={`theme-option theme-${id} ${preferences.theme === id ? "selected" : ""}`} aria-pressed={preferences.theme === id} onClick={() => updatePreferences({ theme: id })}><Icon size={20} /><span>{label}</span>{preferences.theme === id && <Check size={12} />}</button>)}</div></fieldset>
            <fieldset><legend>Typeface</legend><div className="font-options">{([{ id: "literary", label: "Literary" }, { id: "classic", label: "Classic" }, { id: "sans", label: "Modern" }] as const).map(({ id, label }) => <button className={`font-option font-${id} ${preferences.font === id ? "selected" : ""}`} aria-pressed={preferences.font === id} onClick={() => updatePreferences({ font: id })} key={id}><span>Aa</span>{label}</button>)}</div></fieldset>
            <fieldset><legend><label htmlFor="font-size">Text size</label><span>{preferences.fontSize}px</span></legend><div className="size-control"><span>A</span><input id="font-size" type="range" min="16" max="28" step="1" value={preferences.fontSize} onChange={event => updatePreferences({ fontSize: Number(event.target.value) })} /><span>A</span></div></fieldset>
            <fieldset><legend>Reading width</legend><div className="segmented-control">{(["comfortable", "wide"] as const).map(width => <button key={width} className={preferences.width === width ? "selected" : ""} aria-pressed={preferences.width === width} onClick={() => updatePreferences({ width })}>{width === "comfortable" ? "Comfortable" : "Wide"}</button>)}</div></fieldset>
            <p className="settings-note">A space that feels like yours. Preferences are saved in this browser.</p>
          </div> : <nav className="contents-list" aria-label="Story sections">{story.headings.map((heading, index) => <a key={heading.id} href={`#${heading.id}`} onClick={() => setPanel(null)}><span>{String(index + 1).padStart(2, "0")}</span><span>{heading.text || `Section ${index + 1}`}</span><ChevronRight size={14} /></a>)}</nav>}
        </div>
      </dialog>
    </>
  );
}
