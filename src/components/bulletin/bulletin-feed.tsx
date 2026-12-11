"use client";

import { useState } from "react";
import { BulletinCard } from "@/components/home/bulletin-card";
import { BulletinEmptyState } from "@/components/bulletin/bulletin-empty-state";
import type { BulletinCategory, BulletinEntry } from "@/types/content";

type BulletinFeedProps = {
  entries: BulletinEntry[];
};

export function BulletinFeed({ entries }: BulletinFeedProps) {
  const [selectedCategory, setSelectedCategory] = useState<BulletinCategory | "all">("all");
  if (entries.length === 0) return <BulletinEmptyState />;

  const categories = [...new Set(entries.map((entry) => entry.category))];
  const allEntriesAreDemo = entries.length > 0 && entries.every((entry) => entry.isDemo);
  const visibleEntries =
    selectedCategory === "all"
      ? entries
      : entries.filter((entry) => entry.category === selectedCategory);

  return (
    <>
      <div className="bulletin-filter">
        <label htmlFor="bulletin-category">
          Filter {allEntriesAreDemo ? "sample " : ""}posts by category
        </label>
        <select
          id="bulletin-category"
          onChange={(event) => {
            const category = categories.find((item) => item === event.target.value);
            setSelectedCategory(category ?? "all");
          }}
          value={selectedCategory}
        >
          <option value="all">All categories</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </div>
      <p aria-live="polite" className="bulletin-results">
        Showing {visibleEntries.length} of {entries.length}{" "}
        {allEntriesAreDemo ? "sample entries" : "entries"}
      </p>
      {visibleEntries.length > 0 ? (
        <div className="bulletin-grid bulletin-page__grid" key={selectedCategory}>
          {visibleEntries.map((entry, index) => (
            <BulletinCard entry={entry} key={entry.slug} isFirst={index === 0} />
          ))}
        </div>
      ) : (
        <p className="placeholder-panel">
          No {allEntriesAreDemo ? "sample " : ""}entries are available in this category.
        </p>
      )}
    </>
  );
}
