import Link from "next/link";
import { BookOpen } from "lucide-react";

export default function NotFound() {
  return <main className="not-found"><BookOpen size={42} strokeWidth={1} /><p className="eyebrow">A WRONG TURN, NOT THE END</p><h1>This page is between stories.</h1><p>The story may have moved, or this link isn&apos;t quite right.</p><Link className="button primary-button" href="/">Back to the library</Link></main>;
}
