"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { createReaderStore, SERVER_SNAPSHOT } from "@/lib/reader-store";
import type { Preferences, ReaderState, ReadingEntry } from "@/lib/types";

interface ReaderContextValue {
  state: ReaderState;
  ready: boolean;
  updatePreferences: (patch: Partial<Preferences>) => void;
  updateStory: (id: string, patch: Partial<ReadingEntry>) => void;
}

const ReaderContext = createContext<ReaderContextValue | null>(null);

export function ReaderProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createReaderStore);
  const { state, ready, error } = useSyncExternalStore(store.subscribe, store.getSnapshot, () => SERVER_SNAPSHOT);

  useEffect(() => {
    document.documentElement.dataset.theme = state.preferences.theme;
    document.documentElement.style.colorScheme = state.preferences.theme === "dark" ? "dark" : "light";
  }, [state.preferences.theme]);

  return (
    <ReaderContext.Provider value={{ state, ready, updatePreferences: store.updatePreferences, updateStory: store.updateStory }}>
      {children}
      {error && <div className="storage-notice" role="alert">{error}<button onClick={store.dismissError} aria-label="Dismiss storage notice">Dismiss</button></div>}
    </ReaderContext.Provider>
  );
}

export function useReader() {
  const context = useContext(ReaderContext);
  if (!context) throw new Error("useReader must be used within ReaderProvider");
  return context;
}
