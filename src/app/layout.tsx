import type { Metadata } from "next";
import { ReaderProvider } from "@/components/reader-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Katha — A home for stories", template: "%s · Katha" },
  description: "Familiar worlds. Unwritten possibilities. A thoughtfully kept fanfiction library and a comfortable place to read.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body><a className="skip-link" href="#main-content">Skip to content</a><ReaderProvider><div id="main-content">{children}</div></ReaderProvider></body>
    </html>
  );
}
