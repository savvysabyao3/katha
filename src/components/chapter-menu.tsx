"use client";

import Link from "next/link";
import { BookOpen, Check, ChevronDown, ChevronRight, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { chapterHref } from "@/lib/chapters";
import type { Story, StoryChapter } from "@/lib/types";

export function ChapterMenu({ story, chapter, namedChapter }: { story: Story; chapter: StoryChapter; namedChapter: boolean }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const close = () => {
    if (panel.current?.matches(":popover-open")) panel.current.hidePopover();
  };
  const position = () => {
    if (!trigger.current || !panel.current) return;
    const bounds = trigger.current.getBoundingClientRect();
    const margin = 16;
    const gap = 8;
    const width = Math.min(392, window.innerWidth - margin * 2);
    const below = window.innerHeight - bounds.bottom - margin - gap;
    const above = bounds.top - margin - gap;
    const useBelow = below >= Math.min(340, above);
    Object.assign(panel.current.style, {
      width: `${width}px`,
      left: `${Math.max(margin, Math.min(bounds.right - width, window.innerWidth - width - margin))}px`,
      maxHeight: `${Math.min(540, Math.max(0, useBelow ? below : above))}px`,
      top: useBelow ? `${bounds.bottom + gap}px` : "auto",
      bottom: useBelow ? "auto" : `${window.innerHeight - bounds.top + gap}px`,
    });
  };

  useEffect(() => {
    if (!open || !panel.current) return;
    const selected = panel.current.querySelector<HTMLElement>('[aria-current="page"]') || panel.current.querySelector<HTMLElement>("a[href]");
    selected?.focus({ preventScroll: true });
    selected?.scrollIntoView({ block: "nearest", behavior: "instant" });
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && panel.current?.contains(event.target)) return;
      if (panel.current?.matches(":popover-open")) panel.current.hidePopover();
    };
    window.addEventListener("resize", position);
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  const navigate = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const links = Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>("a[href]"));
    if (!links.length) return;
    event.preventDefault();
    const index = links.findIndex(link => link === document.activeElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? links.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
    links[next].focus({ preventScroll: true });
    links[next].scrollIntoView({ block: "nearest", behavior: "instant" });
  };

  return (
    <div className="chapter-menu">
      <button ref={trigger} className="chapter-menu-trigger" aria-label={namedChapter ? "Choose chapter" : "Browse story sections"} aria-haspopup="dialog" aria-controls={id} aria-expanded={open} popoverTarget={id} onKeyDown={event => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          panel.current?.showPopover();
        }
      }}>
        <BookOpen size={17} strokeWidth={1.5} />
        <span>{namedChapter ? chapter.title : "In this story"}</span>
        <ChevronDown size={15} className="chapter-menu-chevron" />
      </button>
      <div ref={panel} id={id} popover="auto" role="dialog" aria-labelledby={`${id}-title`} className="chapter-menu-panel" onBeforeToggle={position} onToggle={event => setOpen(event.currentTarget.matches(":popover-open"))} onKeyDown={navigate}>
        <div className="chapter-menu-header">
          <div className="chapter-menu-header-icon"><BookOpen size={20} strokeWidth={1.3} /></div>
          <div><p className="eyebrow">A MAP OF THIS STORY</p><h3 id={`${id}-title`}>{namedChapter ? "Find your chapter" : "Find your place"}</h3></div>
          <button className="icon-button" aria-label="Close chapter menu" onClick={close}><X size={17} /></button>
        </div>
        <div className="chapter-menu-body">
          {namedChapter && <nav className="chapter-menu-chapters" aria-label="Story chapters">
            {story.chapters.map((item, index) => <Link key={item.id} href={chapterHref(story, item)} aria-current={item.id === chapter.id ? "page" : undefined} onClick={close}>
              <span className="chapter-menu-number">{String(index + 1).padStart(2, "0")}</span>
              <span className="chapter-menu-label">{item.title}<small>{item.words.toLocaleString("en")} words<span>·</span>{item.readingMinutes} min read</small></span>
              {item.id === chapter.id ? <Check size={16} className="chapter-menu-current" /> : <ChevronRight size={15} className="chapter-menu-arrow" />}
            </Link>)}
          </nav>}
          {chapter.sections.length > 0 && <div className="chapter-menu-sections">
            <h4 className="eyebrow">{namedChapter ? "WITHIN THIS CHAPTER" : "STORY SECTIONS"}</h4>
            <nav aria-label="Story sections">{chapter.sections.map(section => <a key={section.id} href={`#${section.id}`} onClick={close}><span>{section.text}</span><ChevronRight size={12} /></a>)}</nav>
          </div>}
        </div>
        <div className="chapter-menu-footer">A new chapter is only a page away.</div>
      </div>
    </div>
  );
}
