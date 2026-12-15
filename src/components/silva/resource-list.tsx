"use client";

import { useState } from "react";
import Link from "next/link";
import type { PublicResource } from "@/lib/publication";
import { filterResources, resourceFormat, resourceHref, resourceSize } from "@/lib/resources";
import { useHydrated } from "./browser-state";
import { toTitleCase } from "@/lib/typography";

export function ResourceList({ resources }: { resources: PublicResource[] }) {
  const ready = useHydrated();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const categories = [...new Set(resources.map((resource) => resource.category))].sort();
  const visible = filterResources(resources, search, category);

  if (!resources.length) return <section className="silva-panel" aria-labelledby="resource-empty">
    <h2 id="resource-empty">Approved Resources Are Pending</h2>
    <p>Browse current product information or ask MLN about the document you need.</p>
    <div className="silva-actions"><Link href="/products/" prefetch={false}>Browse Products</Link><Link href="/contact/" prefetch={false}>Contact MLN</Link></div>
  </section>;

  return <>
    <div className="silva-filters">
      <label className="silva-field">Search resources<input type="search" className="silva-input" value={search}
        maxLength={120} disabled={!ready} onChange={(event) => setSearch(event.target.value)} /></label>
      <label className="silva-field">Resource category<select className="silva-input" value={category} disabled={!ready} onChange={(event) => setCategory(event.target.value)}>
        <option value="">All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}
      </select></label>
    </div>
    <p role="status">{visible.length ? `${visible.length} ${visible.length === 1 ? "resource" : "resources"}` : "No resources match these filters."}</p>
    <ul className="silva-list">{visible.map((resource) => <li key={resource.id}>
      <p className="silva-meta">{[resource.category, resourceFormat(resource), resourceSize(resource.byteSize), resource.revision].filter(Boolean).join(" · ")}</p>
      <h2><a href={resourceHref(resource)}>{toTitleCase(resource.title)}</a></h2>
      <p>{resource.description}</p>
      {resource.kind === "file" && resource.downloadPath && <a className="silva-link" href={resource.downloadPath} download={resource.filename} aria-label={`Download ${resource.title}`}>Download {resourceFormat(resource)}</a>}
    </li>)}</ul>
  </>;
}
