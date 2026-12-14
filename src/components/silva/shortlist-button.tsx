"use client";

import { shortlistLimit } from "@/lib/product-discovery";
import { useHydrated, useShortlist } from "./browser-state";

export function ShortlistButton({ id, title, validIds }: { id: string; title: string; validIds: string[] }) {
  const ready = useHydrated();
  const { saved, toggle } = useShortlist(validIds);
  if (!ready) return null;
  const isSaved = saved.includes(id);
  const full = !isSaved && saved.length >= shortlistLimit;
  return <button type="button" className="silva-button" aria-pressed={isSaved}
    aria-label={`Save to shortlist: ${title}`} disabled={full} title={full ? "Shortlist is full" : undefined}
    onClick={() => toggle(id)}>{isSaved ? "Saved to shortlist" : full ? "Shortlist full" : "Save to shortlist"}</button>;
}
