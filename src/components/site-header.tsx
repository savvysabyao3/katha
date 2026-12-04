"use client";

import Link from "next/link";
import { Bookmark, BookOpen, Moon, Sun } from "lucide-react";
import { useReader } from "./reader-provider";

export function SiteHeader({ reader = false }: { reader?: boolean }) {
  const { state, updatePreferences } = useReader();
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="wordmark" aria-label="Katha home"><BookOpen strokeWidth={1.6} /><span>katha<span className="brand-dot">.</span></span></Link>
        <nav aria-label="Main navigation">
          <Link className={!reader ? "nav-link active" : "nav-link"} href="/">The library</Link>
          <Link className="nav-link" href="/?shelf=bookmarks"><Bookmark size={15} /><span>My bookmarks</span></Link>
        </nav>
        <button className="icon-button theme-toggle" aria-label={state.preferences.theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={() => updatePreferences({ theme: state.preferences.theme === "dark" ? "light" : "dark" })}>
          {state.preferences.theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
        </button>
      </div>
    </header>
  );
}
