"use client";

import { useState } from "react";
import { BulletinCard } from "@/components/home/bulletin-card";
import { BulletinEmptyState } from "@/components/bulletin/bulletin-empty-state";
import { useHydrated } from "@/components/silva/browser-state";
import { searchText } from "@/lib/showroom-search";
import type { BulletinCategory, BulletinEntry } from "@/types/content";

type BulletinFeedProps = {
  entries: BulletinEntry[];
};

export function BulletinFeed({ entries }: BulletinFeedProps) {
  const ready = useHydrated();
  const [selectedCategory, setSelectedCategory] = useState<BulletinCategory>("");
  const [query, setQuery] = useState("");
  if (entries.length === 0) return <BulletinEmptyState />;

  const categories = [...new Set(entries.map((entry) => entry.category))];
  const allEntriesAreDemo = entries.length > 0 && entries.every((entry) => entry.isDemo);
  const terms = searchText(query).split(" ").filter(Boolean);
  const visibleEntries = entries.filter((entry) => (!selectedCategory || entry.category === selectedCategory) &&
    terms.every((term) => searchText(`${entry.title} ${entry.shortDescription} ${entry.category}`).includes(term)));

  return (
    <>
      {ready && <div className="silva-filters silva-content">
        <label className="silva-field">Search announcements
          <input type="search" className="silva-input" maxLength={120} value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className="silva-field">
          Filter {allEntriesAreDemo ? "sample " : ""}posts by category
        <select
          className="silva-input"
          onChange={(event) => {
            const category = categories.find((item) => item === event.target.value);
            setSelectedCategory(category ?? "");
          }}
          value={selectedCategory}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
        </label>
      </div>}
      <p aria-live="polite" className="bulletin-results">
        Showing {visibleEntries.length} of {entries.length}{" "}
        {allEntriesAreDemo ? "sample entries" : "entries"}
      </p>
      {visibleEntries.length > 0 ? (
        <div className="bulletin-grid bulletin-page__grid">
          {visibleEntries.map((entry, index) => (
            <BulletinCard entry={entry} key={entry.slug} isFirst={index === 0} />
          ))}
        </div>
      ) : (
        <p className="placeholder-panel">
          No {allEntriesAreDemo ? "sample " : ""}entries match these filters.
        </p>
      )}
    </>
  );
}
