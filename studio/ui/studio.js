import { button, createRow, displayNames, editor, field, make } from "/editor.js";

const main = document.querySelector("main");
const notice = document.querySelector("#notice");
const navigation = document.querySelector("#navigation");
const groups = {
  Home: { overview: "Dashboard" },
  Content: { products: "Products", services: "Services", bulletins: "News", resources: "Downloads", media: "Images & files", mediaLifecycle: "Media lifecycle" },
  Website: { company: "Company details", homepage: "Homepage", settings: "Site settings" },
  Review: { preview: "Preview website", publishing: "Review changes", releaseReadiness: "Release readiness" },
};
const moreTools = { synchronization: "Draft sync", diagnostics: "Checks", marketing: "Marketing", reports: "Reports",
  backup: "Backups", config: "Workstation setup", docs: "Guides" };
const allGroups = { ...groups, "More tools": moreTools };
const names = Object.assign({}, ...Object.values(allGroups));
const collectionKeys = ["products", "services", "bulletins", "resources"];
const selected = {};
const stateLabels = { ready: "Ready for review", draft: "Private draft", withdraw: "Remove after approval", archived: "Archived after approval", published: "Published",
  local: "Local revision recorded", "git-accepted": "Git accepted", "remote-building": "Remote build running", "remote-failed": "Remote build failed", deployed: "Deployed", "live-verified": "Live routes verified", publishing: "Interrupted approval can resume",
  quarantined: "Quarantined", restored: "Restored", partially_restored: "Partially restored", partial_failure: "Partial failure", rolled_back: "Rolled back", in_progress: "In progress", invalid_manifest: "Invalid manifest",
  ready_status: "Ready", blocked: "Blocked", attention: "Attention", manual_approval_required: "Manual approval required", pass: "Pass", warn: "Warning", block: "Blocked", manual: "Manual sign-off" };
let model;
let route = "overview";
let renderId = 0;
let saveTimer;
let notices;
let currentJob;
let savePromise;
let generation = 0;
let savedGeneration = 0;
let previewRoute = "/";
let previewPhone = false;

const dateTime = (value) => value ? new Date(value).toLocaleString() : "Unavailable";
const bytes = (value) => Number.isFinite(value) ? `${(value / 1024 ** 2).toFixed(2)} MB` : "Unknown size";
const badge = (value) => make("span", { class: "badge", "data-state": value }, stateLabels[value] || value);
const actions = (...items) => make("div", { class: "actions" }, items);
const panel = (...items) => make("section", { class: "panel" }, items);
const heading = (title, summary, ...controls) => make("div", { class: "heading" }, make("div", {}, make("h1", {}, title), summary ? make("p", { class: "subtle" }, summary) : null), controls.length ? actions(...controls) : null);
const grid = (...items) => make("div", { class: "grid columns" }, items);
const link = (name, target, style = "") => make("a", { class: `button ${style}`, href: target }, name);
const detail = (title, ...children) => make("details", { class: "disclosure" }, make("summary", {}, title), ...children);
const output = (value) => make("pre", {}, typeof value === "string" ? value : JSON.stringify(value, null, 2));
const jobLabel = (operation) => ({ "draft-preview": "Building your local draft preview", "approved-preview": "Building your local approved-content preview" })[operation] || `${operation.replaceAll("-", " ")} is running`;
const jobState = () => make("p", { role: "status", class: "form-note", "data-job-state": true }, currentJob ? `${jobLabel(currentJob.operation)}…` : "");
const human = (key) => key.replace(/([A-Z])/g, " $1").toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
const orderedRecords = (section) => model.content[section].map((item, index) => ({ item, index }))
  .sort((left, right) => (section === "bulletins" ? Number(Boolean(right.item.featured)) - Number(Boolean(left.item.featured)) : 0) ||
    Number(left.item.order ?? 0) - Number(right.item.order ?? 0) || left.index - right.index)
  .map(({ item }) => item);

async function api(path, data, file = false) {
  const response = await fetch(`/api/${path}${file ? "?download=ticket" : ""}`, data === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    const error = new Error(result.error || `Studio request failed (${response.status}).`);
    if (response.status === 404 && result.error === "That Studio address is unavailable.") {
      error.code = "STUDIO_SERVER_MISMATCH";
      error.message = "This Studio tab is newer than its running server. Stop the old Studio terminal, relaunch Studio from the MLN folder, and open the new tab from the launcher.";
    }
    throw error;
  }
  if (!file) return response.json();
  const { download } = await response.json();
  const anchor = make("a", { href: download, download: true });
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
}

function message(text, error = false) {
  clearTimeout(notices);
  notice.textContent = text;
  notice.classList.toggle("error", error);
  notice.hidden = false;
  notices = setTimeout(() => { notice.hidden = true; }, error ? 10000 : 5000);
}

async function run(callback) {
  try { return await callback(); } catch (error) { message(error.message, true); return undefined; }
}

function confirmText(expected, description = `Enter ${expected} to continue.`) {
  return new Promise((resolve) => {
    const input = make("input", { autocomplete: "off", required: true });
    const dialog = make("dialog", { class: "panel", "aria-labelledby": "confirm-heading" });
    const form = make("form", { method: "dialog", onsubmit: (event) => { event.preventDefault(); dialog.close(input.value); } },
      make("h2", { id: "confirm-heading" }, "Confirm this operation"),
      make("p", {}, description), field("Confirmation", input),
      actions(make("button", { class: "button primary", type: "submit" }, "Confirm"), button("Cancel", () => dialog.close(""))));
    dialog.append(form);
    dialog.addEventListener("close", () => { resolve(dialog.returnValue === expected ? expected : null); dialog.remove(); }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  });
}

function refreshSaveNote(text) {
  for (const element of document.querySelectorAll("[data-save-state]")) element.textContent = text;
}

function changed(key) {
  const remainsReady = Boolean(key && model.decisions[key] === "ready");
  if (key && !["draft", "ready"].includes(model.decisions[key])) {
    model.decisions[key] = "draft";
    const selector = document.getElementById("publication-choice");
    if (selector) selector.value = "draft";
    if (key.includes("/")) {
      const label = document.querySelector('.record-button[aria-current="true"] .small');
      if (label) label.textContent = stateLabels.draft;
    }
  }
  generation++;
  refreshSaveNote(remainsReady ? "Unsaved edits · still Ready for review" : "Unsaved changes");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => run(save), 900);
}

async function save() {
  clearTimeout(saveTimer);
  if (savePromise) await savePromise;
  if (generation === savedGeneration) return model;
  const current = generation;
  refreshSaveNote("Saving draft…");
  savePromise = api("draft", { revision: model.revision, content: model.content, decisions: model.decisions });
  try {
    const saved = await savePromise;
    if (generation === current) model = saved;
    else Object.assign(model, { revision: saved.revision, savedAt: saved.savedAt });
    savedGeneration = current;
    refreshSaveNote(`Saved locally ${dateTime(saved.savedAt)}`);
    return model;
  } catch (error) {
    refreshSaveNote("Draft save failed. Your edits are still open here.");
    throw error;
  } finally { savePromise = undefined; }
}

async function start(operation, args = {}) {
  await save();
  currentJob = await api("jobs", { operation, args });
  updateJobStatus();
  message(["draft-preview", "approved-preview"].includes(operation) ? "Building the local preview. Wait for the website to appear below." : `${operation.replaceAll("-", " ")} started.`);
  setTimeout(poll, 350);
}

function updateJobStatus() {
  for (const element of document.querySelectorAll("[data-job-state]")) {
    element.replaceChildren();
    if (!currentJob) continue;
    element.append(`${jobLabel(currentJob.operation)}… `);
    if (currentJob.log) element.append(currentJob.log.trim().split("\n").at(-1), " ");
    if (currentJob.cancelable) element.append(button(["draft-preview", "approved-preview"].includes(currentJob.operation) ? "Cancel preview build" : "Cancel operation", () => run(() => api("jobs/cancel", { id: currentJob.id }))));
  }
}

async function poll() {
  const previous = currentJob;
  const result = await run(() => api("jobs"));
  if (!result) return;
  currentJob = result.current;
  updateJobStatus();
  if (currentJob) { setTimeout(poll, 900); return; }
  if (!previous) return;
  const ended = result.outcomes.find((item) => item.id === previous.id);
  if (ended) {
    const summary = ended.operation === "apply-local" && ended.state === "succeeded"
      ? `Applied ${ended.result?.applied ?? 0} ready change(s) to src/content/approved.json. Refresh localhost:3000 to see them.`
      : ended.state === "succeeded" && ["draft-preview", "approved-preview"].includes(ended.operation)
        ? "Your local preview is ready below." : `${ended.operation.replaceAll("-", " ")} ${ended.state}.`;
    message(ended.error || summary, ended.state === "failed");
  }
  if (["approve-release", "sync-drafts", "apply-local"].includes(previous.operation) && generation === savedGeneration) model = await api("draft");
  if (![...collectionKeys, "company", "homepage", "settings", "mediaLifecycle"].includes(route)) await show(false);
}

function libraryChoices(media) {
  const lists = collectionKeys.map((key) => make("datalist", { id: `choices-${key}` }, model.content[key].map((item) => make("option", { value: item.id }, item.name || item.title || item.id))));
  lists.push(make("datalist", { id: "choices-media" }, media.map((item) => make("option", { value: item.src || item.id }, item.alt || item.name || item.src || item.id))));
  return lists;
}

function productPreview(product, media) {
  let view = "card";
  let selectedGallery = 0;
  const surface = make("div", { class: "live-product-surface" });
  const destination = make("div", { class: "live-preview-behavior" });
  const cardTab = button("Product card", () => { view = "card"; render(); });
  const pageTab = button("Product page", () => { view = "page"; render(); });
  cardTab.setAttribute("aria-pressed", "true");
  pageTab.setAttribute("aria-pressed", "false");

  function imageUrl(src) {
    if (!src) return undefined;
    const item = media.find((asset) => asset.src === src || asset.id === src ||
      Object.values(asset.variants ?? {}).some((variant) => variant.src === src));
    return item?.visibility === "private"
      ? `/api/media-file?id=${encodeURIComponent(item.id)}&variant=small`
      : `/api/media-file?src=${encodeURIComponent(src)}`;
  }

  function image(src, alt, className) {
    const url = imageUrl(src);
    return url ? make("img", { class: className, src: url, alt: alt || "", loading: "lazy" })
      : make("div", { class: `${className} live-product-image-empty` }, "Product image preview");
  }

  function card() {
    const variants = Array.isArray(product.variants) ? product.variants : [];
    const content = make("div", { class: "live-product-card" },
      image(product.image?.src, product.image?.alt, "live-product-card-image"),
      make("div", { class: "live-product-card-copy" },
        product.spotlight ? make("span", { class: "live-product-badge" }, "Spotlight product") : null,
        make("p", { class: "live-product-eyebrow" }, product.category || "Product category"),
        make("h3", {}, product.name || "Product name"),
        make("p", { class: "live-product-description" }, product.shortDescription || "Product description"),
        product.priceLabel ? make("p", { class: "live-product-price" }, product.priceLabel) : null,
        variants.length ? make("ul", { class: "live-product-variants" }, variants.map((item) => make("li", {}, item.name || "Product variant"))) : null,
        make("span", { class: "live-product-action" }, "View product information")));
    return content;
  }

  function page() {
    const variants = Array.isArray(product.variants) ? product.variants : [];
    const gallery = [product.image, ...(Array.isArray(product.gallery) ? product.gallery : [])].filter((item) => item?.src);
    if (selectedGallery >= gallery.length) selectedGallery = 0;
    const specLabels = { capacitance: ["Capacitance", "µF"], ratedVoltage: ["Rated voltage", "V"], frequency: ["Frequency", "Hz"],
      tolerance: ["Capacitance tolerance", "%"], phase: ["Phase", ""], packCount: ["Pack size", "capsules"] };
    const facts = [
      ...Object.entries(product.specifications ?? {}).filter(([, value]) => value !== "" && value !== undefined)
        .map(([key, value]) => [specLabels[key]?.[0] || key, `${value}${specLabels[key]?.[1] ? ` ${specLabels[key][1]}` : ""}`]),
      ...(Array.isArray(product.additionalSpecifications) ? product.additionalSpecifications.map((item) => [item.label, item.value]) : []),
      ["Approved applications", product.applications?.join(", ") || "Awaiting MLN confirmation"],
    ];
    const linkedResources = (product.resourceIds ?? []).map((id) => model.content.resources.find((item) => item.id === id)?.title || id);
    const activeImage = gallery[selectedGallery];
    const thumbnails = gallery.length > 1 ? make("div", { class: "live-product-gallery-thumbs" }, gallery.map((item, index) =>
      make("button", { type: "button", "aria-pressed": String(index === selectedGallery), "aria-label": `Show product image ${index + 1}`,
        onclick: () => { selectedGallery = index; render(); } }, image(item.src, item.alt, "live-product-gallery-thumb")))) : null;
    return make("div", { class: "live-product-page" },
      make("header", { class: "live-product-page-hero" },
        make("p", { class: "live-product-eyebrow" }, product.isPlaceholder ? "Product information placeholder" : product.category || "Product category"),
        make("h3", {}, product.name || "Product name"),
        make("p", {}, product.shortDescription || "Product description")),
      make("div", { class: "live-product-page-main" },
        make("div", { class: "live-product-gallery" },
          activeImage ? image(activeImage.src, activeImage.alt, "live-product-gallery-image") : image(undefined, "", "live-product-gallery-image"), thumbnails),
        make("div", { class: "live-product-detail-copy" },
          make("p", { class: "live-product-eyebrow" }, product.category || "Product category"),
          make("h4", {}, product.name || "Product name"),
          make("p", {}, product.shortDescription || "Product description"),
          product.priceLabel ? make("p", { class: "live-product-price" }, product.priceLabel) : null,
          variants.length ? make("section", {}, make("h5", {}, product.variantLabel || "Product variants"),
            variants.map((item) => make("article", { class: "live-product-variant-card" }, make("strong", {}, item.name || "Product variant"),
              Object.entries(item.specifications ?? {}).filter(([, value]) => value !== "" && value !== undefined).map(([key, value]) =>
                make("span", {}, `${specLabels[key]?.[0] || key}: ${value}${specLabels[key]?.[1] ? ` ${specLabels[key][1]}` : ""}`)),
              make("span", { class: "live-product-variant-action" }, "Ask about this variant")))) : null,
          product.isPlaceholder ? make("p", { class: "live-product-pending" }, "Product details pending approval.") :
            (product.body || "Product details will appear here.").split(/\n\s*\n/).map((paragraph) => make("p", {}, paragraph)),
          make("div", { class: "live-product-page-actions" },
            make("span", { class: "live-product-action secondary" }, "Back to Products"),
            make("span", { class: "live-product-action" }, "Ask about this product")))),
      make("section", { class: "live-product-facts" }, make("h4", {}, "Documented specifications"),
        facts.map(([label, value]) => make("div", { class: "live-product-fact" }, make("strong", {}, label || "Specification"), make("span", {}, String(value))))),
      make("section", { class: "live-product-resources" }, make("h4", {}, "Product resources"),
        linkedResources.length ? make("ul", {}, linkedResources.map((name) => make("li", {}, name))) :
          make("p", {}, "Approved documents for this product are pending.")));
  }

  function render() {
    cardTab.setAttribute("aria-pressed", String(view === "card"));
    pageTab.setAttribute("aria-pressed", String(view === "page"));
    surface.replaceChildren(view === "card" ? card() : page());
    const productPath = `/products/${product.slug || "product-address"}/`;
    destination.replaceChildren(...(view === "card"
      ? [make("strong", {}, "Fixed product button"), make("span", {}, "View product information"),
        make("span", {}, "Opens"), make("code", {}, productPath),
        make("p", { class: "small" }, "This route note is for Studio only; the website card shows the button.")]
      : [make("strong", {}, "Fixed product page buttons"),
        make("span", {}, "Back to Products → /products/"),
        make("span", {}, "Ask about this product → /contact/")]));
  }

  render();
  const logoPath = imageUrl("/images/mln-mark-transparent.webp");
  const element = make("aside", { class: "panel product-live-preview", "aria-label": "Private website preview" },
    make("div", { class: "product-live-preview-heading" },
      make("div", {}, make("h3", {}, "Website preview"),
        make("p", { class: "small" }, "Your current edits, shown in MLN’s public website style.")),
      make("span", { class: "live-preview-private" }, "Private draft")),
    make("p", { class: "live-preview-explainer" }, "Updates as you type. This preview does not change the public website."),
    make("div", { class: "live-preview-tabs", role: "group", "aria-label": "Website preview" }, cardTab, pageTab),
    make("div", { class: "live-website-frame", "data-theme": "dark" },
      make("header", { class: "live-website-header" },
        logoPath ? make("img", { class: "live-website-mark", src: logoPath, alt: "", loading: "lazy" }) :
          make("span", { class: "live-website-mark live-website-mark-fallback", "aria-hidden": "true" }, "M"),
        make("span", { class: "live-website-name" }, "Modern Life Network Incorporated"),
        make("span", { class: "live-website-current" }, "Products")),
      make("div", { class: "live-website-context" },
        make("span", {}, "MODERN LIFE NETWORK"),
        make("strong", {}, "Products")),
      surface),
    destination);
  return { element, update: render };
}

function engine(key, value, schema, title, deleteAction, media = []) {
  const section = key.includes("/") ? key.split("/")[0] : undefined;
  const id = key.includes("/") ? key.split("/")[1] : undefined;
  const hasPublicVersion = Boolean(section && model.base[section].some((item) => item.id === id));
  const status = model.decisions[key] || (section && !hasPublicVersion ? "draft" : "published");
  const options = section
    ? hasPublicVersion ? ["published", "draft", "ready", "withdraw", "archived"] : ["draft", "ready"]
    : ["published", "draft", "ready"];
  const choiceLabels = { published: "Keep current website version", draft: "Keep as private draft", ready: "Ready for review",
    withdraw: "Remove from website after approval", archived: "Archive after approval" };
  const choice = make("select", { id: "publication-choice", onchange: (event) => run(async () => {
    const next = event.target.value;
    if (["withdraw", "archived"].includes(next) && !(await confirmText(next === "withdraw" ? "WITHDRAW" : "ARCHIVE"))) { event.target.value = status; return; }
    if (next === "published") delete model.decisions[key];
    else model.decisions[key] = next;
    changed();
    await save();
  }) }, options.map((option) => make("option", { value: option, selected: option === status }, choiceLabels[option])));
  const live = schema === "products" ? productPreview(value, media) : null;
  const placement = collectionKeys.includes(schema) ? recordPlacement(value, schema, key, () => live?.update()) : null;
  const contentEditor = editor(value, schema, { change: () => { changed(key); live?.update(); }, media,
    categories: collectionKeys.includes(schema) ? [...new Set(model.content[schema].map((item) => item.category).filter(Boolean))] : [],
    existingSlugs: collectionKeys.includes(schema) ? model.content[schema].filter((item) => item.id !== value.id).map((item) => item.slug) : [] });
  const saveNote = make("p", { class: "form-note", role: "status", "data-save-state": true }, model.savedAt ? `Saved locally ${dateTime(model.savedAt)}` : "Edits autosave to this workstation.");
  const saveActions = actions(button("Save draft", () => run(async () => { await save(); message("Draft saved locally."); }), "primary"), link("Preview website", "#preview"),
    deleteAction ? button("Delete record", () => run(deleteAction), "danger") : null);
  const guidance = make("p", { class: "hint" }, schema === "products"
    ? "Product buttons always say “View product information” and open that product’s detail page. These settings are fixed."
    : "Only records marked Ready for review are included when you apply an update to localhost:3000. Public publishing has a separate approval step.");
  return panel(make("h2", {}, title), field("Review status", choice),
    make("p", { class: "small review-status-help" }, "Edits autosave on this workstation. New records start private; choose Ready for review when complete. An item already marked Ready stays ready as you edit."), placement,
    live ? make("div", { class: "product-edit-layout" }, make("div", { class: "product-edit-fields" }, guidance,
      make("div", { class: "section-space" }, contentEditor), saveNote, saveActions), live.element) :
      [guidance, make("div", { class: "section-space" }, contentEditor), saveNote, saveActions]);
}

async function moveRecord(section, id, direction) {
  const records = orderedRecords(section);
  const index = records.findIndex((item) => item.id === id);
  const targetIndex = index + direction;
  if (index < 0 || targetIndex < 0 || targetIndex >= records.length) return;
  if (section === "bulletins" && Boolean(records[index].featured) !== Boolean(records[targetIndex].featured)) return;

  [records[index], records[targetIndex]] = [records[targetIndex], records[index]];
  for (const [position, item] of records.entries()) {
    const nextOrder = (position + 1) * 10;
    if (item.order !== nextOrder) {
      item.order = nextOrder;
      changed(`${section}/${item.id}`);
    }
  }
  model.content[section] = records;
  await save();
  await show(false);
  const item = records.find((record) => record.id === id);
  message(`Moved “${item.name || item.id}” ${direction < 0 ? "up" : "down"}. The affected order is saved privately.`);
}

function recordPlacement(record, section, key, updatePreview) {
  const records = orderedRecords(section);
  const index = records.findIndex((item) => item.id === record.id);
  const moveUp = make("button", { class: "button", type: "button", disabled: index <= 0 ||
    (section === "bulletins" && Boolean(records[index - 1].featured) !== Boolean(record.featured)),
    "aria-label": `Move ${record.title || record.name || "record"} up in the ${displayNames[section]} list`,
    onclick: () => run(() => moveRecord(section, record.id, -1)) }, "↑ Move up");
  const moveDown = make("button", { class: "button", type: "button", disabled: index < 0 || index >= records.length - 1 ||
    (section === "bulletins" && Boolean(records[index + 1].featured) !== Boolean(record.featured)),
    "aria-label": `Move ${record.title || record.name || "record"} down in the ${displayNames[section]} list`,
    onclick: () => run(() => moveRecord(section, record.id, 1)) }, "↓ Move down");
  const spotlight = make("input", { type: "checkbox", checked: Boolean(record.spotlight),
    "aria-label": "Pin this product to the homepage showcase",
    onchange: (event) => run(async () => {
      record.spotlight = event.target.checked;
      changed(key);
      updatePreview?.();
      await save();
      message(record.spotlight ? "Pinned to the homepage showcase. Saved privately." :
        "Unpinned from the homepage showcase. Its Products page order is unchanged.");
    }) });
  return make("section", { class: "product-placement", "aria-label": `${displayNames[section]} list position` },
    make("div", {}, make("strong", {}, `Position in ${displayNames[section]}`),
      make("p", { class: "small" }, `Item ${index + 1} of ${records.length}. Move it up or down in the list.`),
      make("p", { class: "small" }, section === "bulletins" ? "Featured news stays first; use Move up or Move down within its group." : "This changes the list order after you apply the update.")),
    make("div", { class: "product-placement-controls" },
      actions(moveUp, moveDown),
      section === "products" ? make("label", { class: "field toggle product-spotlight-pin" }, spotlight, "Pin to homepage showcase") : null));
}

async function workspaceContent(sections) {
  const key = selected[route] || sections[0];
  const library = await api("library");
  const media = [...library.managed, ...library.existing];
  return [heading(names[route], "Update your website details. Changes stay private until they are reviewed."), libraryChoices(media),
    make("div", { class: "editor-grid" }, panel(make("h2", {}, "Sections"), sections.map((section) => make("button", {
      class: "record-button", type: "button", "aria-current": section === key ? "true" : undefined,
      onclick: () => run(async () => { await save(); selected[route] = section; await show(false); }),
    }, displayNames[section]))), engine(key, model.content[key], key, displayNames[key], undefined, media))];
}

function newId(section, prefix) {
  const existing = new Set(model.content[section].map((item) => item.id));
  let number = 1;
  while (existing.has(`${prefix}-${number}`)) number++;
  return `${prefix}-${number}`;
}

async function collection(section) {
  const records = orderedRecords(section);
  const title = displayNames[section];
  const record = records.find((item) => item.id === selected[section]) || records[0];
  const library = await api("library");
  const media = [...library.managed, ...library.existing];
  async function add(copy) {
    await save();
    const id = newId(section, copy?.id ? `${copy.id.slice(0, 60)}-copy` : `new-${section.slice(0, -1)}`);
    const item = copy ? { ...structuredClone(copy), id, slug: id } : createRow(section, id);
    if (section === "products") {
      item.cta = { label: "View product information", href: `/products/${item.slug}` };
    }
    item.order = Math.max(0, ...model.content[section].map((record) => Number(record.order ?? 0))) + 10;
    model.content[section].push(item);
    model.decisions[`${section}/${id}`] = "draft";
    selected[section] = id;
    changed();
    await save();
    await show(false);
    main.querySelector("[name=name], [name=title]")?.focus();
    message("New record saved privately. Fill in its details, then choose Ready for review when it is complete.");
  }
  async function remove() {
    await save();
    const label = record.title || record.name || record.id;
    const key = `${section}/${record.id}`;
    const publicRecord = model.base[section].some((item) => item.id === record.id);
    const description = publicRecord
      ? `Remove “${label}” from the draft? It will be marked for withdrawal; the live website changes only after a separate reviewed release is published.`
      : `Remove “${label}” from this workstation’s private draft? Any uploaded media remains in the Media library.`;
    if (await confirmText("DELETE", description) !== "DELETE") return;

    const rows = model.content[section];
    const originalIndex = rows.findIndex((item) => item.id === record.id);
    const previousDecision = model.decisions[key];
    model.content[section] = rows.filter((item) => item.id !== record.id);
    if (publicRecord) model.decisions[key] = "withdraw";
    else delete model.decisions[key];
    selected[section] = model.content[section][0]?.id;
    changed();
    try {
      await save();
    } catch (error) {
      model.content[section].splice(originalIndex, 0, record);
      if (previousDecision === undefined) delete model.decisions[key];
      else model.decisions[key] = previousDecision;
      selected[section] = record.id;
      changed();
      await show(false);
      throw error;
    }
    await show(false);
    message(publicRecord
      ? `“${label}” is marked for withdrawal. Public removal requires release approval.`
      : `“${label}” was removed from the private draft. Uploaded media was kept.`);
  }
  return [heading(title, "Choose a record or create one. Changes stay private until reviewed.", button("New record", () => run(() => add()), "primary"),
    record ? button("Duplicate record", () => run(() => add(record))) : null), libraryChoices([...library.managed, ...library.existing]),
    make("div", { class: "editor-grid" }, panel(make("h2", {}, "Records"), records.length ? records.map((item) => make("button", { class: "record-button", type: "button",
      "aria-current": item === record ? "true" : undefined, onclick: () => run(async () => { await save(); selected[section] = item.id; await show(false); }) },
    item.title || item.name || item.id, make("span", { class: "small" }, stateLabels[model.decisions[`${section}/${item.id}`] || "published"]))) : make("p", { class: "small" }, "No records yet.")),
    record ? engine(`${section}/${record.id}`, record, section, record.title || record.name || record.id,
      ["products", "services", "bulletins"].includes(section) ? remove : undefined, media) : panel(make("h2", {}, "No selection"), "Create a record to start editing."))];
}

async function overview() {
  const [{ outcomes }, releases] = await Promise.all([api("jobs"), api("releases")]);
  const reviewCount = Object.values(model.decisions).filter((choice) => ["ready", "withdraw", "archived"].includes(choice)).length;
  const countText = `${reviewCount} ${reviewCount === 1 ? "item" : "items"} marked for review`;
  return [heading("Dashboard", "A simple routine: edit your content, preview the website, then review your changes.", link("Preview website", "#preview", "primary")),
    make("div", { class: "grid steps" },
      panel(make("h2", {}, "1. Edit content"), make("p", { class: "small" }, "Update products, services, news, or downloads. Changes save privately on this workstation."),
        actions(link("Products", "#products"), link("Services", "#services"), link("News", "#bulletins"))),
      panel(make("h2", {}, "2. Preview the website"), make("p", { class: "small" }, "Check how your draft looks before anyone approves it."), link("Open preview", "#preview")),
      panel(make("h2", {}, "3. Review changes"), make("p", { class: "small" }, `${countText}. Editing alone never changes the public website.`),
        actions(link("Review changes", "#publishing"), link("Release readiness", "#releaseReadiness")))),
    make("details", { class: "disclosure section-space" }, make("summary", {}, "Show content counts and recent activity"),
      make("div", { class: "grid columns section-space" },
        panel(make("h2", {}, "Content counts"), make("div", { class: "grid metrics" }, collectionKeys.map((key) => make("div", { class: "metric" },
          make("strong", {}, String(model.content[key].length)), make("a", { href: `#${key}` }, names[key]))))),
        panel(make("h2", {}, "Recent activity"), releases[0] ? make("p", {}, "Latest update: ", badge(releases[0].state)) : make("p", { class: "small" }, "No website update has been prepared."),
          outcomes[0] ? make("p", { class: "small" }, `${outcomes[0].operation.replaceAll("-", " ")} · ${outcomes[0].state}`) : make("p", { class: "small" }, "No recent activity."))))];
}

async function preview() {
  const choices = [["/", "Home page"], ["/about/", "About page"], ["/products/", "Products page"], ["/services/", "Services page"],
    ["/bulletin/", "News page"], ["/contact/", "Contact page"], ["/resources/", "Downloads page"], ["/search/", "Search page"],
    ...model.content.products.map((item) => [`/products/${item.slug}/`, `Product: ${item.name || item.slug}`]),
    ...model.content.bulletins.map((item) => [`/bulletin/${item.slug}/`, `News: ${item.title || item.slug}`]),
    ...model.content.resources.map((item) => [`/resources/${item.slug}/`, `Download: ${item.title || item.slug}`])];
  if (!choices.some(([path]) => path === previewRoute)) previewRoute = "/";
  const select = make("select", { onchange: (event) => { previewRoute = event.target.value; run(() => show(false)); } },
    choices.map(([path, label]) => make("option", { value: path, selected: path === previewRoute }, label)));
  const frame = await api(`preview?path=${encodeURIComponent(previewRoute)}`).catch(() => null);
  const draftButton = button("Preview my changes", () => run(() => start("draft-preview")), "primary");
  const approvedButton = button("Preview local approved content", () => run(() => start("approved-preview")));
  draftButton.disabled = approvedButton.disabled = Boolean(currentJob);
  return [heading("Preview website", "Build the MLN website from files on this computer and see your Studio edits privately."),
    panel(make("h2", {}, "1. Build a private preview"),
      make("p", {}, "Click Preview my changes and wait for the build to finish. Studio uses this computer's website files and opens the result locally on 127.0.0.1. This does not publish anything."),
      actions(draftButton, approvedButton),
      make("p", { class: "small section-space" }, "The second button uses the approved content file on this computer. Neither preview connects to Vercel."), jobState(),
      frame ? make("div", { class: "section-space" }, make("h2", {}, "2. Explore the preview"),
        make("div", { class: "fields" }, field("Page to view", select), field("Screen size", make("select", { onchange: (event) => { previewPhone = event.target.value === "phone"; document.querySelector("iframe")?.classList.toggle("phone", previewPhone); } },
          make("option", { value: "desktop", selected: !previewPhone }, "Desktop"), make("option", { value: "phone", selected: previewPhone }, "Mobile")))),
        make("p", { class: "small section-space" }, "This preview is a snapshot. After more edits, click Preview my changes again to refresh it."),
        make("a", { class: "button", href: frame.url, target: "_blank", rel: "noopener noreferrer" }, "Open local preview in a new tab"),
        make("iframe", { src: frame.url, title: "Private showroom preview", class: `preview-frame${previewPhone ? " phone" : ""}`, referrerpolicy: "no-referrer" }),
        make("div", { class: "section-space" }, button("Close preview", () => run(() => start("close-preview"))))) :
        make("p", { class: "hint section-space" }, currentJob?.operation?.endsWith("-preview") ? "Building the preview now. This may take a little while." : "No preview is open yet. Click Preview my changes above to begin."))];
}

async function publishing() {
  const [releases, settings, schedules, history, readiness, localReadiness] = await Promise.all([api("releases"), api("config"), api("schedules"), api("history"), api("release-readiness"), api("local-readiness")]);
  const draftsToReview = collectionKeys.flatMap((section) => model.content[section]
    .filter((item) => model.decisions[`${section}/${item.id}`] === "draft")
    .map((item) => make("li", {}, make("a", { href: `#${section}`, onclick: () => { selected[section] = item.id; } },
      `${item.title || item.name || item.id} · ${names[section]}`))));
  const localChangeItems = localReadiness.changes.map((change) => {
    const item = change.id ? model.content[change.section]?.find((record) => record.id === change.id) : undefined;
    const label = item?.title || item?.name || change.id || names[change.section] || change.section;
    return make("li", {}, `${change.action}: ${label}`,
      change.section === "bulletins" && item && change.action !== "withdrawn"
        ? make("p", { class: "small" }, `Summary: ${item.shortDescription || "(empty)"} · Image: ${item.image?.src || "none attached"}`)
        : null);
  });
  const localValidationErrors = (localReadiness.validationError || "").split("\n").filter(Boolean);
  const confirmJob = (name, command, id) => button(name, () => run(async () => { const confirmation = await confirmText(`${command} ${id}`); if (confirmation) await start(command === "PUBLISH" ? "approve-release" : "deploy", { id, confirmation }); }));
  const prepare = (restoreId) => run(() => start("prepare-release", { restoreId, slugConfirmation: document.querySelector("#slug-consent").checked ? "CHANGE PUBLIC URLS" : "" }));
  const applyLocal = button("Apply ready changes to localhost:3000", () => run(async () => {
    const selectedChanges = localReadiness.changes.map((change) => {
      const item = change.id ? model.content[change.section]?.find((record) => record.id === change.id) : undefined;
      return `${change.action}: ${item?.title || item?.name || change.id || names[change.section] || change.section}`;
    }).join("; ");
    const confirmation = await confirmText("APPLY LOCAL WEBSITE",
      `This will apply ${localReadiness.changeCount} ready change(s) to the local website: ${selectedChanges}. A backup will be saved in .atlas. Nothing is sent online.`);
    if (confirmation) await start("apply-local", { confirmation });
  }), "primary");
  applyLocal.disabled = !localReadiness.canApply || Boolean(currentJob);
  const blockers = [];
  if (readiness.baseState !== "matching") blockers.push(readiness.baseState === "different"
    ? "The draft's approved source differs from the selected Git release base. Your draft is safe. An authorized operator must review the current approved content and record or select a matching committed release base."
    : "The selected Git release base is unavailable or has changed. An authorized operator must select a verified committed base.");
  if (!readiness.originReady) blockers.push("The approved HTTPS .com website address has not been configured for releases.");
  if (!readiness.readyCount) blockers.push("Mark at least one changed item Ready for review before preparing an update.");
  const prepareButton = button("Prepare changes for review", () => prepare(undefined), "primary");
  prepareButton.disabled = !readiness.canPrepare;
  return [heading("Review changes", "Prepare a website update and check it before approval. Editing alone never changes the public website."),
    panel(make("h2", {}, "Choose what is ready"),
      make("p", {}, "Open an edited record and set Review status to “Ready for review.” The selector is directly below the record name."),
      draftsToReview.length ? make("ul", { class: "text-list" }, draftsToReview) : make("p", { class: "small" }, "No content records are currently marked as private drafts.")),
    panel(make("h2", {}, "Update this computer's website"),
      make("p", {}, "This applies only items marked Ready for review to the local source file. Your localhost:3000 site will refresh from that file. Studio saves a backup first; nothing is sent online."),
      currentJob ? make("p", { class: "hint" }, "Wait for the current Studio operation to finish before applying changes.") :
      !localReadiness.baseMatches ? make("p", { class: "hint" }, "The local approved-content file changed after this draft began. Refresh or reconcile the draft before applying changes.") :
      localValidationErrors.length ? make("div", { class: "validation-errors", role: "alert" },
        make("strong", {}, "Complete these fields before applying:"), localValidationErrors.map((error) => make("p", {}, error))) :
        localReadiness.changeCount ? make("p", { class: "small" }, `${localReadiness.changeCount} ready ${localReadiness.changeCount === 1 ? "change" : "changes"} will be applied.`) :
          make("p", { class: "small" }, "No ready changes to apply yet. Mark an edited item Ready for review first."),
      localChangeItems.length ? make("ul", { class: "text-list" }, localChangeItems) : null,
      actions(applyLocal)),
    blockers.length ? panel(make("h2", {}, "Before you can prepare an update"), make("ul", { class: "text-list" }, blockers.map((item) => make("li", {}, item))),
      !readiness.originReady ? link("Open workstation setup", "#config") : null) : null,
    panel(make("h2", {}, "Prepare an update"), make("p", {}, "Studio will run checks and show you what would change. This step does not publish anything."),
      detail("Advanced release details", make("p", { class: "small" }, `Base ${settings.releaseRef} · ${settings.siteOrigin} · mode ${settings.deploymentMode}`)),
      make("label", { class: "toggle" }, make("input", { type: "checkbox", id: "slug-consent" }), " I checked links that may be affected by renamed pages"),
      actions(prepareButton), jobState()),
    make("section", { class: "panel section-space" }, make("h2", {}, "Review history"), releases.length ? releases.map((release) => {
      const ready = release.state === "ready" || release.state === "publishing";
      const deployable = release.revision && settings.deploymentMode !== "disabled";
      const plannedTime = make("input", { type: "datetime-local", required: true });
      return make("article", { class: "section-space" }, make("h3", {}, release.id, " ", badge(release.state)), make("p", { class: "small" }, `${dateTime(release.createdAt)} · ${release.revision || release.base}`),
        release.error ? output(release.error) : null, release.files ? detail("Review exact changes", output(`${release.files.join("\n")}\n\n${release.diff || ""}`), release.health ? output(release.health) : null) : null,
        release.provider || release.live ? detail("Deployment evidence", output({ provider: release.provider, live: release.live })) : null,
        actions(ready ? confirmJob("Approve this update", "PUBLISH", release.id) : null, deployable ? confirmJob("Publish approved update", "DEPLOY", release.id) : null,
          release.deployment ? button("Check publication status", () => run(() => start("observe-release", { id: release.id }))) : null,
          release.revision ? button("Prepare a rollback update", () => prepare(release.id)) : null),
        deployable ? detail("Schedule this update", make("form", { class: "section-space", onsubmit: (event) => {
          event.preventDefault();
          run(async () => {
            const confirmation = await confirmText(`SCHEDULE ${release.id}`);
            if (!confirmation) return;
            await api("schedules", { releaseId: release.id, when: new Date(plannedTime.value).toISOString(), confirmation });
            message("Publication scheduled."); await show(false);
          });
        } }, field(`When to publish (${Intl.DateTimeFormat().resolvedOptions().timeZone})`, plannedTime),
        make("button", { class: "button section-space", type: "submit" }, "Schedule update"))) : null);
    }) : make("p", { class: "small" }, "No release history yet.")),
    make("section", { class: "panel section-space" }, make("h2", {}, "Schedules"), schedules.length ? schedules.map((item) => make("div", { class: "list-row" },
      make("span", {}, item.releaseId, " · ", dateTime(item.when), " ", badge(item.state)), item.state === "scheduled" ? button("Cancel schedule", () => run(async () => {
        const confirmation = await confirmText(`CANCEL ${item.id}`);
        if (confirmation) { await api("schedules/cancel", { id: item.id, confirmation }); await show(false); }
      })) : null, item.error ? make("p", { class: "small" }, item.error) : null)) : make("p", { class: "small" }, "No authorized schedules.")),
    make("section", { class: "panel section-space" }, make("h2", {}, "Recent content changes"), history.length ? make("ul", { class: "text-list" }, history.map((entry) => make("li", {}, `${entry.revision.slice(0, 10)} · ${entry.subject}`))) : make("p", { class: "small" }, "No recent content changes are recorded."))];
}

function valueForm(fields, label, callback) {
  const entries = Object.entries(fields).map(([key, { label, ...attributes }]) => {
    const control = attributes.options ? make("select", { name: key, required: attributes.required }, attributes.options.map(([value, name]) => make("option", { value, selected: value === attributes.value }, name))) : make("input", { name: key, ...attributes });
    return { key, control, label: label || human(key) };
  });
  const submit = make("button", { class: "button primary section-space", type: "submit" }, label);
  return make("form", { onsubmit: (event) => {
    event.preventDefault();
    submit.disabled = true;
    const values = Object.fromEntries(entries.map(({ key, control }) => [key, control.type === "checkbox" ? control.checked : control.value]));
    for (const { control } of entries) if (control.type === "password") control.value = "";
    run(() => callback(values)).finally(() => { submit.disabled = false; });
  } }, make("div", { class: "fields" }, entries.map((item) => field(item.label, item.control))), submit);
}

async function synchronization() {
  const status = await api("sync");
  return [heading("Draft sync", "Move private drafts between authorized workstations."), grid(
    panel(make("h2", {}, "Private Git"), make("p", {}, status.configured ? (status.localChanges ? "Local draft changes are awaiting synchronization." : "The saved draft matches the last synchronization.") : "A private bare Git directory must be configured first."),
      status.last ? make("p", { class: "small" }, `${status.last.action} · ${dateTime(status.last.time)} · ${status.last.revision.slice(0, 12)}`) : null,
      status.configured ? button("Check remote changes", () => run(() => start("check-drafts"))) : link("Configure Git directory", "#config"),
      status.configured ? valueForm({ password: { type: "password", label: "Draft transfer passphrase", required: true, minlength: 12 } }, "Synchronize draft", (args) => start("sync-drafts", { ...args, revision: model.revision })) : null, jobState()),
    panel(make("h2", {}, "Recover a recent local draft"), make("p", { class: "small" }, "The autosave slot is the saved revision number modulo 12."),
      valueForm({ slot: { type: "number", min: 0, max: 11, required: true } }, "Restore autosave", async ({ slot }) => {
        await save(); const confirmation = await confirmText("RESTORE DRAFT"); if (!confirmation) return;
        model = await api("drafts/restore", { slot: Number(slot), revision: model.revision, confirmation }); message("Autosave recovered."); await show(false);
      })))];
}

async function diagnostics() {
  const [commands, jobs] = await Promise.all([api("commands"), api("jobs")]);
  return [heading("Checks", "Run a check when you need to troubleshoot or verify this workstation."), grid(panel(make("h2", {}, "Available checks"),
    make("div", { class: "card-list" }, commands.map((item) => button(item.label, () => run(() => start(item.id))))), jobState()),
  panel(make("h2", {}, "Recent results"), jobs.outcomes.length ? jobs.outcomes.map((item) => detail(`${item.operation.replaceAll("-", " ")} · ${item.state}`, make("p", { class: "small" }, `${dateTime(item.startedAt)} · ${item.durationMs ?? 0} ms`),
    output(item.error || item.result || "No recorded output."), item.log ? output(item.log) : null)) : make("p", { class: "small" }, "Run an operation to record a result.")))];
}

async function media() {
  const library = await api("library");
  const mediaId = make("select", {}, make("option", { value: "" }, "New asset"), library.managed.map((item) => make("option", { value: item.id }, item.name || item.src)));
  const file = make("input", { type: "file", required: true, accept: ".jpeg,.jpg,.png,.webp,.avif,.mp4,.pdf" });
  const alt = make("input", { required: true, maxlength: 300 });
  const category = make("input", { value: "Showroom", required: true, maxlength: 80 });
  const rows = (list, managed) => list.map((item) => {
    const url = `/api/media-file?${managed ? `id=${encodeURIComponent(item.id)}` : `src=${encodeURIComponent(item.src || item.id)}`}`;
    return make("article", { class: "list-row" }, make("div", { class: "media-item" }, item.type?.startsWith("image/") ? make("img", { class: "media-thumb", src: url, alt: "", loading: "lazy" }) : null,
      make("div", {}, make("span", { class: "row-title" }, item.name || item.src || item.id), make("span", { class: "small" }, `${bytes(item.originalBytes || item.bytes)}${item.width ? ` · ${item.width} × ${item.height}` : ""}${item.category ? ` · ${item.category}` : ""}`))),
    actions(make("a", { href: url, target: "_blank", rel: "noreferrer" }, "Open file"), managed ? button("Copy media path", () => run(async () => { await navigator.clipboard.writeText(item.src); message("Media path copied."); })) : null),
    item.usedBy?.length ? detail("References", output(item.usedBy)) : null, item.warnings?.length ? make("p", { class: "small" }, item.warnings.join(". ")) : null,
    managed ? detail("Edit media metadata", valueForm({ alt: { value: item.alt, label: "Alternative text", required: true }, category: { value: item.category, required: true } }, "Save metadata", async (values) => {
      await api("media/update", { ...values, id: item.id }); message("Media metadata saved."); await show(false);
    }), item.archived ? button("Restore asset", () => run(async () => { await api("media/update", { id: item.id, archived: false }); await show(false); })) : button("Archive asset", () => run(async () => {
      const confirmation = await confirmText("ARCHIVE"); if (!confirmation) return;
      await api("media/update", { id: item.id, archived: true, confirmation }); await show(false);
    }), "danger"),
    item.usedBy?.length ? make("p", { class: "small" }, "Remove this image from all Studio drafts and the local website before deleting the private upload.") :
      button("Delete private upload", () => run(async () => {
        const confirmation = await confirmText("DELETE", `Permanently delete “${item.name}” from Studio's private library? This does not delete a separate copy already installed in public source media.`);
        if (!confirmation) return;
        await api("media/remove", { id: item.id, confirmation });
        await show(false);
        message("Private upload deleted.");
      }), "danger")) : null);
  });
  const upload = make("form", { onsubmit: (event) => {
    event.preventDefault();
    run(async () => {
      const source = file.files[0];
      if (source.size > 25 * 1024 ** 2) throw new Error("Select a file under 25 MiB.");
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader(); reader.onerror = reject; reader.onload = () => resolve(reader.result.split(",")[1]); reader.readAsDataURL(source);
      });
      await api("media", { name: source.name, mime: source.type, data, alt: alt.value, category: category.value, existingId: mediaId.value || undefined });
      await show(false); message("Media saved in the private library.");
    });
  } }, make("div", { class: "fields" }, field("Asset to replace", mediaId), field("File", file), field("Alternative text", alt), field("Category", category)),
    make("button", { class: "button primary section-space", type: "submit" }, "Store private media"));
  return [heading("Media library", "Review file information and usage. Uploads stay private until a local website update uses them.", link("Media lifecycle & cleanup audit", "#mediaLifecycle")), panel(make("h2", {}, "Upload or replace"), upload),
    make("div", { class: "section-space" }, grid(panel(make("h2", {}, "Private library"), make("p", { class: "small" }, "Files uploaded through Studio. You can delete an unused private upload here."), library.managed.length ? rows(library.managed, true) : make("p", { class: "small" }, "No managed uploads yet.")), panel(make("h2", {}, "Public source media"), make("p", { class: "small" }, "Files already in the website's public folder. Removing a private upload does not remove these copies."), rows(library.existing, false))))];
}

const lifecycleState = {
  audit: null,
  batches: [],
  batchWarnings: [],
  loading: false,
  error: "",
  staleError: false,
  query: "",
  filter: "all",
  selectedPaths: new Set(),
};

const formatSize = (value) => {
  if (!Number.isFinite(value)) return "Unknown";
  if (value < 1024) return `${value} B`;
  if (value < 1024 ** 2) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 ** 2).toFixed(2)} MB`;
};

const lifecycleLabels = {
  referenced: "Referenced",
  protected: "Protected",
  orphan: "Orphan candidate",
  unknown: "Unknown / blocked",
};

function openQuarantineDialog(selectedItems) {
  const expected = `PRUNE ${selectedItems.length} FILES`;
  const totalBytes = selectedItems.reduce((sum, item) => sum + item.bytes, 0);
  return new Promise((resolve) => {
    const input = make("input", { autocomplete: "off", required: true });
    const dialog = make("dialog", { class: "panel", "aria-labelledby": "quarantine-heading" });
    const list = make("ul", { class: "text-list" }, selectedItems.slice(0, 15).map((item) =>
      make("li", {}, make("code", {}, item.path), ` (${formatSize(item.bytes)})`)));
    const overflow = selectedItems.length > 15 ? make("p", { class: "small" }, `…and ${selectedItems.length - 15} more file(s).`) : null;
    const form = make("form", { method: "dialog", onsubmit: (event) => { event.preventDefault(); dialog.close(input.value); } },
      make("h2", { id: "quarantine-heading" }, "Confirm recoverable quarantine"),
      make("p", {}, `Move ${selectedItems.length} orphan file(s) (${formatSize(totalBytes)}) out of public/media/ into private .atlas/trash/ storage.`),
      make("p", { class: "small" }, "Quarantined files remain intact for restoration and still occupy disk space until manually removed. Nothing is permanently deleted."),
      list, overflow,
      field(`Type ${expected} to confirm`, input),
      actions(make("button", { class: "button danger", type: "submit" }, "Move to quarantine"), button("Cancel", () => dialog.close(""))));
    dialog.append(form);
    dialog.addEventListener("close", () => { resolve(dialog.returnValue); dialog.remove(); }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  });
}

function openRestoreDialog(batch, paths) {
  const expected = `RESTORE ${batch.batchId}`;
  const scopeItems = paths ? batch.files.filter((f) => paths.includes(f.originalPath)) : batch.files;
  return new Promise((resolve) => {
    const input = make("input", { autocomplete: "off", required: true });
    const dialog = make("dialog", { class: "panel", "aria-labelledby": "restore-heading" });
    const form = make("form", { method: "dialog", onsubmit: (event) => { event.preventDefault(); dialog.close(input.value); } },
      make("h2", { id: "restore-heading" }, "Confirm media restoration"),
      make("p", {}, `Restore ${scopeItems.length} file(s) from batch ${batch.batchId} back into public/media/.`),
      make("p", { class: "small" }, "Collision safety: existing identical files are kept untouched; existing files with different content block restoration cleanly without overwriting."),
      make("ul", { class: "text-list" }, scopeItems.slice(0, 12).map((item) => make("li", {}, make("code", {}, item.originalPath)))),
      field(`Type ${expected} to confirm`, input),
      actions(make("button", { class: "button primary", type: "submit" }, "Restore files"), button("Cancel", () => dialog.close(""))));
    dialog.append(form);
    dialog.addEventListener("close", () => { resolve(dialog.returnValue); dialog.remove(); }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  });
}

async function refreshLifecycleData() {
  lifecycleState.loading = true;
  lifecycleState.error = "";
  lifecycleState.staleError = false;
  try {
    const [auditData, batchData] = await Promise.all([api("media-lifecycle/audit"), api("media-lifecycle/batches")]);
    lifecycleState.audit = auditData;
    lifecycleState.batches = batchData.batches ?? [];
    lifecycleState.batchWarnings = batchData.warnings ?? [];
    const validOrphans = new Set((auditData.items ?? []).filter((i) => i.eligibleForQuarantine).map((i) => i.path));
    for (const selectedPath of [...lifecycleState.selectedPaths]) {
      if (!validOrphans.has(selectedPath)) lifecycleState.selectedPaths.delete(selectedPath);
    }
  } catch (error) {
    lifecycleState.error = error.message;
  } finally {
    lifecycleState.loading = false;
  }
}

async function mediaLifecycle() {
  if (!lifecycleState.audit && !lifecycleState.error) {
    await refreshLifecycleData();
  }
  const container = make("div", { class: "lifecycle-root" });

  function renderView(focusSelector = null) {
    const audit = lifecycleState.audit;
    const counts = audit?.counts ?? { total: 0, referenced: 0, protected: 0, orphan: 0, unknown: 0 };
    const totalBytes = audit?.bytes ?? { total: 0, referenced: 0, protected: 0, orphan: 0, unknown: 0 };
    const items = audit?.items ?? [];
    const eligibleOrphans = items.filter((item) => item.eligibleForQuarantine);
    const selectedItems = eligibleOrphans.filter((item) => lifecycleState.selectedPaths.has(item.path));
    const selectedBytes = selectedItems.reduce((sum, item) => sum + item.bytes, 0);

    const queryLower = lifecycleState.query.trim().toLowerCase();
    const filteredItems = items.filter((item) => {
      if (lifecycleState.filter !== "all" && item.classification !== lifecycleState.filter) return false;
      if (!queryLower) return true;
      return item.path.toLowerCase().includes(queryLower) || item.reason.toLowerCase().includes(queryLower) ||
        item.references.some((r) => `${r.source} ${r.detail}`.toLowerCase().includes(queryLower));
    });

    const refreshButton = button(lifecycleState.loading ? "Running audit…" : "Run media audit", async () => {
      lifecycleState.loading = true;
      renderView();
      await refreshLifecycleData();
      renderView("#lifecycle-refresh");
      if (!lifecycleState.error) message(`Media audit complete (${lifecycleState.audit.counts.orphan} orphan candidates).`);
    }, "primary");
    refreshButton.id = "lifecycle-refresh";
    refreshButton.disabled = lifecycleState.loading;

    const overviewPanel = panel(
      make("h2", {}, "Media lifecycle overview"),
      make("p", { class: "small" }, "Quarantine is recoverable local storage management in private .atlas/trash/ — quarantined files continue to occupy disk space until manually removed. Nothing is permanently deleted."),
      make("div", { class: "grid metrics section-space" },
        make("div", { class: "metric" }, make("strong", {}, String(counts.total)), make("span", { class: "small" }, `Total public media · ${formatSize(totalBytes.total)}`)),
        make("div", { class: "metric" }, make("strong", {}, String(counts.referenced)), make("span", { class: "small" }, `Referenced · ${formatSize(totalBytes.referenced)}`)),
        make("div", { class: "metric" }, make("strong", {}, String(counts.protected)), make("span", { class: "small" }, `Protected · ${formatSize(totalBytes.protected)}`)),
        make("div", { class: "metric" }, make("strong", {}, String(counts.orphan)), make("span", { class: "small" }, `Orphan candidates · ${formatSize(totalBytes.orphan)}`)),
        make("div", { class: "metric" }, make("strong", {}, String(counts.unknown)), make("span", { class: "small" }, `Unknown / blocked · ${formatSize(totalBytes.unknown)}`))),
      make("p", { class: "form-note", role: "status" }, lifecycleState.loading
        ? "Inspecting public/media/ and reference sources…"
        : audit
          ? `Last audit: ${dateTime(audit.auditedAt)} · Audit ID ${audit.auditId.slice(0, 12)}`
          : "No audit data loaded yet."),
      audit?.blockingErrors?.length ? make("div", { class: "validation-errors lifecycle-alert", role: "alert" },
        make("strong", {}, "Fail-closed protection active — quarantine disabled:"),
        audit.blockingErrors.map((err) => make("p", {}, `${err.source} (${err.path}): ${err.message}`))) : null,
      audit?.warnings?.length ? make("div", { class: "hint section-space" },
        audit.warnings.map((w) => make("p", { class: "small" }, w))) : null,
      lifecycleState.error ? make("div", { class: "validation-errors lifecycle-alert", role: "alert" },
        make("strong", {}, lifecycleState.staleError ? "Audit refresh required" : "Media lifecycle notice"),
        make("p", {}, lifecycleState.error),
        actions(button("Refresh audit", async () => {
          lifecycleState.loading = true;
          renderView();
          await refreshLifecycleData();
          renderView();
        }, "primary"))) : null,
    );

    const searchInput = make("input", {
      type: "search",
      value: lifecycleState.query,
      placeholder: "Filter by filename or reference…",
      "aria-label": "Search media inventory",
      oninput: (event) => {
        lifecycleState.query = event.target.value;
        const caret = event.target.selectionStart;
        renderView();
        const nextInput = container.querySelector('input[type="search"]');
        if (nextInput) {
          nextInput.focus();
          if (typeof caret === "number") nextInput.setSelectionRange(caret, caret);
        }
      },
    });
    const filterSelect = make("select", {
      "aria-label": "Filter by classification",
      onchange: (event) => { lifecycleState.filter = event.target.value; renderView('select[aria-label="Filter by classification"]'); },
    }, [
      ["all", `All (${items.length})`],
      ["orphan", `Orphan candidates (${counts.orphan})`],
      ["referenced", `Referenced (${counts.referenced})`],
      ["protected", `Protected (${counts.protected})`],
      ["unknown", `Unknown / blocked (${counts.unknown})`],
    ].map(([val, label]) => make("option", { value: val, selected: lifecycleState.filter === val }, label)));

    const selectAllBtn = button("Select all eligible orphans", () => {
      for (const item of eligibleOrphans) lifecycleState.selectedPaths.add(item.path);
      renderView();
    });
    selectAllBtn.disabled = eligibleOrphans.length === 0 || Boolean(audit?.blockingErrors?.length);

    const clearSelBtn = button("Clear selection", () => {
      lifecycleState.selectedPaths.clear();
      renderView();
    });
    clearSelBtn.disabled = selectedItems.length === 0;

    const quarantineBtn = button("Quarantine selected", async () => {
      const typed = await openQuarantineDialog(selectedItems);
      if (!typed) return;
      lifecycleState.error = "";
      lifecycleState.staleError = false;
      try {
        const result = await api("media-lifecycle/quarantine", {
          auditId: audit.auditId,
          paths: selectedItems.map((i) => i.path),
          confirmation: typed,
        });
        lifecycleState.selectedPaths.clear();
        await refreshLifecycleData();
        renderView();
        message(`Moved ${result.totalFiles} orphan file(s) to recoverable quarantine batch ${result.batchId}.`);
      } catch (error) {
        lifecycleState.error = error.message;
        lifecycleState.staleError = /stale|changed/i.test(error.message);
        renderView();
        message(error.message, true);
      }
    }, "danger");
    quarantineBtn.disabled = selectedItems.length === 0 || lifecycleState.loading || Boolean(audit?.blockingErrors?.length);

    const inventoryPanel = panel(
      make("h2", {}, "Public media inventory"),
      make("div", { class: "lifecycle-toolbar" },
        field("Search media", searchInput),
        field("Classification", filterSelect)),
      make("div", { class: "lifecycle-actionbar section-space" },
        make("span", { class: "small", role: "status" }, `${selectedItems.length} selected for quarantine (${formatSize(selectedBytes)})`),
        actions(selectAllBtn, clearSelBtn, quarantineBtn)),
      filteredItems.length === 0
        ? make("p", { class: "small section-space" }, items.length === 0
          ? "No files are currently stored in public/media/."
          : "No media files match the current search or filter.")
        : make("div", { class: "card-list section-space" }, filteredItems.map((item) => {
          const checkbox = make("input", {
            type: "checkbox",
            checked: lifecycleState.selectedPaths.has(item.path),
            disabled: !item.eligibleForQuarantine,
            "aria-label": `Select ${item.path} for quarantine`,
            onchange: (event) => {
              if (event.target.checked) lifecycleState.selectedPaths.add(item.path);
              else lifecycleState.selectedPaths.delete(item.path);
              renderView();
            },
          });
          return make("article", { class: "lifecycle-row" },
            make("div", { class: "lifecycle-row-main" },
              make("label", { class: "lifecycle-check" }, checkbox,
                make("div", {},
                  make("span", { class: "row-title" }, make("code", {}, item.path)),
                  make("span", { class: "small" }, `${formatSize(item.bytes)} · ${item.mediaType} · ${item.reason}`))),
              make("span", { class: "badge", "data-lifecycle": item.classification }, lifecycleLabels[item.classification] || item.classification)),
            (item.references.length || item.derivatives.length)
              ? detail(`Details (${item.references.length} refs · ${item.derivatives.length} derivatives)`,
                item.references.length ? output(item.references.map((r) => `${r.source}: ${r.detail}`)) : null,
                item.derivatives.length ? make("p", { class: "small" }, `Related derivatives: ${item.derivatives.join(", ")}`) : null)
              : null);
        })),
    );

    const historyPanel = panel(
      make("h2", {}, "Quarantine history & restoration"),
      lifecycleState.batchWarnings.length ? make("div", { class: "validation-errors lifecycle-alert", role: "alert" },
        lifecycleState.batchWarnings.map((w) => make("p", {}, w))) : null,
      lifecycleState.batches.length === 0
        ? make("p", { class: "small" }, "No quarantine batches recorded in .atlas/trash/.")
        : lifecycleState.batches.map((batch) => {
          const restoreBatchBtn = button("Restore batch", async () => {
            const typed = await openRestoreDialog(batch, undefined);
            if (!typed) return;
            lifecycleState.error = "";
            try {
              const res = await api("media-lifecycle/restore", { batchId: batch.batchId, confirmation: typed });
              await refreshLifecycleData();
              renderView();
              message(`Restored ${res.restored.length} file(s) from ${batch.batchId}${res.identicalSkipped.length ? ` (${res.identicalSkipped.length} identical already present)` : ""}.`);
            } catch (error) {
              lifecycleState.error = error.message;
              renderView();
              message(error.message, true);
            }
          });
          restoreBatchBtn.disabled = !batch.canRestore || lifecycleState.loading;

          return make("article", { class: "list-row lifecycle-batch" },
            make("div", {},
              make("span", { class: "row-title" }, batch.batchId, " ", badge(batch.status)),
              make("span", { class: "small" }, `${dateTime(batch.createdAt)} · ${batch.totalFiles} file(s) · ${formatSize(batch.totalBytes)}${batch.legacyFormat ? " · Legacy Mission 005 manifest" : ""}`),
              batch.integrityWarnings?.length ? make("p", { class: "small" }, `Integrity warning: ${batch.integrityWarnings.join("; ")}`) : null),
            actions(restoreBatchBtn),
            batch.files.length ? detail(`Files in batch (${batch.files.length})`,
              batch.files.map((file) => {
                const restoreOneBtn = button("Restore file", async () => {
                  const typed = await openRestoreDialog(batch, [file.originalPath]);
                  if (!typed) return;
                  lifecycleState.error = "";
                  try {
                    const res = await api("media-lifecycle/restore", {
                      batchId: batch.batchId,
                      paths: [file.originalPath],
                      confirmation: typed,
                    });
                    await refreshLifecycleData();
                    renderView();
                    message(`Restored ${res.restored.length ? file.originalPath : "identical file already in public/media/"}.`);
                  } catch (error) {
                    lifecycleState.error = error.message;
                    renderView();
                    message(error.message, true);
                  }
                });
                restoreOneBtn.disabled = !file.presentInTrash || file.integrityOk === false || lifecycleState.loading;
                return make("div", { class: "list-row" },
                  make("div", {}, make("code", {}, file.originalPath), make("span", { class: "small" }, ` · ${formatSize(file.bytes)} · ${file.fileStatus}${file.integrityOk === false ? " · Integrity warning" : ""}`)),
                  restoreOneBtn);
              })) : null);
        }),
    );

    container.replaceChildren(
      heading("Media lifecycle", "Inspect public media references, quarantine verified orphans cleanly, and restore prior batches.", refreshButton),
      overviewPanel,
      make("div", { class: "section-space" }, inventoryPanel),
      make("div", { class: "section-space" }, historyPanel),
    );
    if (focusSelector) container.querySelector(focusSelector)?.focus();
  }

  renderView();
  return [container];
}

async function marketing() {
  const settings = await api("config");
  return [heading("Marketing tools", "Generate MLN assets from approved-source content or create a campaign link."), grid(
    panel(make("h2", {}, "Collateral and QR codes"), valueForm({ kind: { label: "Asset", options: [["brochure", "Product brochure"], ["specification", "Specification sheet"], ["profile", "Corporate profile"], ["social", "Social sharing image"], ["announcement", "Announcement graphic"], ["qr", "Branded QR code"]] },
      slug: { label: "Approved product or announcement", options: [["", "Company profile / no selection"], ...model.base.products.filter((item) => !item.isPlaceholder).map((item) => [item.slug, item.name]), ...model.base.bulletins.filter((item) => !item.isDemo).map((item) => [item.slug, item.title])] },
      format: { options: [["pdf", "PDF for documents"], ["html", "Print-ready HTML for documents"]] },
      url: { label: "QR destination", type: "url", value: settings.siteOrigin } }, "Download asset", (values) => api("marketing", values, true))),
    panel(make("h2", {}, "Campaign URL"), valueForm({ url: { type: "url", value: settings.siteOrigin, required: true }, source: { required: true }, medium: { required: true }, campaign: { required: true }, term: {}, content: {} }, "Generate campaign URL", async (values) => {
      const result = await api("campaign", values); document.querySelector("#campaign-result").textContent = result.url;
    }), make("p", { id: "campaign-result", role: "status", class: "section-space" })))];
}

async function reports() {
  const settings = await api("config");
  return [heading("Reports and analytics", "Download actual verification and activity records from this workstation."), grid(
    panel(make("h2", {}, "Reports"), actions(...[["maintenance", "Maintenance report"], ["management", "Management report"], ["agent", "Agent handover"]].map(([kind, name]) => button(name, () => run(() => api("report", { kind }, true)))))),
    panel(make("h2", {}, "Analytics and search visibility"), settings.analyticsUrl ? make("p", {}, make("a", { href: settings.analyticsUrl, target: "_blank", rel: "noreferrer" }, "Open approved analytics dashboard")) : make("p", { class: "small" }, "Analytics dashboard awaits owner configuration."),
      settings.searchConsoleUrl ? make("p", {}, make("a", { href: settings.searchConsoleUrl, target: "_blank", rel: "noreferrer" }, "Open Search Console")) : make("p", { class: "small" }, "Search Console awaits owner configuration.")))];
}

async function backup() {
  const entries = await api("backups");
  const archiveOptions = entries.map((item) => [item.name, item.name]);
  return [heading("Backups", "Create a verified backup of private drafts or a handover of the public website source."), grid(
    panel(make("h2", {}, "Create archive"), valueForm({ kind: { options: [["backup", "Encrypted backup"], ["handover", "Handover package"]] },
      password: { type: "password", label: "Backup passphrase (encrypted backup only)", minlength: 12 }, useConfiguredDestination: { type: "checkbox", label: "Copy to configured backup destination" } }, "Create and verify archive", (values) => start("create-backup", values)), jobState()),
    panel(make("h2", {}, "Available archives"), entries.length ? entries.map((item) => make("div", { class: "list-row" }, make("div", {}, make("span", { class: "row-title" }, item.name), make("span", { class: "small" }, `${dateTime(item.createdAt)} · ${bytes(item.bytes)}`)),
      make("a", { href: `/api/archive?name=${encodeURIComponent(item.name)}`, download: true }, "Download"))) : make("p", { class: "small" }, "No archives created on this workstation."))),
    entries.length ? make("div", { class: "section-space" }, grid(panel(make("h2", {}, "Verify or restore"), valueForm({ name: { options: archiveOptions }, password: { type: "password", label: "Archive passphrase" },
      destination: { label: "New workspace folder (restore only)" }, operation: { options: [["verify-backup", "Verify the archive"], ["restore-backup", "Restore into new workspace"]] } }, "Run recovery operation", async ({ operation, ...values }) => {
      if (operation === "restore-backup") { values.confirmation = await confirmText("RESTORE"); if (!values.confirmation) return; }
      await start(operation, values);
    })), panel(make("h2", {}, "Retention"), valueForm({ kind: { options: [["backup", "Encrypted backups"], ["handover", "Handover packages"]] },
      keep: { label: "Local copies to retain", type: "number", min: 1, max: 200, value: 10, required: true } }, "Apply retention", async (values) => {
      const confirmation = await confirmText("PRUNE"); if (confirmation) await start("prune-backups", { ...values, keep: Number(values.keep), confirmation });
    })))) : null];
}

async function config() {
  const settings = await api("config");
  const labels = { siteOrigin: "Showroom HTTPS origin", releaseRef: "Local release base", productionBranch: "Publication branch", simulationRemote: "Simulated bare Git directory",
    draftRemote: "Private draft bare Git directory", backupDestination: "Independent backup directory", cloudflareAccount: "Cloudflare account ID", cloudflareProject: "Cloudflare project", analyticsUrl: "Analytics dashboard URL", searchConsoleUrl: "Search Console URL" };
  const fields = Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, key === "deploymentMode" ? { value, options: [["disabled", "Disabled"], ["simulated", "Local simulation"], ...(value === "git" ? [["git", "Owner-enabled production Git"]] : [])] } : { label: labels[key], value }]));
  return [heading("Workstation setup", "These settings are for an authorized operator. Leave them unchanged unless you know what needs to be configured."),
    panel(make("h2", {}, "Advanced settings"), valueForm(fields, "Save settings", async (values) => { await api("config", values); message("Settings saved locally."); }))];
}

function docs() {
  const text = make("pre", { tabindex: 0 }, "Choose a document.");
  const documents = [["manual", "Everyday manual"], ["operator", "Technical operator guide"], ["architecture", "Architecture"], ["recovery", "Backup and recovery"], ["media", "Media library"], ["state", "Execution state"], ["acceptance", "Acceptance matrix"], ["report", "Implementation report"]];
  return [heading("Guides", "Shortcuts to operating and recovery information."), panel(actions(...documents.map(([id, name]) => button(name, () => run(async () => { text.textContent = (await api(`docs?id=${id}`)).text; text.focus(); })))), text)];
}

async function releaseReadiness() {
  const container = make("div", { class: "readiness-root" });
  let report = await api("operator-readiness");

  const statusText = {
    ready: "Ready",
    blocked: "Blocked",
    attention: "Needs attention",
    manual_approval_required: "Manual approval required",
  };
  const checkBadge = { pass: "Pass", warn: "Warning", block: "Blocked", manual: "Manual sign-off" };
  const scopeLabel = { both: "Preview & Production", preview: "Preview", production: "Production" };

  function render(focusRefresh = false) {
    const { previewReadiness, productionReadiness, summary, configuration, checks } = report;
    const refreshBtn = button("Refresh readiness", async () => {
      refreshBtn.disabled = true;
      try {
        report = await api("operator-readiness");
        render(true);
        message("Release readiness refreshed.");
      } catch (error) {
        message(error.message, true);
        refreshBtn.disabled = false;
      }
    }, "primary");
    refreshBtn.id = "readiness-refresh";

    const gateCards = grid(
      panel(
        make("h2", {}, "Preview readiness ", make("span", { class: "badge", "data-readiness": previewReadiness.status }, statusText[previewReadiness.status] || previewReadiness.status)),
        make("p", { class: "small" }, "Local preview builds use preview/noindex settings and never publish online."),
        make("p", { class: "small" }, `${previewReadiness.passCount} passed · ${previewReadiness.warningCount} warning(s) · ${previewReadiness.blockingCount} blocking`),
        actions(link("Preview website", "#preview")),
      ),
      panel(
        make("h2", {}, "Production readiness ", make("span", { class: "badge", "data-readiness": productionReadiness.status }, statusText[productionReadiness.status] || productionReadiness.status)),
        make("p", { class: "small" }, "Public releases require all technical checks to pass plus manual MLN owner authorization."),
        make("p", { class: "small" }, `${productionReadiness.passCount} passed · ${productionReadiness.warningCount} warning(s) · ${productionReadiness.blockingCount} blocking · ${productionReadiness.manualCount} manual`),
        actions(link("Review changes", "#publishing")),
      ),
    );

    const metricsPanel = panel(
      make("h2", {}, "Operator snapshot"),
      make("p", { class: "small" }, `Evaluated ${dateTime(report.evaluatedAt)} · Read-only diagnostics (never triggers automatic approvals, quarantine, or deployment).`),
      make("div", { class: "grid metrics section-space" },
        make("div", { class: "metric" }, make("strong", {}, String(summary.readyForReviewCount)), make("span", { class: "small" }, "Ready for review")),
        make("div", { class: "metric" }, make("strong", {}, String(summary.missingMediaCount)), make("span", { class: "small" }, "Missing media refs")),
        make("div", { class: "metric" }, make("strong", {}, String(summary.orphanMediaCount)), make("span", { class: "small" }, "Orphan media files")),
        make("div", { class: "metric" }, make("strong", {}, String(summary.pendingScheduleCount)), make("span", { class: "small" }, "Pending schedules")),
        make("div", { class: "metric" }, make("strong", {}, String(summary.backupArchiveCount)), make("span", { class: "small" }, "Backup archives"))),
      configuration
        ? make("p", { class: "small section-space" }, `Configuration: mode ${configuration.deploymentMode} · branch ${configuration.productionBranch} · origin ${configuration.originReady ? "configured" : "placeholder"} · Cloudflare ${configuration.cloudflareConfigured ? "configured" : "not configured"}`)
        : null,
    );

    const checksPanel = panel(
      make("h2", {}, "Readiness checks"),
      make("div", { class: "card-list" }, checks.map((check) =>
        make("article", { class: "list-row readiness-row" },
          make("div", {},
            make("div", { class: "readiness-title" },
              make("strong", {}, check.title),
              " ",
              make("span", { class: "badge", "data-readiness": check.status }, checkBadge[check.status] || check.status),
              " ",
              make("span", { class: "badge" }, scopeLabel[check.scope] || check.scope)),
            make("p", { class: "small" }, `${check.category}: ${check.explanation}`)),
          check.actionRoute ? link("Open", check.actionRoute) : null))),
    );

    container.replaceChildren(
      heading("Release readiness", "Centralized preview vs production readiness across content, media, schedules, backups, and configuration.", refreshBtn),
      gateCards,
      make("div", { class: "section-space" }, metricsPanel),
      make("div", { class: "section-space" }, checksPanel),
    );
    if (focusRefresh) container.querySelector("#readiness-refresh")?.focus();
  }

  render(false);
  return [container];
}

const screens = { overview, preview, publishing, releaseReadiness, synchronization, diagnostics, media, mediaLifecycle, marketing, reports, backup, config, docs,
  company: () => workspaceContent(["company", "aboutPage", "contactPage"]), homepage: () => workspaceContent(["homepage", "productsPage", "servicesPage", "bulletinPage"]),
  settings: () => workspaceContent(["settings", "navigation"]) };

async function show(focus) {
  const requested = location.hash.slice(1);
  if (requested === "main") return;
  route = Object.hasOwn(names, requested) ? requested : "overview";
  const version = ++renderId;
  const group = Object.keys(allGroups).find((name) => Object.hasOwn(allGroups[name], route));
  document.querySelector("#location").textContent = route === "overview" ? "Start here" : `${group} / ${names[route]}`;
  navigation.querySelector("[data-nav-more]").open = Object.hasOwn(moreTools, route);
  for (const anchor of navigation.querySelectorAll("a")) {
    if (anchor.getAttribute("href") === `#${route}`) anchor.setAttribute("aria-current", "page");
    else anchor.removeAttribute("aria-current");
  }
  main.setAttribute("aria-busy", "true");
  try {
    const contents = collectionKeys.includes(route) ? await collection(route) : await screens[route]();
    if (version !== renderId) return;
    main.replaceChildren(...contents.flat(Infinity).filter(Boolean));
    updateJobStatus();
    if (focus) main.focus();
  } catch (error) {
    if (version === renderId) {
      const recovery = error.code === "STUDIO_SERVER_MISMATCH"
        ? make("ol", { class: "text-list" },
          make("li", {}, "Wait until the editor says “Saved locally.”"),
          make("li", {}, "Stop the old Studio session with Ctrl+C in its terminal."),
          make("li", {}, "Run “npm run studio” in D:\\Ramoel\\PORTFOLIO\\MLN."),
          make("li", {}, "Open the fresh tab launched by Studio; the old tab is tied to the old server."))
        : button("Retry", () => run(() => show(true)));
      main.replaceChildren(heading(names[route]), panel(make("p", {}, error.message), recovery));
    }
  } finally { if (version === renderId) main.setAttribute("aria-busy", "false"); }
}

const navigationItems = (pages) => make("div", { class: "nav-items" }, Object.entries(pages).map(([target, name]) => make("a", { href: `#${target}` }, name)));
navigation.append(...Object.entries(groups).map(([group, pages]) => make("div", { class: "nav-group" }, make("h2", {}, group), navigationItems(pages))),
  make("details", { class: "nav-group nav-more", "data-nav-more": true }, make("summary", {}, "More tools"), navigationItems(moreTools)));
if (matchMedia("(max-width: 650px)").matches) document.querySelector(".rail-toggle").open = false;
window.addEventListener("hashchange", () => run(async () => { if (model) { await save(); await show(true); } }));
window.addEventListener("beforeunload", (event) => { if (generation !== savedGeneration) event.preventDefault(); });
run(async () => {
  [model, { current: currentJob }] = await Promise.all([api("draft"), api("jobs")]);
  await show(false);
  if (currentJob) setTimeout(poll, 500);
});
