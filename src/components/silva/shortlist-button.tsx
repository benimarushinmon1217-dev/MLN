"use client";

import Link from "next/link";
import { shortlistLimit } from "@/lib/product-discovery";
import { useHydrated, useSavedShortlistCount, useShortlist } from "./browser-state";

export function ShortlistButton({ id, title, validIds, showViewLink = false }: {
  id: string; title: string; validIds: string[]; showViewLink?: boolean;
}) {
  const ready = useHydrated();
  const { saved, toggle } = useShortlist(validIds);
  if (!ready) return null;
  const isSaved = saved.includes(id);
  const full = !isSaved && saved.length >= shortlistLimit;
  return <>
    <button type="button" className="silva-button" aria-pressed={isSaved}
      aria-label={`Save to shortlist: ${title}`} disabled={full} title={full ? "Shortlist is full" : undefined}
      onClick={() => toggle(id)}>{isSaved ? "Saved to Shortlist" : full ? "Shortlist Full" : "Save to Shortlist"}</button>
    {showViewLink && isSaved && <Link href="/products/shortlist/" prefetch={false}>View Shortlist ({saved.length})</Link>}
  </>;
}

export function ShortlistNavCount({ validIds }: { validIds?: string[] }) {
  const count = useSavedShortlistCount(validIds);
  return count > 0 ? <span aria-hidden="true" className="silva-nav-count">({count})</span> : null;
}
