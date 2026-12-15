"use client";

import { ApprovedImage } from "@/components/content/approved-image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  compareLimit, compareRows, comparisonHref, comparisonSummary, displayChoices, finderChoices,
  missingSpecification, productSelectionIds, selectionHref, shortlistLimit, summaryFact, type ProductChoice,
} from "@/lib/product-discovery";
import type { SelectionRule } from "@/lib/publication";
import { updateSelectionUrl, useHydrated, useSelectionParams, useShortlist } from "./browser-state";
import { ShareActions } from "./share-actions";
import { ShortlistButton } from "./shortlist-button";
import { toTitleCase } from "@/lib/typography";

const comparePath = "/products/compare/";
const shortlistPath = "/products/shortlist/";

function SelectionActions({ ids, shortlist = false }: { ids: string[]; shortlist?: boolean }) {
  return <div className="silva-actions silva-screen-only">
    {(shortlist || ids.length >= 2) && <a href={selectionHref(comparePath, ids.slice(0, compareLimit))}>Compare {shortlist ? "Saved Products" : "Matches"}</a>}
    <a href={selectionHref("/contact/", ids)}>Prepare an Inquiry</a>
  </div>;
}

export function ProductComparison({ choices, defaultIds }: { choices: ProductChoice[]; defaultIds: string[] }) {
  const ready = useHydrated();
  const params = useSelectionParams();
  const validIds = useMemo(() => choices.map((choice) => choice.id), [choices]);
  const validIdSet = useMemo(() => new Set(validIds), [validIds]);
  const validated = useMemo(() => productSelectionIds(params, validIdSet, compareLimit), [params, validIdSet]);
  const shortlist = useShortlist(validIds);
  const ids = useMemo(
    () => (params.get("items") === "" && params.getAll("items").length === 1 ? [] : validated.ids.length ? validated.ids : defaultIds),
    [defaultIds, params, validated.ids],
  );
  const compared = useMemo(() => displayChoices(choices, ids), [choices, ids]);
  const diffOnly = params.get("diff") === "1" && compared.length >= 2;
  const rows = useMemo(() => compareRows(compared), [compared]);
  const summary = useMemo(() => comparisonSummary(rows, compared.length), [rows, compared.length]);
  const visibleRows = useMemo(() => (diffOnly ? rows.filter((row) => row.differs) : rows), [diffOnly, rows]);
  const defaultsDiffer = ids.join(",") !== defaultIds.join(",");

  function syncUrl(nextIds: string[], nextDiff = diffOnly) {
    const nextParams = new URLSearchParams({ items: nextIds.join(",") });
    if (nextDiff && nextIds.length >= 2) nextParams.set("diff", "1");
    updateSelectionUrl(nextParams);
  }

  function toggle(id: string) {
    const next = ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id];
    syncUrl(next, next.length >= 2 ? diffOnly : false);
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
    <div className="silva-compare-toolbar silva-screen-only">
      <p className="silva-meta" role="status">
        {compared.length} of {compareLimit} selected · {summary.differingRows} specification {summary.differingRows === 1 ? "difference" : "differences"}
      </p>
      <div className="silva-actions">
        <button
          type="button"
          className="silva-button"
          aria-pressed={diffOnly}
          disabled={!ready || compared.length < 2}
          onClick={() => syncUrl(ids, !diffOnly)}
        >
          Show Differences Only
        </button>
        {shortlist.saved.length > 0 && (
          <button
            type="button"
            className="silva-button"
            disabled={!ready}
            onClick={() => syncUrl(shortlist.saved.slice(0, compareLimit), false)}
          >
            Load My Shortlist ({Math.min(shortlist.saved.length, compareLimit)})
          </button>
        )}
        {defaultsDiffer && (
          <button type="button" className="silva-button" disabled={!ready} onClick={() => syncUrl(defaultIds, false)}>
            Reset Defaults
          </button>
        )}
        {ids.length > 0 && (
          <button type="button" className="silva-button" disabled={!ready} onClick={() => syncUrl([], false)}>
            Clear All
          </button>
        )}
      </div>
    </div>
    {validated.adjusted && params.get("items") !== "" && <p className="silva-notice" role="status">Some selections are unavailable or exceed the comparison limit.</p>}
    {compared.length === 0 ? <div className="silva-panel" role="status">
      <p>Choose products or variants above to compare specifications side by side.</p>
      {defaultIds.length > 0 && <p className="silva-actions silva-screen-only">
        <button type="button" className="silva-button" disabled={!ready} onClick={() => syncUrl(defaultIds, false)}>Restore Default Comparison</button>
      </p>}
    </div> : <>
      <p className="silva-print-only">MLN Product Comparison · {compared.length} items · Confirm final specifications with MLN</p>
      <p className="silva-meta silva-screen-only">{compared.length} selected. Specifications come from the current showroom records; unconfirmed fields remain clearly marked.</p>
      {diffOnly && visibleRows.length === 0 ? (
        <div className="silva-notice" role="status">
          <p>All documented specification rows match across the current selections.</p>
          <p className="silva-actions silva-screen-only">
            <button type="button" className="silva-button" disabled={!ready} onClick={() => syncUrl(ids, false)}>Show All Rows</button>
          </p>
        </div>
      ) : null}
      <div className="silva-compare-grid">
        {compared.map((choice, itemIndex) => <article className="silva-compare-item" key={choice.id}>
          {choice.image && <div className="silva-compare-image"><ApprovedImage alt={choice.image.alt} src={choice.image.src} fill /></div>}
          <p className="silva-meta">{choice.category}</p>
          <h2><a href={choice.href}>{toTitleCase(choice.title)}</a></h2>
          <div className="silva-compare-mobile">
            <dl>{visibleRows.map((row) => <div key={row.id} data-diff={row.differs ? "true" : undefined}>
              <dt>{row.name}{row.differs ? <span className="silva-diff-badge">Differs</span> : null}</dt>
              <dd data-pending={row.values[itemIndex] === missingSpecification ? "true" : undefined}>{row.values[itemIndex]}</dd>
            </div>)}</dl>
          </div>
          <div className="silva-actions silva-screen-only">
            {choice.resourceIds.length > 0 && <a href={`${choice.href.split("#")[0]}#product-resources`}>View documents</a>}
            <a href={selectionHref("/contact/", [choice.id])}>Ask About This Item</a>
            <ShortlistButton id={choice.id} title={choice.title} validIds={validIds} />
            <button type="button" className="silva-button" disabled={!ready} aria-label={`Remove ${choice.title} from comparison`} onClick={() => toggle(choice.id)}>Remove</button>
          </div>
        </article>)}
      </div>
      {visibleRows.length > 0 && <div className="silva-compare-desktop silva-table-scroll" role="region" aria-label="Product specification comparison table" tabIndex={0}><table className="silva-table">
        <caption>{diffOnly ? "Differing specifications across selected items" : "Specifications by product or variant"}</caption>
        <thead><tr><th scope="col">Specification</th>{compared.map((item) => <th key={item.id} scope="col">{item.title}</th>)}</tr></thead>
        <tbody>{visibleRows.map((row) => <tr key={row.id} data-diff={row.differs ? "true" : undefined}>
          <th scope="row">{row.name}{row.differs ? <span className="silva-diff-badge">Differs</span> : null}</th>
          {row.values.map((value, index) => <td key={compared[index].id} data-pending={value === missingSpecification ? "true" : undefined}>{value}</td>)}
        </tr>)}</tbody>
      </table></div>}
      <p className="silva-notice">Confirm ratings, application and installation requirements with MLN before specifying equipment.</p>
      <div className="silva-actions silva-screen-only">
        <a href={selectionHref("/contact/", ids)}>Prepare an inquiry</a>
        <button className="silva-button" type="button" disabled={!ready} onClick={() => window.print()}>Print comparison</button>
        <ShareActions title="MLN product comparison" path={comparisonHref(ids, diffOnly)} />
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
  const [statusNote, setStatusNote] = useState("");
  const validIds = choices.map((choice) => choice.id);
  const shortlist = useShortlist(validIds);
  const shared = params.has("items");
  const fromLink = productSelectionIds(params, new Set(validIds), shortlistLimit);
  const ids = shared ? fromLink.ids : shortlist.saved;
  const selected = displayChoices(choices, ids);
  return <>
    <p className="silva-notice">{shared ? "Shared selection. Save items individually or save all into your browser shortlist." : "Your shortlist is stored in this browser."}</p>
    {shared && <p className="silva-screen-only"><a className="silva-link" href={shortlistPath}>View my shortlist ({shortlist.saved.length})</a></p>}
    {fromLink.adjusted && <p role="status">Some items from this link are unavailable.</p>}
    <p role="status" className="silva-announcer">{selected.length ? `${selected.length} ${selected.length === 1 ? "item" : "items"}` : shared ? "This link has no available products." : "Your shortlist is empty."}</p>
    {statusNote ? <p role="status" className="silva-meta silva-screen-only">{statusNote}</p> : null}
    {selected.length > 0 ? <>
      <p className="silva-print-only">MLN Product Shortlist · {selected.length} {selected.length === 1 ? "item" : "items"}</p>
      <ul className="silva-list">{selected.map((choice, index) => <li className="silva-shortlist-item" key={choice.id}>
        <div className="silva-shortlist-main">
          {choice.image && <div className="silva-shortlist-thumb"><ApprovedImage alt="" src={choice.image.src} fill sizes="5rem" /></div>}
          <div>
            <p className="silva-meta">{choice.category} · {summaryFact(choice)}</p>
            <h2><a href={choice.href}>{toTitleCase(choice.title)}</a></h2>
          </div>
        </div>
        <div className="silva-actions silva-screen-only">
          <a href={selectionHref(comparePath, [choice.id])}>Compare</a>
          <a href={selectionHref("/contact/", [choice.id])}>Ask about this item</a>
          {shared ? <ShortlistButton id={choice.id} title={choice.title} validIds={validIds} /> : <>
            <button type="button" className="silva-button" disabled={!ready || index === 0} aria-label={`Move ${choice.title} up`} onClick={() => { if (shortlist.move(choice.id, "up")) setStatusNote(`Moved ${choice.title} up.`); }}>Move up</button>
            <button type="button" className="silva-button" disabled={!ready || index === selected.length - 1} aria-label={`Move ${choice.title} down`} onClick={() => { if (shortlist.move(choice.id, "down")) setStatusNote(`Moved ${choice.title} down.`); }}>Move down</button>
            <button type="button" className="silva-button" disabled={!ready} aria-label={`Remove ${choice.title} from shortlist`} onClick={() => { shortlist.toggle(choice.id); setStatusNote(`Removed ${choice.title} from shortlist.`); }}>Remove</button>
          </>}
        </div>
      </li>)}</ul>
      {ids.length > compareLimit && <p className="silva-meta">Compare opens the first {compareLimit} items. You can change the selection there.</p>}
      <SelectionActions ids={ids} shortlist />
      <div className="silva-actions silva-screen-only">
        {shared && <button type="button" className="silva-button" disabled={!ready} onClick={() => {
          const added = shortlist.addMany(ids);
          setStatusNote(added ? `Saved ${added} new ${added === 1 ? "item" : "items"} to your browser shortlist.` : "All items in this shared link are already in your shortlist.");
        }}>Save all to my shortlist</button>}
        {!shared && <button type="button" className="silva-button" disabled={!ready} onClick={() => { shortlist.clear(); setStatusNote("Cleared shortlist."); }}>Clear shortlist</button>}
        <button className="silva-button" type="button" disabled={!ready} onClick={() => window.print()}>Print shortlist</button>
        <ShareActions title="MLN product shortlist" path={selectionHref(shortlistPath, ids)} />
      </div>
    </> : <div className="silva-panel">
      <p>{shared ? "None of the products in this link are currently published." : "Save products or variants from product pages or comparison to build a shortlist."}</p>
      <p className="silva-actions silva-screen-only">
        <Link className="silva-link" href="/products/" prefetch={false}>Browse products</Link>
        <Link className="silva-link" href="/products/compare/" prefetch={false}>Compare products</Link>
      </p>
    </div>}
  </>;
}
