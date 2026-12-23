"use client";

import { type FormEvent, useMemo, useState } from "react";
import { searchEntries, searchKinds, suggestSearch, type SearchEntry, type SearchKind } from "@/lib/showroom-search";
import { updateSelectionUrl, useHydrated, useSelectionParams } from "./browser-state";

export function SiteSearch({ entries, suggestions }: { entries: SearchEntry[]; suggestions: string[] }) {
  const hydrated = useHydrated();
  const params = useSelectionParams();
  const initialQuery = (params.get("q") ?? "").slice(0, 120);
  const [draftQuery, setDraftQuery] = useState<string>();
  const query = draftQuery ?? initialQuery;
  const [kind, setKind] = useState<SearchKind>();
  const matches = useMemo(() => searchEntries(entries, query, kind), [entries, query, kind]);
  const suggestion = useMemo(() => matches.length || !query.trim() ? undefined : suggestSearch(entries, query, kind), [entries, query, kind, matches.length]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateSelectionUrl(new URLSearchParams(query.trim() ? { q: query.trim() } : {}));
  }

  return <>
    <form role="search" className="silva-filters" action="/search/" onSubmit={submit}>
      <label className="silva-field">
        Search the showroom
        <input className="silva-input" type="search" name="q" value={query} maxLength={120} disabled={!hydrated}
          onChange={(event) => setDraftQuery(event.target.value)} />
      </label>
      <label className="silva-field">
        Result type
        <select className="silva-input" value={kind ?? ""} disabled={!hydrated} onChange={(event) => setKind(searchKinds.find((item) => item === event.target.value))}>
          <option value="">All types</option>
          {searchKinds.map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
      <button className="silva-button" type="submit" disabled={!hydrated}>Search</button>
    </form>
    <noscript><p>Use the links below to browse by section.</p></noscript>
    {!query.trim() && suggestions.length > 0 && <div className="silva-actions" aria-label="Suggested searches">
      {suggestions.map((suggestion) => <button className="silva-button" type="button" key={suggestion} disabled={!hydrated} onClick={() => {
        setDraftQuery(suggestion);
        setKind(undefined);
        updateSelectionUrl(new URLSearchParams({ q: suggestion }));
      }}>{suggestion}</button>)}
    </div>}
    {query.trim() && <p className="silva-announcer" role="status">{matches.length === 0 ? "No results. Try a product name, a specification, or a broader term." : `${matches.length} ${matches.length === 1 ? "result" : "results"}`}</p>}
    {suggestion && <p>Did you mean <button className="silva-button" type="button" onClick={() => {
      setDraftQuery(suggestion);
      updateSelectionUrl(new URLSearchParams({ q: suggestion }));
    }}>{suggestion}</button>?</p>}
    {matches.length > 0 && <ul className="silva-list">
      {matches.map((entry) => <li key={`${entry.kind}-${entry.href}`}>
        <p className="silva-meta">{entry.kind}</p>
        <h2><a href={entry.href}>{entry.title}</a></h2>
        <p>{entry.description}</p>
      </li>)}
    </ul>}
  </>;
}
