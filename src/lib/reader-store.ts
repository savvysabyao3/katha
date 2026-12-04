import { DEFAULT_STATE, EMPTY_ENTRY, parseState, STORAGE_KEY } from "./reader-state";
import type { Preferences, ReadingEntry, ReaderState } from "./types";

export const SERVER_SNAPSHOT = { state: DEFAULT_STATE, ready: false, error: "" };

export function createReaderStore() {
  let snapshot = SERVER_SNAPSHOT;
  let initialized = false;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach(listener => listener());
  const sync = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    try {
      snapshot = { state: parseState(event.key === null ? null : event.newValue), ready: true, error: "" };
    } catch (error) {
      console.error("Could not sync reading data", error);
      snapshot = { ...snapshot, error: "Reading data could not be synced between tabs." };
    }
    notify();
  };
  const commit = (state: ReaderState) => {
    snapshot = { ...snapshot, state };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error("Could not save reading data", error);
      snapshot = { ...snapshot, error: "Your browser could not save this change. Bookmarks and progress may be lost when you leave." };
    }
    notify();
  };
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      if (!initialized) {
        initialized = true;
        try {
          snapshot = { state: parseState(localStorage.getItem(STORAGE_KEY)), ready: true, error: "" };
        } catch (error) {
          console.error("Could not load reading preferences", error);
          snapshot = { ...snapshot, ready: true, error: "Saved reading data could not be loaded. Changes may not be saved in this browser." };
        }
      }
      if (listeners.size === 1) window.addEventListener("storage", sync);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) window.removeEventListener("storage", sync);
      };
    },
    updatePreferences: (patch: Partial<Preferences>) => commit({ ...snapshot.state, preferences: { ...snapshot.state.preferences, ...patch } }),
    updateStory: (id: string, patch: Partial<ReadingEntry>) => {
      const state = snapshot.state;
      commit({ ...state, stories: { ...state.stories, [id]: { ...(state.stories[id] || EMPTY_ENTRY), ...patch } } });
    },
    dismissError: () => {
      snapshot = { ...snapshot, error: "" };
      notify();
    },
  };
}
