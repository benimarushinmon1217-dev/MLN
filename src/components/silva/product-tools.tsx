"use client";

import { ApprovedImage } from "@/components/content/approved-image";
import Link from "next/link";
import {
  compareLimit, displayChoices, finderChoices, formatSpecification, missingSpecification,
  productSelectionIds, selectionHref, shortlistLimit, specificationFields, type ProductChoice,
} from "@/lib/product-discovery";
import type { SelectionRule } from "@/lib/publication";
import { updateSelectionUrl, useHydrated, useSelectionParams, useShortlist } from "./browser-state";
import { ShareActions } from "./share-actions";
import { ShortlistButton } from "./shortlist-button";

const comparePath = "/products/compare/";
const shortlistPath = "/products/shortlist/";

function SelectionActions({ ids, shortlist = false }: { ids: string[]; shortlist?: boolean }) {
  return <div className="silva-actions silva-screen-only">
    {(shortlist || ids.length >= 2) && <a href={selectionHref(comparePath, ids.slice(0, compareLimit))}>Compare {shortlist ? "saved products" : "matches"}</a>}
    <a href={selectionHref("/contact/", ids)}>Prepare an inquiry</a>
  </div>;
}

export function ProductComparison({ choices, defaultIds }: { choices: ProductChoice[]; defaultIds: string[] }) {
  const ready = useHydrated();
  const params = useSelectionParams();
  const validIds = choices.map((choice) => choice.id);
  const validated = productSelectionIds(params, new Set(validIds), compareLimit);
  const ids = params.get("items") === "" && params.getAll("items").length === 1 ? [] :
    validated.ids.length ? validated.ids : defaultIds;
  const compared = displayChoices(choices, ids);
  const fields = specificationFields.filter((field) => compared.some((item) => item.kind === field.kind));

  function toggle(id: string) {
    const next = ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id];
    updateSelectionUrl(new URLSearchParams({ items: next.join(",") }));
  }

  return <>
    <fieldset className="silva-panel silva-checklist silva-screen-only" disabled={!ready}>
      <legend>Choose up to {compareLimit} products or variants</legend>
      {choices.map((choice) => <label key={choice.id}>
        <input type="checkbox" checked={ids.includes(choice.id)}
          disabled={!ids.includes(choice.id) && ids.length === compareLimit} onChange={() => toggle(choice.id)} />
        <span>{choice.title}</span>
      </label>)}
    </fieldset>
    {validated.adjusted && params.get("items") !== "" && <p className="silva-notice" role="status">Some selections are unavailable or exceed the comparison limit.</p>}
    {compared.length === 0 ? <p className="silva-panel" role="status">Choose products or variants to compare.</p> : <>
      <p className="silva-meta">{compared.length} selected. Specifications come from the current showroom records.</p>
      <div className="silva-compare-grid">
        {compared.map((choice) => <article className="silva-compare-item" key={choice.id}>
          {choice.image && <div className="silva-compare-image"><ApprovedImage alt={choice.image.alt} src={choice.image.src} fill /></div>}
          <p className="silva-meta">{choice.category}</p>
          <h2><a href={choice.href}>{choice.title}</a></h2>
          <div className="silva-compare-mobile">
            <dl>{fields.map((field) => <div key={field.id}><dt>{field.name}</dt><dd>{formatSpecification(choice, field)}</dd></div>)}
              <div><dt>Approved applications</dt><dd>{choice.applications.join(", ") || missingSpecification}</dd></div>
            </dl>
          </div>
          <div className="silva-actions silva-screen-only">
            {choice.resourceIds.length > 0 && <a href={`${choice.href.split("#")[0]}#product-resources`}>View documents</a>}
            <a href={selectionHref("/contact/", [choice.id])}>Ask about this item</a>
            <ShortlistButton id={choice.id} title={choice.title} validIds={validIds} />
          </div>
        </article>)}
      </div>
      <div className="silva-compare-desktop"><table className="silva-table">
        <caption>Specifications by product or variant</caption>
        <thead><tr><th scope="col">Specification</th>{compared.map((item) => <th key={item.id} scope="col">{item.title}</th>)}</tr></thead>
        <tbody>{fields.map((field) => <tr key={field.id}>
          <th scope="row">{field.name}</th>{compared.map((item) => <td key={item.id}>{formatSpecification(item, field)}</td>)}
        </tr>)}
        <tr><th scope="row">Approved applications</th>{compared.map((item) => <td key={item.id}>{item.applications.join(", ") || missingSpecification}</td>)}</tr></tbody>
      </table></div>
      <p className="silva-notice">Confirm ratings, application and installation requirements with MLN before specifying equipment.</p>
      <div className="silva-actions silva-screen-only">
        <a href={selectionHref("/contact/", ids)}>Prepare an inquiry</a>
        <button className="silva-button" type="button" disabled={!ready} onClick={() => window.print()}>Print comparison</button>
        <ShareActions title="MLN product comparison" path={selectionHref(comparePath, ids)} />
      </div>
    </>}
  </>;
}

export function ProductFinder({ choices, rules }: { choices: ProductChoice[]; rules: SelectionRule[] }) {
  const ready = useHydrated();
  const selection = finderChoices(choices, useSelectionParams(), rules);
  const { category, capacitance, results } = selection;
  const activeRule = rules.find((rule) => rule.id === selection.rule?.id);

  function filter(name: string, value: string) {
    if (value) selection.params.set(name, value);
    else selection.params.delete(name);
    updateSelectionUrl(selection.params);
  }

  const href = selection.params.size ? `/products/finder/?${selection.params}` : "/products/finder/";
  return <>
    <div className="silva-filters">
      <div className="silva-field"><label htmlFor="finder-category">Category</label><select id="finder-category" className="silva-input" disabled={!ready} value={category} onChange={(event) => filter("category", event.target.value)}>
        <option value="">All categories</option>{selection.categories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></div>
      {selection.capacitances.length > 0 && <div className="silva-field"><label htmlFor="finder-capacitance">Documented capacitance</label><select id="finder-capacitance" className="silva-input" disabled={!ready} value={capacitance ?? ""} onChange={(event) => filter("capacitance", event.target.value)}>
        <option value="">Any capacitance</option>{selection.capacitances.map((item) => <option key={item} value={item}>{item} µF</option>)}
      </select></div>}
      {rules.length > 0 && <div className="silva-field"><label htmlFor="finder-guide">MLN selection guidance</label><select id="finder-guide" className="silva-input" disabled={!ready} value={selection.rule?.id ?? ""} onChange={(event) => filter("guide", event.target.value)}>
        <option value="">Any approved guidance</option>{rules.map((rule) => <option key={rule.id} value={rule.id}>{rule.label}</option>)}
      </select></div>}
      <button type="button" className="silva-button" disabled={!ready} onClick={() => updateSelectionUrl(new URLSearchParams())}>Reset filters</button>
    </div>
    <p className="silva-notice">{activeRule?.explanation ?? "Matches are based on documented attributes. Ask MLN to confirm suitability, ratings and installation requirements for your site."}</p>
    {selection.adjusted && <p role="status">Unavailable filters were cleared.</p>}
    <p role="status" className="silva-announcer">{results.length ? `${results.length} ${results.length === 1 ? "match" : "matches"}` : "No products match these filters. Adjust a filter or ask MLN for help."}</p>
    {results.length > 0 && <ul className="silva-list">{results.map((choice) => <li key={choice.id}>
      <p className="silva-meta">{choice.category}{choice.specifications.capacitance !== undefined ? ` · ${choice.specifications.capacitance} µF documented capacitance` : ""}</p>
      <h2><a href={choice.href}>{choice.title}</a></h2>
      <div className="silva-actions">
        <a href={selectionHref(comparePath, [choice.id])}>Compare this item</a>
        <a href={selectionHref("/contact/", [choice.id])}>Ask about this item</a>
      </div>
    </li>)}</ul>}
    {results.length ? <SelectionActions ids={results.map((result) => result.id)} /> : <a className="silva-link" href="/contact/">Contact MLN</a>}
    <ShareActions title="MLN product finder" path={href} />
  </>;
}

export function ProductShortlist({ choices }: { choices: ProductChoice[] }) {
  const ready = useHydrated();
  const params = useSelectionParams();
  const validIds = choices.map((choice) => choice.id);
  const shortlist = useShortlist(validIds);
  const shared = params.has("items");
  const fromLink = productSelectionIds(params, new Set(validIds), shortlistLimit);
  const ids = shared ? fromLink.ids : shortlist.saved;
  const selected = displayChoices(choices, ids);
  return <>
    <p className="silva-notice">{shared ? "Shared selection. Save an item to add it to your shortlist." : "Your shortlist is stored in this browser."}</p>
    {shared && <p><a className="silva-link" href={shortlistPath}>View my shortlist</a></p>}
    {fromLink.adjusted && <p role="status">Some items from this link are unavailable.</p>}
    <p role="status" className="silva-announcer">{selected.length ? `${selected.length} ${selected.length === 1 ? "item" : "items"}` : shared ? "This link has no available products." : "Your shortlist is empty."}</p>
    {selected.length > 0 ? <>
      <ul className="silva-list">{selected.map((choice) => <li key={choice.id}>
        <p className="silva-meta">{choice.category}</p><h2><a href={choice.href}>{choice.title}</a></h2>
        {shared ? <ShortlistButton id={choice.id} title={choice.title} validIds={validIds} /> :
          <button type="button" className="silva-button" disabled={!ready} aria-label={`Remove ${choice.title}`} onClick={() => shortlist.toggle(choice.id)}>Remove</button>}
      </li>)}</ul>
      {ids.length > compareLimit && <p className="silva-meta">Compare opens the first {compareLimit} items. You can change the selection there.</p>}
      <SelectionActions ids={ids} shortlist />
      <div className="silva-actions">
        {!shared && <button type="button" className="silva-button" disabled={!ready} onClick={shortlist.clear}>Clear shortlist</button>}
        <ShareActions title="MLN product shortlist" path={selectionHref(shortlistPath, ids)} />
      </div>
    </> : <Link className="silva-link" href="/products/" prefetch={false}>Browse products</Link>}
  </>;
}
