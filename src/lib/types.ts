export interface Fandom {
  id: string;
  name: string;
  shortName: string;
  motif: string;
  color: string;
}

export interface StoryCover {
  src: string;
  width: number;
  height: number;
}

export interface Story {
  id: string;
  fandom: string;
  title: string;
  available: boolean;
  words: number;
  readingMinutes: number;
  images: number;
  cover: StoryCover | null;
  updatedAt: string | null;
  revision: string | null;
  headings: { id: string; text: string; level: number }[];
}

export interface Library {
  fandoms: Fandom[];
  stories: Story[];
}

export type Theme = "light" | "dark" | "sepia";
export type Font = "literary" | "classic" | "sans";
export interface Preferences {
  theme: Theme;
  font: Font;
  fontSize: number;
  width: "comfortable" | "wide";
}

export interface ReadingEntry {
  progress: number;
  bookmarked: boolean;
  lastRead: string | null;
}

export interface ReaderState {
  preferences: Preferences;
  stories: Record<string, ReadingEntry>;
}
