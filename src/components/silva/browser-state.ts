"use client";

import { useSyncExternalStore } from "react";
import { mergeSelectionIds, moveSelectionItem, parseShortlist, shortlistKey, shortlistLimit } from "@/lib/product-discovery";

const urlEvent = "mln:selection-url";
const shortlistEvent = "mln:shortlist";
let inMemoryShortlist: string | null | undefined;
const getServerValue = () => "";
const noSubscription = () => () => {};

export function useHydrated() {
  return useSyncExternalStore(noSubscription, () => true, () => false);
}

function subscribeUrl(listener: () => void) {
  window.addEventListener("popstate", listener);
  window.addEventListener(urlEvent, listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener(urlEvent, listener);
  };
}

export function useSelectionParams() {
  return new URLSearchParams(useSyncExternalStore(subscribeUrl, () => window.location.search, getServerValue));
}

export function updateSelectionUrl(params: URLSearchParams) {
  const url = new URL(window.location.href);
  url.search = params.toString();
  window.history.replaceState(window.history.state, "", url);
  window.dispatchEvent(new Event(urlEvent));
}

function shortlistSnapshot() {
  if (inMemoryShortlist !== undefined) return inMemoryShortlist;
  try {
    return window.localStorage.getItem(shortlistKey);
  } catch {
    return null;
  }
}

function subscribeShortlist(listener: () => void) {
  const storageChanged = (event: StorageEvent) => {
    if (event.key === shortlistKey || event.key === null) listener();
  };
  window.addEventListener("storage", storageChanged);
  window.addEventListener(shortlistEvent, listener);
  return () => {
    window.removeEventListener("storage", storageChanged);
    window.removeEventListener(shortlistEvent, listener);
  };
}

export function useSavedShortlistCount(validIds?: string[]) {
  const ready = useHydrated();
  const raw = useSyncExternalStore(subscribeShortlist, shortlistSnapshot, () => null);
  if (!ready || !raw) return 0;
  if (validIds) return parseShortlist(raw, new Set(validIds)).length;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string" && item.length > 0).length : 0;
  } catch {
    return 0;
  }
}

export function useShortlist(validIds: string[]) {
  const ids = new Set(validIds);
  const raw = useSyncExternalStore(subscribeShortlist, shortlistSnapshot, () => null);
  const saved = parseShortlist(raw, ids);

  function store(next: string[]) {
    const serialized = JSON.stringify(next);
    try {
      window.localStorage.setItem(shortlistKey, serialized);
      inMemoryShortlist = undefined;
    } catch {
      inMemoryShortlist = serialized;
    }
    window.dispatchEvent(new Event(shortlistEvent));
  }

  return {
    saved,
    toggle(id: string) {
      if (!ids.has(id)) return;
      const current = parseShortlist(shortlistSnapshot(), ids);
      if (current.includes(id)) store(current.filter((item) => item !== id));
      else if (current.length < shortlistLimit) store([...current, id]);
    },
    addMany(incoming: string[]): number {
      const current = parseShortlist(shortlistSnapshot(), ids);
      const merged = mergeSelectionIds(current, incoming, ids, shortlistLimit);
      if (merged.added > 0) store(merged.ids);
      return merged.added;
    },
    move(id: string, direction: "up" | "down"): boolean {
      const current = parseShortlist(shortlistSnapshot(), ids);
      const next = moveSelectionItem(current, id, direction);
      if (next.join(",") === current.join(",")) return false;
      store(next);
      return true;
    },
    clear: () => store([]),
  };
}
