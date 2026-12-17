import { useSyncExternalStore } from "react";

import type { PlayablePack } from "@/lib/pet/playable";
import type { LookSelection } from "@/lib/pet/recolor";

/**
 * What the visitor has chosen, shared by everything on the page.
 *
 * Kept in memory only. It survives moving between pages and is gone when the tab is
 * closed or reloaded: the site stores nothing on anyone's device.
 */
export interface SiteState {
  /** Slug of the chosen character, or null for the first one. */
  character: string | null;
  looks: Record<string, LookSelection>;
  /** Set while a character is loose on the page, with where its feet were. */
  loose: { pack: PlayablePack; x: number; y: number } | null;
  /** The visitor's own answer about motion, or null to follow their system. */
  motion: "on" | "off" | null;
}

const initial: SiteState = { character: null, looks: {}, loose: null, motion: null };
let state = initial;
const listeners = new Set<() => void>();

export function updateSite(change: Partial<SiteState>): void {
  state = { ...state, ...change };
  if (change.motion) document.documentElement.dataset.motion = change.motion;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSite(): SiteState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  );
}

const reducedMotion = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(listener: () => void): () => void {
  const query = window.matchMedia(reducedMotion);
  query.addEventListener("change", listener);
  const unsubscribe = subscribe(listener);
  return () => {
    query.removeEventListener("change", listener);
    unsubscribe();
  };
}

/** Whether characters should move: the visitor's choice, else their system's. */
export function useMotion(): boolean {
  return useSyncExternalStore(
    subscribeToMotion,
    () => (state.motion ? state.motion === "on" : !window.matchMedia(reducedMotion).matches),
    () => true,
  );
}

export function chooseLook(slug: string, look: string, option: string): void {
  updateSite({
    looks: { ...state.looks, [slug]: { ...state.looks[slug], [look]: option } },
  });
}
