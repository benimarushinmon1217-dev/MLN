import {
  actions, alertBanner, badge, button, emptyState, field, grid, linkButton, make, pageHeader, panel, typedConfirmDialog, workflowStepper,
} from "/components.js";
import { createRow, displayNames, editor } from "/editor.js";
import { renderMediaLibrary, renderMediaLifecycle } from "/media-views.js";

const main = document.querySelector("main");
const notice = document.querySelector("#notice");
const navigation = document.querySelector("#navigation");
const locationLabel = document.querySelector("#location");
const savePill = document.querySelector("#global-save-status");
const themeToggle = document.querySelector("#theme-toggle");
const modeSwitchSlot = document.querySelector("#mode-switch-slot");

const groups = {
  Workspace: {
    overview: "Overview",
    drafts: "Drafts & unfinished work",
    preview: "Preview website",
    publishing: "Review & publish",
  },
  "Manage website": {
    products: "Products",
    services: "Services",
    bulletins: "News & announcements",
    media: "Media library",
    resources: "Downloads",
    website: "Pages & company info",
  },
  Help: {
    help: "Help center",
  },
};

const advancedTools = {
  releaseReadiness: "Release readiness",
  mediaLifecycle: "Media cleanup & recovery",
  schedules: "Scheduled updates",
  backup: "Backups & restore",
  synchronization: "Draft sync",
  marketing: "Marketing assets",
  reports: "Reports",
  config: "Workstation settings",
  diagnostics: "System checks",
};

const routeAliases = {
  company: ["website", "company"],
  homepage: ["website", "homepage"],
  settings: ["website", "settings"],
  docs: ["help", null],
};

const allGroups = { ...groups, "Advanced tools": advancedTools };
const names = Object.assign({}, ...Object.values(allGroups));
const collectionKeys = ["products", "services", "bulletins", "resources"];
const websiteSections = [
  "company", "aboutPage", "contactPage", "homepage", "productsPage", "servicesPage", "bulletinPage", "settings", "navigation",
];
const websiteDescriptions = {
  company: "Name, tagline, phone, email, address, and official social links.",
  aboutPage: "Heading, intro, and corporate story shown on /about/.",
  contactPage: "Direct inquiry guidance and office contact framing on /contact/.",
  homepage: "Main hero copy, showcase intro, and homepage sections.",
  productsPage: "Header copy and intro shown above the product catalog.",
  servicesPage: "Header copy and intro shown above the services list.",
  bulletinPage: "Header copy and intro shown on the News page.",
  settings: "Site-wide branding defaults, footer links, and preview behavior.",
  navigation: "Primary menu labels and visible navigation ordering.",
};

const selected = { website: "company" };
const recordListFilter = {};
const STORAGE_KEYS = {
  theme: "atlas_theme",
  advanced: "atlas_advanced_mode",
  onboarding: "atlas_onboarding_dismissed",
};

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
let advancedMode = readPref(STORAGE_KEYS.advanced) === "true";
let simPanelOpen = false;

function readPref(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function writePref(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}

function applyTheme(theme) {
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  if (themeToggle) {
    themeToggle.textContent = next === "dark" ? "Light mode" : "Dark mode";
    themeToggle.setAttribute("aria-pressed", String(next === "dark"));
  }
}

applyTheme(readPref(STORAGE_KEYS.theme) || "light");
themeToggle?.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(next);
  writePref(STORAGE_KEYS.theme, next);
});

const dateTime = (value) => (value ? new Date(value).toLocaleString() : "Unavailable");
const bytes = (value) => (Number.isFinite(value) ? `${(value / 1024 ** 2).toFixed(2)} MB` : "Unknown size");
const detail = (title, ...children) => make("details", { class: "disclosure" }, make("summary", {}, title), ...children);
const output = (value) => make("pre", {}, typeof value === "string" ? value : JSON.stringify(value, null, 2));
const jobLabel = (operation) => ({
  "draft-preview": "Building your local draft preview",
  "approved-preview": "Building your local approved-content preview",
})[operation] || `${operation.replaceAll("-", " ")} is running`;
const jobState = () => make("p", { role: "status", class: "form-note", "data-job-state": true }, currentJob ? `${jobLabel(currentJob.operation)}…` : "");
const human = (key) => key.replace(/([A-Z])/g, " $1").toLowerCase().replace(/^./, (letter) => letter.toUpperCase());

const orderedRecords = (section) => model.content[section].map((item, index) => ({ item, index }))
  .sort((left, right) => (section === "bulletins" ? Number(Boolean(right.item.featured)) - Number(Boolean(left.item.featured)) : 0) ||
    Number(left.item.order ?? 0) - Number(right.item.order ?? 0) || left.index - right.index)
  .map(({ item }) => item);

async function api(path, data, file = false) {
  const response = await fetch(`/api/${path}${file ? "?download=ticket" : ""}`, data === undefined
    ? undefined
    : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    const error = new Error(result.error || `Studio request failed (${response.status}).`);
    error.status = response.status;
    if (response.status === 404 && result.error === "That Studio address is unavailable.") {
      error.code = "STUDIO_SERVER_MISMATCH";
      error.message = "This Studio tab is newer than its running server. Stop the old Studio terminal, relaunch Studio from the MLN folder, and open the fresh launcher tab.";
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

function setSaveStatus(pillState, formText, pillText = formText) {
  if (savePill) {
    savePill.setAttribute("data-save-pill", pillState);
    savePill.textContent = pillText;
  }
  for (const element of document.querySelectorAll("[data-save-state]")) element.textContent = formText;
}

function changed(key) {
  const remainsReady = Boolean(key && model.decisions[key] === "ready");
  if (key && !["draft", "ready"].includes(model.decisions[key])) {
    model.decisions[key] = "draft";
    const selector = document.getElementById("publication-choice");
    if (selector) selector.value = "draft";
    const markReady = document.getElementById("mark-ready-record");
    if (markReady) {
      markReady.disabled = false;
      document.querySelector(".next-step-bar p").textContent = "Your changes autosave here. When finished editing, mark this item Ready for review.";
    }
    if (key.includes("/")) {
      const label = document.querySelector('.record-button[aria-current="true"] .small');
      if (label) label.textContent = "Private draft";
    }
  }
  generation++;
  setSaveStatus(
    "unsaved",
    remainsReady ? "Unsaved edits · stays Ready for review" : "Unsaved changes — saving shortly",
    "Unsaved changes",
  );
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => run(save), 900);
}

const recovery = panel();
recovery.hidden = true;
recovery.classList.add("draft-recovery");
recovery.setAttribute("aria-label", "Draft recovery");
main.before(recovery);

function downloadEdits() {
  const blob = new Blob([JSON.stringify(model, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = make("a", { href: url, download: "mln-private-draft-recovery.json" });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function recoverDraft(action) {
  if (action === "reload" && !window.confirm("Reload the saved draft? Unsaved edits in this tab will be discarded. Download them first if needed.")) return;
  const shell = document.querySelector(".shell");
  shell.inert = true;
  clearTimeout(saveTimer);
  try {
    if (savePromise) await savePromise.catch(() => {});
    const saved = action === "reload" ? await api("draft")
      : await api("drafts/reconcile", { revision: model.revision, content: model.content, decisions: model.decisions });
    model = saved;
    generation = savedGeneration = 0;
    recovery.hidden = true;
    setSaveStatus("saved", "Saved locally", "All changes saved locally");
    await show(false);
    message(action === "reload" ? "Saved draft reloaded." : "Changes reconciled and saved locally.");
  } finally {
    shell.inert = false;
  }
}

function showRecovery(error) {
  recovery.replaceChildren(
    make("h2", {}, "Recover your edits"),
    make("p", {}, "Your edits are still in this tab. Download a private copy before closing or reloading it."),
    make("p", { role: "status" }, error.message),
    actions(
      error.status === 409 ? button("Combine with saved draft", () => run(() => recoverDraft("combine")), "primary")
        : button("Retry save", () => run(save), "primary"),
      button("Download my edits", downloadEdits),
      button("Reload saved draft", () => run(() => recoverDraft("reload"))),
    ),
  );
  recovery.hidden = false;
}

async function save() {
  clearTimeout(saveTimer);
  if (savePromise) { await savePromise; return save(); }
  if (generation === savedGeneration) return model;
  const current = generation;
  setSaveStatus("saving", "Saving draft locally…", "Saving…");
  savePromise = api("draft", { revision: model.revision, content: model.content, decisions: model.decisions });
  try {
    const saved = await savePromise;
    Object.assign(model, {
      revision: saved.revision,
      savedAt: saved.savedAt,
      base: saved.base,
      baseDigest: saved.baseDigest,
    });
    savedGeneration = current;
    recovery.hidden = true;
    if (generation === current) {
      setSaveStatus("saved", `Saved locally ${dateTime(saved.savedAt)}`, "All changes saved locally");
    } else {
      setSaveStatus("unsaved", "Newer changes are waiting to save", "Unsaved changes");
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => run(save), 900);
    }
    return model;
  } catch (error) {
    setSaveStatus("error", "Draft save failed. Your edits remain open in this tab.", "Save failed — edits still open");
    showRecovery(error);
    throw error;
  } finally {
    savePromise = undefined;
  }
}

async function start(operation, args = {}) {
  await save();
  currentJob = await api("jobs", { operation, args });
  updateJobStatus();
  message(["draft-preview", "approved-preview"].includes(operation)
    ? "Building your local preview. Wait for the website preview to appear below."
    : `${operation.replaceAll("-", " ")} started.`);
  setTimeout(poll, 350);
}

function updateJobStatus() {
  for (const element of document.querySelectorAll("[data-job-state]")) {
    element.replaceChildren();
    if (!currentJob) continue;
    element.append(`${jobLabel(currentJob.operation)}… `);
    if (currentJob.log) element.append(currentJob.log.trim().split("\n").at(-1), " ");
    if (currentJob.cancelable) {
      element.append(button(
        ["draft-preview", "approved-preview"].includes(currentJob.operation) ? "Cancel preview build" : "Cancel operation",
        () => run(() => api("jobs/cancel", { id: currentJob.id })),
      ));
    }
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
      ? `Applied ${ended.result?.applied ?? 0} ready change(s) to the local approved file.`
      : ended.state === "succeeded" && ["draft-preview", "approved-preview"].includes(ended.operation)
        ? "Your local website preview is ready below."
        : `${ended.operation.replaceAll("-", " ")} ${ended.state}.`;
    message(ended.error || summary, ended.state === "failed");
  }
  if (["approve-release", "sync-drafts", "apply-local"].includes(previous.operation) && generation === savedGeneration) {
    model = await api("draft");
  }
  if (![...collectionKeys, "website", "mediaLifecycle"].includes(route)) await show(false);
}

function libraryChoices(media) {
  const lists = collectionKeys.map((key) => make("datalist", { id: `choices-${key}` },
    model.content[key].map((item) => make("option", { value: item.id }, item.name || item.title || item.id))));
  lists.push(make("datalist", { id: "choices-media" },
    media.map((item) => make("option", { value: item.src || item.id }, item.alt || item.name || item.src || item.id))));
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
    return make("div", { class: "live-product-card" },
      image(product.image?.src, product.image?.alt, "live-product-card-image"),
      make("div", { class: "live-product-card-copy" },
        product.spotlight ? make("span", { class: "live-product-badge" }, "Spotlight product") : null,
        make("p", { class: "live-product-eyebrow" }, product.category || "Product category"),
        make("h3", {}, product.name || "Product name"),
        make("p", { class: "live-product-description" }, product.shortDescription || "Product description"),
        product.priceLabel ? make("p", { class: "live-product-price" }, product.priceLabel) : null,
        variants.length ? make("ul", { class: "live-product-variants" }, variants.map((item) => make("li", {}, item.name || "Product variant"))) : null,
        make("span", { class: "live-product-action" }, "View product information")));
  }

  function page() {
    const variants = Array.isArray(product.variants) ? product.variants : [];
    const gallery = [product.image, ...(Array.isArray(product.gallery) ? product.gallery : [])].filter((item) => item?.src);
    if (selectedGallery >= gallery.length) selectedGallery = 0;
    const specLabels = {
      capacitance: ["Capacitance", "µF"], ratedVoltage: ["Rated voltage", "V"], frequency: ["Frequency", "Hz"],
      tolerance: ["Capacitance tolerance", "%"], phase: ["Phase", ""], packCount: ["Pack size", "capsules"],
    };
    const facts = [
      ...Object.entries(product.specifications ?? {}).filter(([, value]) => value !== "" && value !== undefined)
        .map(([key, value]) => [specLabels[key]?.[0] || key, `${value}${specLabels[key]?.[1] ? ` ${specLabels[key][1]}` : ""}`]),
      ...(Array.isArray(product.additionalSpecifications) ? product.additionalSpecifications.map((item) => [item.label, item.value]) : []),
      ["Approved applications", product.applications?.join(", ") || "Awaiting MLN confirmation"],
    ];
    const linkedResources = (product.resourceIds ?? []).map((id) => model.content.resources.find((item) => item.id === id)?.title || id);
    const activeImage = gallery[selectedGallery];
    const thumbnails = gallery.length > 1
      ? make("div", { class: "live-product-gallery-thumbs" }, gallery.map((item, index) => make("button", {
        type: "button",
        "aria-pressed": String(index === selectedGallery),
        "aria-label": `Show product image ${index + 1}`,
        onclick: () => { selectedGallery = index; render(); },
      }, image(item.src, item.alt, "live-product-gallery-thumb"))))
      : null;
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
          product.isPlaceholder ? make("p", { class: "live-product-pending" }, "Product details pending approval.")
            : (product.body || "Product details will appear here.").split(/\n\s*\n/).map((paragraph) => make("p", {}, paragraph)),
          make("div", { class: "live-product-page-actions" },
            make("span", { class: "live-product-action secondary" }, "Back to Products"),
            make("span", { class: "live-product-action" }, "Ask about this product")))),
      make("section", { class: "live-product-facts" }, make("h4", {}, "Documented specifications"),
        facts.map(([label, value]) => make("div", { class: "live-product-fact" }, make("strong", {}, label || "Specification"), make("span", {}, String(value))))),
      make("section", { class: "live-product-resources" }, make("h4", {}, "Product resources"),
        linkedResources.length ? make("ul", {}, linkedResources.map((name) => make("li", {}, name)))
          : make("p", {}, "Approved documents for this product are pending.")));
  }

  function render() {
    cardTab.setAttribute("aria-pressed", String(view === "card"));
    pageTab.setAttribute("aria-pressed", String(view === "page"));
    surface.replaceChildren(view === "card" ? card() : page());
    const productPath = `/products/${product.slug || "product-address"}/`;
    destination.replaceChildren(...(view === "card"
      ? [make("strong", {}, "Fixed product button"), make("span", {}, "View product information"),
        make("span", {}, "Opens ", make("code", {}, productPath)),
        make("p", { class: "small" }, "This route note is for Studio only.")]
      : [make("strong", {}, "Fixed product page buttons"),
        make("span", {}, "Back to Products → /products/"),
        make("span", {}, "Ask about this product → /contact/")]));
  }

  render();
  const logoPath = imageUrl("/images/mln-mark-transparent.webp");
  const element = make("aside", { class: "panel product-live-preview", "aria-label": "Private website preview" },
    make("div", { class: "product-live-preview-heading" },
      make("div", {}, make("h3", {}, "Live preview"), make("p", { class: "small" }, "Updates as you type. Private only.")),
      make("span", { class: "live-preview-private" }, "Private draft")),
    make("div", { class: "live-preview-tabs", role: "group", "aria-label": "Website preview mode" }, cardTab, pageTab),
    make("div", { class: "live-website-frame", "data-theme": "dark" },
      make("header", { class: "live-website-header" },
        logoPath ? make("img", { class: "live-website-mark", src: logoPath, alt: "", loading: "lazy" })
          : make("span", { class: "live-website-mark live-website-mark-fallback", "aria-hidden": "true" }, "M"),
        make("span", { class: "live-website-name" }, "Modern Life Network Incorporated"),
        make("span", { class: "live-website-current" }, "Products")),
      make("div", { class: "live-website-context" },
        make("span", {}, "MODERN LIFE NETWORK"),
        make("strong", {}, "Products")),
      surface),
    destination);
  return { element, update: render };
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
  message(`Moved “${item.name || item.title || item.id}” ${direction < 0 ? "up" : "down"}.`);
}

function recordPlacement(record, section, key, updatePreview) {
  const records = orderedRecords(section);
  const index = records.findIndex((item) => item.id === record.id);
  const moveUp = make("button", {
    class: "button",
    type: "button",
    disabled: index <= 0 || (section === "bulletins" && Boolean(records[index - 1].featured) !== Boolean(record.featured)),
    "aria-label": `Move ${record.title || record.name || "record"} up in the ${displayNames[section]} list`,
    onclick: () => run(() => moveRecord(section, record.id, -1)),
  }, "↑ Move up");
  const moveDown = make("button", {
    class: "button",
    type: "button",
    disabled: index < 0 || index >= records.length - 1 || (section === "bulletins" && Boolean(records[index + 1].featured) !== Boolean(record.featured)),
    "aria-label": `Move ${record.title || record.name || "record"} down in the ${displayNames[section]} list`,
    onclick: () => run(() => moveRecord(section, record.id, 1)),
  }, "↓ Move down");
  const spotlight = make("input", {
    type: "checkbox",
    checked: Boolean(record.spotlight),
    "aria-label": "Pin this product to the homepage showcase",
    onchange: (event) => run(async () => {
      record.spotlight = event.target.checked;
      changed(key);
      updatePreview?.();
      await save();
      message(record.spotlight ? "Pinned to homepage showcase (saved privately)." : "Unpinned from homepage showcase.");
    }),
  });
  return make("section", { class: "product-placement", "aria-label": `${displayNames[section]} list position` },
    make("div", {}, make("strong", {}, `List order (${index + 1} of ${records.length})`),
      make("p", { class: "small" }, section === "bulletins" ? "Pinned news stays at the top; reorder within its group." : "Controls order on the public website once approved.")),
    make("div", { class: "product-placement-controls" },
      actions(moveUp, moveDown),
      section === "products" ? make("label", { class: "field toggle product-spotlight-pin" }, spotlight, "Pin to homepage showcase") : null));
}

function engine(key, value, schema, title, deleteAction, media = [], validation = null) {
  const section = key.includes("/") ? key.split("/")[0] : undefined;
  const id = key.includes("/") ? key.split("/")[1] : undefined;
  const hasPublicVersion = Boolean(section && model.base[section].some((item) => item.id === id));
  const status = model.decisions[key] || (section && !hasPublicVersion ? "draft" : "published");
  const options = section
    ? hasPublicVersion ? ["published", "draft", "ready", "withdraw", "archived"] : ["draft", "ready"]
    : ["published", "draft", "ready"];
  const choiceLabels = {
    published: "Published (matches current public site)",
    draft: "Private draft (saved only here)",
    ready: "Ready for review (include in next update)",
    withdraw: "Remove from website after approval",
    archived: "Archive after approval",
  };
  const choice = make("select", {
    id: "publication-choice",
    onchange: (event) => run(async () => {
      const next = event.target.value;
      if (["withdraw", "archived"].includes(next)) {
        const expected = next === "withdraw" ? "WITHDRAW" : "ARCHIVE";
        const confirmed = await typedConfirmDialog({
          headingId: "confirm-heading",
          title: next === "withdraw" ? "Confirm removal from website" : "Confirm archiving",
          description: `Type ${expected} to mark this record for ${next} in the next reviewed update.`,
          expected,
          confirmLabel: "Confirm",
          dangerous: true,
        });
        if (confirmed !== expected) { event.target.value = status; return; }
      }
      if (next === "published") delete model.decisions[key];
      else model.decisions[key] = next;
      changed();
      await save();
      await show(false);
    }),
  }, options.map((option) => make("option", { value: option, selected: option === status }, choiceLabels[option])));

  const live = schema === "products" ? productPreview(value, media) : null;
  const placement = collectionKeys.includes(schema) ? recordPlacement(value, schema, key, () => live?.update()) : null;
  const contentEditor = editor(value, schema, {
    change: () => { changed(key); live?.update(); },
    media,
    categories: collectionKeys.includes(schema) ? [...new Set(model.content[schema].map((item) => item.category).filter(Boolean))] : [],
    existingSlugs: collectionKeys.includes(schema) ? model.content[schema].filter((item) => item.id !== value.id).map((item) => item.slug) : [],
  });

  const saveNote = make("p", { class: "form-note", role: "status", "data-save-state": true },
    model.savedAt ? `Saved locally ${dateTime(model.savedAt)}` : "Edits save privately to this workstation.");
  const markReadyBtn = status !== "ready"
    ? button("Mark ready for review", () => run(async () => {
      model.decisions[key] = "ready";
      choice.value = "ready";
      changed();
      await save();
      await show(false);
      message("Marked Ready for review. You can now preview or review your changes.");
    }), "primary")
    : linkButton("Go to Review & publish", "#publishing", "primary");
  if (status !== "ready") {
    markReadyBtn.id = "mark-ready-record";
    markReadyBtn.disabled = status !== "draft";
  }

  const nextBar = make("div", { class: "next-step-bar" },
    make("div", {}, make("strong", {}, "What happens next"), make("p", { class: "small" },
      status === "ready"
        ? "This item is marked Ready for review. Preview your changes or apply them in Review & publish."
        : status === "published" ? "This item is on the website. Editing it starts a private draft."
          : "Your changes autosave here. When finished editing, mark this item Ready for review.")),
    actions(
      button("Save draft now", () => run(async () => { await save(); message("Draft saved locally."); })),
      markReadyBtn,
      linkButton("Preview website", "#preview"),
      deleteAction ? button("Delete record", () => run(deleteAction), "danger") : null,
    ));

  const validationBanner = validation && !validation.draftValid && validation.draftErrors?.length
    ? make("div", { class: "inline-validation" }, alertBanner({
      tone: "warn",
      title: "Some draft fields need attention before publishing:",
      items: validation.draftErrors.slice(0, 6),
    }))
    : null;

  const editorBody = [
    validationBanner,
    make("div", { class: "section-space" }, contentEditor),
    saveNote,
    nextBar,
  ];

  return panel(
    make("div", { class: "list-row" },
      make("h2", {}, title),
      badge(status)),
    field("Review status", choice, true, "Edits stay private in Studio until marked Ready for review and approved."),
    placement,
    live
      ? make("div", { class: "product-edit-layout" },
        make("div", { class: "product-edit-fields" }, ...editorBody),
        live.element)
      : editorBody,
  );
}

async function workspaceContent(sections) {
  const key = sections.includes(selected[route]) ? selected[route] : sections[0];
  const [library, validation] = await Promise.all([api("library"), api("draft/validation").catch(() => null)]);
  const media = [...library.managed, ...library.existing];
  return [
    pageHeader({
      breadcrumb: "Manage website / Pages & company info",
      title: "Pages & company info",
      description: "Update your company contact info, homepage copy, page headings, and website menu. All edits stay private until reviewed.",
      helpItems: [
        "Pick a page or section on the left to edit its wording and settings.",
        "Every edit autosaves locally — nothing reaches the public site automatically.",
        "When finished, set Review status to Ready for review and check Preview website.",
      ],
    }),
    workflowStepper(0),
    libraryChoices(media),
    make("div", { class: "editor-grid" },
      panel(make("h2", {}, "Sections"), sections.map((section) => make("button", {
        class: "record-button",
        type: "button",
        "aria-current": section === key ? "true" : undefined,
        onclick: () => run(async () => { await save(); selected[route] = section; await show(false); }),
      },
      make("strong", {}, displayNames[section]),
      make("span", { class: "small" }, websiteDescriptions[section] || ""),
      model.decisions[section] ? make("span", { class: "small" }, `Status: ${model.decisions[section]}`) : null))),
      engine(key, model.content[key], key, displayNames[key], undefined, media, validation)),
  ];
}

function newId(section, prefix) {
  const existing = new Set(model.content[section].map((item) => item.id));
  let number = 1;
  while (existing.has(`${prefix}-${number}`)) number++;
  return `${prefix}-${number}`;
}

async function collection(section) {
  const allRecords = orderedRecords(section);
  const title = displayNames[section];
  const filterState = recordListFilter[section] || (recordListFilter[section] = { query: "", status: "all" });
  const q = filterState.query.trim().toLowerCase();
  const filteredRecords = allRecords.filter((item) => {
    const decision = model.decisions[`${section}/${item.id}`] || "published";
    if (filterState.status !== "all" && decision !== filterState.status) return false;
    if (!q) return true;
    return `${item.name || ""} ${item.title || ""} ${item.category || ""} ${item.slug || ""}`.toLowerCase().includes(q);
  });
  const record = filteredRecords.find((item) => item.id === selected[section])
    || allRecords.find((item) => item.id === selected[section])
    || filteredRecords[0]
    || allRecords[0];

  const [library, validation] = await Promise.all([api("library"), api("draft/validation").catch(() => null)]);
  const media = [...library.managed, ...library.existing];

  async function add(copy) {
    await save();
    const id = newId(section, copy?.id ? `${copy.id.slice(0, 60)}-copy` : `new-${section.slice(0, -1)}`);
    const item = copy ? { ...structuredClone(copy), id, slug: id } : createRow(section, id);
    if (section === "products") item.cta = { label: "View product information", href: `/products/${item.slug}` };
    item.order = Math.max(0, ...model.content[section].map((entry) => Number(entry.order ?? 0))) + 10;
    model.content[section].push(item);
    model.decisions[`${section}/${id}`] = "draft";
    selected[section] = id;
    filterState.query = "";
    filterState.status = "all";
    changed();
    await save();
    await show(false);
    main.querySelector("[name=name], [name=title]")?.focus();
    message("Created a new private record. Fill in its details below, then mark it Ready for review when done.");
  }

  async function remove() {
    await save();
    const label = record.title || record.name || record.id;
    const key = `${section}/${record.id}`;
    const publicRecord = model.base[section].some((item) => item.id === record.id);
    const description = publicRecord
      ? `Remove “${label}” from the draft? It will stay live until a reviewed release approves removing it.`
      : `Remove “${label}” from this private draft? Uploaded media files will stay in the Media library.`;
    const typed = await typedConfirmDialog({
      headingId: "confirm-heading",
      title: `Delete “${label}”?`,
      description,
      expected: "DELETE",
      confirmLabel: "Delete record",
      dangerous: true,
    });
    if (typed !== "DELETE") return;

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
      ? `“${label}” is marked for removal after release review.`
      : `“${label}” was removed from your private draft.`);
  }

  const listHost = make("div", { class: "record-list-items" });

  function renderRecordList() {
    const query = filterState.query.trim().toLowerCase();
    const visible = allRecords.filter((item) => {
      const dec = model.decisions[`${section}/${item.id}`] || "published";
      if (filterState.status !== "all" && dec !== filterState.status) return false;
      if (!query) return true;
      return `${item.name || ""} ${item.title || ""} ${item.category || ""} ${item.slug || ""}`.toLowerCase().includes(query);
    });
    listHost.replaceChildren(
      ...(visible.length
        ? visible.map((item) => {
          const dec = model.decisions[`${section}/${item.id}`] || "published";
          return make("button", {
            class: "record-button",
            type: "button",
            "aria-current": item === record ? "true" : undefined,
            onclick: () => run(async () => { await save(); selected[section] = item.id; await show(false); }),
          },
          make("strong", {}, item.title || item.name || item.id),
          make("span", { class: "small" }, dec === "ready" ? "Ready for review" : dec === "draft" ? "Private draft" : dec === "withdraw" ? "Marked for removal" : "On public site"));
        })
        : [make("p", { class: "small" }, "No matching records.")]),
    );
  }

  const searchBox = make("input", {
    type: "search",
    value: filterState.query,
    placeholder: "Search records…",
    "aria-label": `Search ${title}`,
    oninput: (event) => {
      filterState.query = event.target.value;
      renderRecordList();
    },
  });
  const statusSelect = make("select", {
    "aria-label": `Filter ${title} by review status`,
    onchange: (event) => {
      filterState.status = event.target.value;
      renderRecordList();
    },
  }, [
    ["all", `All (${allRecords.length})`],
    ["draft", "Private drafts"],
    ["ready", "Ready for review"],
    ["published", "On public site"],
    ["withdraw", "Marked for removal"],
  ].map(([val, label]) => make("option", { value: val, selected: filterState.status === val }, label)));

  renderRecordList();

  const guideTips = {
    products: [
      "Keep the Essential details clear first: product name, category, summary, and main image.",
      "Open Specifications, Gallery & videos, or Advanced fields only when needed.",
      "Use the live preview on the right to see how the card and page look before publishing.",
    ],
    services: ["Keep service titles clear and mark Ready for review when complete."],
    bulletins: ["Set Published status to Draft while writing, or pin urgent notices with Featured."],
    resources: ["Attach verified PDF files from the Media library or pick approved category labels."],
  };

  return [
    pageHeader({
      breadcrumb: `Manage website / ${title}`,
      title,
      description: `Add, edit, or reorder ${title.toLowerCase()}. Every change saves privately first.`,
      controls: [
        button(`New ${title.slice(0, -1).toLowerCase()}`, () => run(() => add()), "primary"),
        record ? button("Duplicate selected", () => run(() => add(record))) : null,
      ],
      helpTitle: `Tips for editing ${title.toLowerCase()}`,
      helpItems: guideTips[section] || [],
    }),
    workflowStepper(0),
    libraryChoices(media),
    make("div", { class: "editor-grid" },
      panel(
        make("h2", {}, "Records"),
        make("div", { class: "record-list-toolbar" }, searchBox, statusSelect),
        listHost),
      record
        ? engine(`${section}/${record.id}`, record, section, record.title || record.name || record.id,
          ["products", "services", "bulletins"].includes(section) ? remove : undefined, media, validation)
        : emptyState({
          title: `No ${title.toLowerCase()} created yet`,
          description: "Create your first record to start editing privately.",
          action: button(`Create ${title.slice(0, -1).toLowerCase()}`, () => run(() => add()), "primary"),
        })),
  ];
}

async function overview() {
  const [{ outcomes }, releases, validation, readiness, schedules] = await Promise.all([
    api("jobs"),
    api("releases"),
    api("draft/validation").catch(() => null),
    api("operator-readiness").catch(() => null),
    api("schedules").catch(() => []),
  ]);

  const draftItems = Object.entries(model.decisions).filter(([, state]) => state === "draft");
  const readyItems = Object.entries(model.decisions).filter(([, state]) => ["ready", "withdraw", "archived"].includes(state));
  const pendingSchedules = (schedules || []).filter((s) => s.state === "scheduled");
  const missingMedia = readiness?.summary?.missingMediaCount ?? 0;

  const recommended = [];
  if (validation && !validation.draftValid) {
    recommended.push({
      title: `Fix ${validation.draftErrors.length} draft validation check(s)`,
      note: validation.draftErrors[0] || "Complete required fields before marking items Ready for review.",
      href: "#drafts",
      actionLabel: "Inspect drafts",
    });
  }
  if (draftItems.length > 0) {
    recommended.push({
      title: `Finish ${draftItems.length} private draft${draftItems.length === 1 ? "" : "s"}`,
      note: "Changes are saved locally. Review them and switch status to Ready for review when done.",
      href: "#drafts",
      actionLabel: "Open Drafts",
    });
  }
  if (readyItems.length > 0) {
    recommended.push({
      title: `Preview & apply ${readyItems.length} ready change${readyItems.length === 1 ? "" : "s"}`,
      note: "Test how they look in Private Preview or apply ready changes to your local website.",
      href: "#publishing",
      actionLabel: "Go to Review & publish",
    });
  }
  if (missingMedia > 0) {
    recommended.push({
      title: `Resolve ${missingMedia} missing media reference(s)`,
      note: "A page or product points to an image or file that is missing on disk.",
      href: "#media",
      actionLabel: "Open Media library",
    });
  }
  if (pendingSchedules.length > 0) {
    recommended.push({
      title: `${pendingSchedules.length} scheduled website update(s) queued`,
      note: `Next scheduled time: ${dateTime(pendingSchedules[0].when)}`,
      href: "#schedules",
      actionLabel: "View schedules",
    });
  }

  const onboardingDismissed = readPref(STORAGE_KEYS.onboarding) === "1";
  const onboardingPanel = onboardingDismissed
    ? null
    : panel(
      make("div", { class: "list-row" },
        make("div", {}, make("h2", {}, "Welcome to MLN Content Studio"), make("p", { class: "subtle" },
          "You can edit products, news, images, and pages safely here. Everything stays private on this computer until it is reviewed and approved.")),
        button("Dismiss guide", () => { writePref(STORAGE_KEYS.onboarding, "1"); run(() => show(false)); })),
      make("ol", { class: "text-list" },
        make("li", {}, make("strong", {}, "Edit & upload:"), " Update text or upload photos/PDFs. Changes autosave automatically."),
        make("li", {}, make("strong", {}, "Mark ready & preview:"), " Set finished edits to Ready for review and check Preview website."),
        make("li", {}, make("strong", {}, "Approve cleanly:"), " Go to Review & publish to apply local updates or prepare a public release.")));
  if (onboardingPanel) onboardingPanel.classList.add("onboarding-card");

  const quickActions = panel(
    make("h2", {}, "Common tasks"),
    make("p", { class: "subtle" }, "Jump straight to what you want to update today."),
    make("div", { class: "quick-actions-grid section-space" },
      make("a", { class: "quick-action-btn", href: "#products" }, make("strong", {}, "Add or edit a product"), make("span", {}, "Specs, images, gallery, pricing label")),
      make("a", { class: "quick-action-btn", href: "#bulletins" }, make("strong", {}, "Post a news announcement"), make("span", {}, "Company updates and press releases")),
      make("a", { class: "quick-action-btn", href: "#media" }, make("strong", {}, "Upload photos or PDFs"), make("span", {}, "Manage product photos, videos, datasheets")),
      make("a", { class: "quick-action-btn", href: "#website" }, make("strong", {}, "Update pages & contact info"), make("span", {}, "Homepage, About page, phone, email")),
      make("a", { class: "quick-action-btn", href: "#preview" }, make("strong", {}, "Preview my changes"), make("span", {}, "View the full website privately before publishing")),
      make("a", { class: "quick-action-btn", href: "#publishing" }, make("strong", {}, "Review & publish changes"), make("span", {}, "Check ready items and prepare updates")),
    ),
  );

  const nextPanel = panel(
    make("h2", {}, "Recommended next steps"),
    recommended.length
      ? make("div", { class: "card-list" }, recommended.map((item) =>
        make("div", { class: "list-row" },
          make("div", {}, make("span", { class: "row-title" }, item.title), make("span", { class: "small" }, item.note)),
          linkButton(item.actionLabel, item.href, "primary"))))
      : make("p", { class: "subtle" }, "Everything is saved and up to date. Choose a task from Common tasks to start editing."),
  );

  return [
    pageHeader({
      breadcrumb: "Workspace / Overview",
      title: "Studio overview",
      description: "Edit your website content safely, preview your work locally, and prepare updates for review.",
      controls: [
        onboardingDismissed ? button("Show getting-started guide", () => { writePref(STORAGE_KEYS.onboarding, "0"); run(() => show(false)); }) : null,
        linkButton("Preview website", "#preview", "primary"),
        linkButton("Help center", "#help"),
      ],
    }),
    onboardingPanel,
    workflowStepper(0),
    grid(nextPanel, quickActions),
    make("details", { class: "disclosure section-space" },
      make("summary", {}, "Show content totals and latest workstation activity"),
      make("div", { class: "grid columns section-space" },
        panel(make("h2", {}, "Content counts"), make("div", { class: "grid metrics" }, collectionKeys.map((key) =>
          make("div", { class: "metric" }, make("strong", {}, String(model.content[key].length)), make("a", { href: `#${key}` }, names[key]))))),
        panel(make("h2", {}, "Recent activity"),
          releases[0] ? make("p", {}, "Latest update: ", badge(releases[0].state)) : make("p", { class: "small" }, "No website release prepared yet."),
          outcomes[0] ? make("p", { class: "small" }, `${outcomes[0].operation.replaceAll("-", " ")} · ${outcomes[0].state}`) : make("p", { class: "small" }, "No recent background tasks."),
          actions(linkButton("Open Release readiness", "#releaseReadiness"), linkButton("Open Drafts & autosaves", "#drafts"))))),
  ];
}

async function drafts() {
  const checkpoints = await api("drafts/checkpoints").catch(() => []);
  const pendingRecords = [];
  for (const section of collectionKeys) {
    for (const item of model.content[section]) {
      const key = `${section}/${item.id}`;
      const decision = model.decisions[key];
      if (decision) {
        pendingRecords.push({
          title: item.title || item.name || item.id,
          sectionLabel: displayNames[section],
          decision,
          open: () => { selected[section] = item.id; location.hash = `#${section}`; },
        });
      }
    }
  }
  for (const key of websiteSections) {
    if (model.decisions[key]) {
      pendingRecords.push({
        title: displayNames[key] || key,
        sectionLabel: "Pages & company info",
        decision: model.decisions[key],
        open: () => { selected.website = key; location.hash = "#website"; },
      });
    }
  }

  return [
    pageHeader({
      breadcrumb: "Workspace / Drafts & unfinished work",
      title: "Drafts & unfinished work",
      description: "Continue unfinished edits or recover an earlier local autosave without needing slot numbers or code commands.",
      controls: [linkButton("Review & publish", "#publishing", "primary")],
    }),
    workflowStepper(1),
    grid(
      panel(
        make("h2", {}, "Your modified items"),
        pendingRecords.length
          ? pendingRecords.map((item) => make("div", { class: "list-row" },
            make("div", {}, make("span", { class: "row-title" }, item.title, " ", badge(item.decision)),
              make("span", { class: "small" }, item.sectionLabel)),
            button("Continue editing", item.open)))
          : emptyState({
            title: "No unfinished draft changes",
            description: "All items currently match the baseline content.",
            action: linkButton("Edit products", "#products", "primary"),
          }),
      ),
      panel(
        make("h2", {}, "Restore a downloaded draft"),
        make("p", { class: "subtle" }, "Recovery files contain private content. Restoring replaces the working draft and keeps the current version in autosaves."),
        (() => {
          const file = make("input", { type: "file", accept: ".json,application/json" });
          return make("div", {}, field("Private recovery file", file), button("Restore recovery file", () => run(async () => {
            if (!file.files[0]) throw new Error("Choose a recovery file first.");
            if (file.files[0].size > 4000000) throw new Error("The recovery file exceeds the 4 MB limit.");
            const workspace = JSON.parse(await file.files[0].text());
            await save();
            const typed = await typedConfirmDialog({
              headingId: "confirm-heading", title: "Restore this private draft?",
              description: "This replaces the current working draft. Type RESTORE DRAFT to continue.",
              expected: "RESTORE DRAFT", confirmLabel: "Restore draft", dangerous: true,
            });
            if (typed !== "RESTORE DRAFT") return;
            model = await api("drafts/import", { workspace, revision: model.revision, confirmation: typed });
            message("Private recovery file restored locally.");
            await show(false);
          })));
        })(),
      ),
      panel(
        make("h2", {}, "Recent autosaves (recovery)"),
        make("p", { class: "subtle" }, "Every save keeps up to 12 automatic recovery points on this computer."),
        checkpoints.length
          ? checkpoints.map((cp) => make("div", { class: "list-row" },
            make("div", {},
              make("span", { class: "row-title" }, `Autosave #${cp.revision}`),
              make("span", { class: "small" }, `${dateTime(cp.savedAt)} · ${cp.modifiedCount} section(s) changed`)),
            button("Restore this save", () => run(async () => {
              await save();
              const typed = await typedConfirmDialog({
                headingId: "confirm-heading",
                title: `Restore Autosave #${cp.revision}?`,
                description: `Type RESTORE DRAFT to replace the current working draft with the snapshot saved on ${dateTime(cp.savedAt)}.`,
                expected: "RESTORE DRAFT",
                confirmLabel: "Restore draft",
                dangerous: true,
              });
              if (typed !== "RESTORE DRAFT") return;
              model = await api("drafts/restore", { slot: cp.slot, revision: model.revision, confirmation: typed });
              message(`Restored Autosave #${cp.revision}.`);
              await show(false);
            }))))
          : make("p", { class: "small" }, "Autosave snapshots appear automatically as soon as you edit and save content."),
      ),
    ),
  ];
}

async function preview() {
  const choices = [
    ["/", "Home page"], ["/about/", "About page"], ["/products/", "Products page"], ["/services/", "Services page"],
    ["/bulletin/", "News page"], ["/contact/", "Contact page"], ["/resources/", "Downloads page"], ["/search/", "Search page"],
    ...model.content.products.map((item) => [`/products/${item.slug}/`, `Product: ${item.name || item.slug}`]),
    ...model.content.bulletins.map((item) => [`/bulletin/${item.slug}/`, `News: ${item.title || item.slug}`]),
    ...model.content.resources.map((item) => [`/resources/${item.slug}/`, `Download: ${item.title || item.slug}`]),
  ];
  if (!choices.some(([path]) => path === previewRoute)) previewRoute = "/";
  const select = make("select", { onchange: (event) => { previewRoute = event.target.value; run(() => show(false)); } },
    choices.map(([path, label]) => make("option", { value: path, selected: path === previewRoute }, label)));
  const frame = await api(`preview?path=${encodeURIComponent(previewRoute)}`).catch(() => null);
  const draftButton = button("Preview my changes", () => run(() => start("draft-preview")), "primary");
  const approvedButton = button("Preview approved baseline", () => run(() => start("approved-preview")));
  draftButton.disabled = approvedButton.disabled = Boolean(currentJob);

  return [
    pageHeader({
      breadcrumb: "Workspace / Preview website",
      title: "Preview website",
      description: "Build and browse a private local copy of the website with your changes before asking for approval.",
      helpItems: [
        "Click Preview my changes to build a temporary local preview on this computer.",
        "Switch between Desktop and Mobile screen widths to check layout.",
        "Previewing never changes the live public website.",
      ],
    }),
    workflowStepper(2),
    panel(
      make("h2", {}, "1. Build private preview"),
      make("p", {}, "Click Preview my changes and wait for the local website to appear below."),
      actions(draftButton, approvedButton, linkButton("Next: Review & publish", "#publishing")),
      jobState(),
      frame
        ? make("div", { class: "section-space" },
          make("h2", {}, "2. Explore preview"),
          make("div", { class: "fields" },
            field("Page to inspect", select),
            field("Screen width", make("select", {
              onchange: (event) => {
                previewPhone = event.target.value === "phone";
                document.querySelector("iframe")?.classList.toggle("phone", previewPhone);
              },
            }, make("option", { value: "desktop", selected: !previewPhone }, "Desktop"), make("option", { value: "phone", selected: previewPhone }, "Mobile")))),
          actions(
            make("a", { class: "button section-space", href: frame.url, target: "_blank", rel: "noopener noreferrer" }, "Open preview in new tab"),
            button("Close preview", () => run(() => start("close-preview")))),
          make("iframe", { src: frame.url, title: "Private showroom preview", class: `preview-frame${previewPhone ? " phone" : ""}`, referrerpolicy: "no-referrer" }))
        : make("p", { class: "hint section-space" }, currentJob?.operation?.endsWith("-preview")
          ? "Building your preview now. This may take a few seconds."
          : "No preview is running yet. Click Preview my changes above to start."),
    ),
  ];
}

async function publishing() {
  const [releases, settings, schedules, history, readiness, localReadiness, bridge] = await Promise.all([
    api("releases"),
    api("config"),
    api("schedules"),
    api("history").catch(() => []),
    api("release-readiness"),
    api("local-readiness"),
    api("production-bridge").catch(() => null),
  ]);

  const draftsToReview = collectionKeys.flatMap((section) => model.content[section]
    .filter((item) => model.decisions[`${section}/${item.id}`] === "draft")
    .map((item) => make("li", {}, make("a", { href: `#${section}`, onclick: () => { selected[section] = item.id; } },
      `${item.title || item.name || item.id} · ${displayNames[section]}`))));

  const localChangeItems = localReadiness.changes.map((change) => {
    const item = change.id ? model.content[change.section]?.find((record) => record.id === change.id) : undefined;
    const label = item?.title || item?.name || change.id || displayNames[change.section] || change.section;
    return make("li", {}, `${change.action}: ${label}`);
  });

  const localValidationErrors = (localReadiness.validationError || "").split("\n").filter(Boolean);
  const confirmJob = (name, command, id) => button(name, () => run(async () => {
    const expected = `${command} ${id}`;
    const confirmation = await typedConfirmDialog({
      headingId: "confirm-heading",
      title: name,
      description: `Type ${expected} to confirm this operation.`,
      expected,
      confirmLabel: name,
    });
    if (confirmation === expected) await start(command === "PUBLISH" ? "approve-release" : "deploy", { id, confirmation });
  }));

  const prepare = (restoreId) => run(() => start("prepare-release", {
    restoreId,
    slugConfirmation: document.querySelector("#slug-consent")?.checked ? "CHANGE PUBLIC URLS" : "",
  }));

  const applyLocal = button("Apply ready changes locally", () => run(async () => {
    const selectedChanges = localReadiness.changes.map((change) => {
      const item = change.id ? model.content[change.section]?.find((record) => record.id === change.id) : undefined;
      return `${change.action}: ${item?.title || item?.name || change.id || displayNames[change.section] || change.section}`;
    }).join("; ");
    const confirmation = await typedConfirmDialog({
      headingId: "confirm-heading",
      title: "Apply ready changes to local site?",
      description: `Applies ${localReadiness.changeCount} ready change(s): ${selectedChanges}. Studio creates a local backup first. Nothing is sent online.`,
      expected: "APPLY LOCAL WEBSITE",
      confirmLabel: "Apply locally",
    });
    if (confirmation === "APPLY LOCAL WEBSITE") await start("apply-local", { confirmation });
  }), "primary");
  applyLocal.disabled = !localReadiness.canApply || Boolean(currentJob);

  const blockers = [];
  if (readiness.baseState !== "matching") {
    blockers.push(readiness.baseState === "different"
      ? "Local approved content differs from the saved release base. Reconcile before preparing a public release."
      : "Release base needs workstation review before preparing a public release.");
  }
  if (!readiness.originReady) blockers.push("Approved HTTPS website domain is not configured yet.");
  if (!readiness.readyCount) blockers.push("Mark at least one changed item Ready for review before preparing a release.");

  const prepareButton = button("Prepare changes for release review", () => prepare(undefined), "primary");
  prepareButton.disabled = !readiness.canPrepare;

  const latestCandidate = bridge?.candidates?.find((item) => item.mode !== "staging") || null;
  const prepareCandidateBtn = button("Prepare verified local candidate", () => run(async () => {
    prepareCandidateBtn.disabled = true;
    try {
      const created = await api("production-bridge/candidate", {});
      message(`Prepared immutable release candidate ${created.candidateId}.`);
      await show(false);
    } finally {
      prepareCandidateBtn.disabled = false;
    }
  }), "primary");
  prepareCandidateBtn.id = "prepare-candidate-btn";
  prepareCandidateBtn.disabled = !bridge?.currentApprovedValid || Boolean(currentJob);

  const livePublishBtn = button("Direct Cloudflare upload (inactive)", () => {}, "");
  livePublishBtn.id = "live-publish-btn";
  livePublishBtn.disabled = true;

  const simScenarioSelect = make("select", { "aria-label": "Simulation scenario" },
    (bridge?.simulation?.scenarios ?? [{ id: "success", label: "Successful simulated publish & verification" }]).map((item) =>
      make("option", { value: item.id }, item.label)));
  const runSimBtn = button("Run simulated deployment", () => run(async () => {
    const confirmation = await typedConfirmDialog({
      headingId: "confirm-heading",
      title: "Run isolated publication simulation?",
      description: "Type SIMULATE DEPLOY to test release transitions locally. Nothing is sent online and production history stays untouched.",
      expected: "SIMULATE DEPLOY",
      confirmLabel: "Run simulation",
    });
    if (confirmation !== "SIMULATE DEPLOY") return;
    const outcome = await api("production-bridge/simulate-deploy", {
      candidateId: latestCandidate?.candidateId,
      scenario: simScenarioSelect.value,
      confirmation,
    });
    message(`Simulation complete (${outcome.finalState}): ${outcome.message}`);
    simPanelOpen = true;
    await show(false);
  }));
  runSimBtn.id = "run-sim-deploy";
  runSimBtn.disabled = !bridge?.approvedVsDeployed?.candidateCurrent || !bridge?.approvedVsDeployed?.candidateVerified;

  const hasSimDeployTarget = Boolean((bridge?.simulation?.deployments ?? []).some((d) => d.finalState === "DEPLOYED" && d.versionId));
  const runSimRollbackBtn = button("Simulate rollback", () => run(async () => {
    const confirmation = await typedConfirmDialog({
      headingId: "confirm-heading",
      title: "Simulate rollback to previous version?",
      description: "Type SIMULATE ROLLBACK to test rollback locally inside simulation history. Drafts and approved content are never overwritten.",
      expected: "SIMULATE ROLLBACK",
      confirmLabel: "Simulate rollback",
      dangerous: true,
    });
    if (confirmation !== "SIMULATE ROLLBACK") return;
    const outcome = await api("production-bridge/simulate-rollback", { confirmation });
    message(`Simulated rollback complete (${outcome.finalState}): ${outcome.message}`);
    simPanelOpen = true;
    await show(false);
  }));
  runSimRollbackBtn.id = "run-sim-rollback";
  runSimRollbackBtn.disabled = !hasSimDeployTarget;

  const staging = bridge?.staging;
  const stagingCandidate = staging?.candidate;
  const stagingScenario = make("select", { "aria-label": "Staging rehearsal scenario" },
    (bridge?.simulation?.scenarios ?? []).map((item) => make("option", { value: item.id }, item.label)));
  const stagingTargets = make("select", { "aria-label": "Retained staging deployment" },
    (staging?.deployments ?? []).filter((item) => item.finalState === "DEPLOYED" && item.deploymentId)
      .map((item) => make("option", { value: item.deploymentId }, item.deploymentId)));
  const stagingConfirm = async (expected) => typedConfirmDialog({
    headingId: "confirm-heading", title: "Confirm local staging rehearsal",
    description: `Type ${expected}. No data will be sent to Cloudflare.`, expected, confirmLabel: "Confirm rehearsal",
  });
  const stagingButton = (label, disabled, action) => {
    const control = button(label, () => run(action));
    control.disabled = disabled;
    return control;
  };
  const stagingPanel = panel(
    make("h2", {}, "MLN staging rehearsal"),
    make("p", { class: "small" }, "Target https://mln-staging.pages.dev. Builds use approved content and exclude review samples. All deployment actions here are simulated."),
    actions(button("Prepare staging candidate", () => run(async () => {
      const result = await api("production-bridge/candidate", { mode: "staging" });
      message(`Prepared staging candidate ${result.candidateId}.`);
      await show(false);
    }))),
    make("p", { class: "small" }, stagingCandidate
      ? `${stagingCandidate.candidateId} · ${stagingCandidate.stale ? "Stale" : "Current"} · ${stagingCandidate.artifactDigest}`
      : "No staging candidate prepared."),
    field("Staging rehearsal scenario", stagingScenario, true),
    actions(stagingButton("Simulate staging deployment", !stagingCandidate || stagingCandidate.stale || Boolean(staging?.inFlight) || staging?.currentState === "REMOTE_STATE_UNKNOWN", async () => {
      const confirmation = await stagingConfirm("SIMULATE DEPLOY");
      if (confirmation !== "SIMULATE DEPLOY") return;
      const result = await api("production-bridge/simulate-staging", {
        destination: "mln-staging", candidateId: stagingCandidate?.candidateId, scenario: stagingScenario.value, confirmation,
      });
      message(`Staging simulation ${result.finalState}.`);
      await show(false);
    })),
    field("Retained staging deployment", stagingTargets, true),
    actions(stagingButton("Simulate staging rollback", !stagingTargets.options.length || Boolean(staging?.inFlight) || staging?.currentState === "REMOTE_STATE_UNKNOWN", async () => {
      const confirmation = await stagingConfirm("SIMULATE ROLLBACK");
      if (confirmation !== "SIMULATE ROLLBACK") return;
      const result = await api("production-bridge/rollback-staging", {
        destination: "mln-staging", targetDeploymentId: stagingTargets.value, confirmation,
      });
      message(`Staging rollback ${result.finalState}.`);
      await show(false);
    })),
    staging?.currentState === "REMOTE_STATE_UNKNOWN" || staging?.inFlight
      ? actions(...["success", "failure"].map((outcome) => button(`Reconcile simulated ${outcome}`, () => run(async () => {
        const confirmation = await stagingConfirm("RECONCILE STAGING");
        if (confirmation !== "RECONCILE STAGING") return;
        await api("production-bridge/reconcile-staging", { destination: "mln-staging", outcome, confirmation });
        await show(false);
      })))) : null,
    make("p", { class: "small" }, `Last simulated status ${staging?.currentState ?? "LOCAL_READY"}.`),
  );

  const bridgeGrid = bridge
    ? grid(
      stagingPanel,
      panel(
        make("h2", {}, "Website publication stages"),
        make("p", { class: "subtle" }, "Tracks each local and online gate honestly. Local saving or builds never silently change the live website."),
        make("div", { class: "card-list", id: "bridge-lifecycle-list" }, bridge.lifecycleStages.map((stage) =>
          make("div", { class: "list-row" },
            make("div", {}, make("span", { class: "row-title" }, stage.label), make("span", { class: "small" }, stage.detail)),
            badge(stage.active ? "ready" : "draft", {
              ready: "Verified",
              draft: stage.id.includes("Online") ? "Not activated" : "Pending",
            })))),
      ),
      panel(
        make("h2", {}, "Separate Cloudflare API publisher"),
        make("p", { class: "small" }, "This direct-upload path is not used by the Git-connected staging site. No Cloudflare API token or paid service is needed for the staging release workflow."),
        latestCandidate
          ? make("div", { class: "card-list section-space" },
            make("p", {},
              make("strong", {}, latestCandidate.candidateId),
              " ",
              badge(latestCandidate.stale ? "warn" : "ready", { warn: "Stale — rebuild needed", ready: "Current & verified" })),
            make("p", { class: "small" }, `${latestCandidate.health.count} files · ${bytes(latestCandidate.health.bytes)} · Cloudflare free tier: ${latestCandidate.compatibility.compatible ? "Compatible" : "Blocked"}`),
            latestCandidate.compatibility.warnings?.length
              ? make("p", { class: "small" }, latestCandidate.compatibility.warnings[0])
              : null)
          : make("p", { class: "small" }, "No immutable release candidate prepared yet. Build a verified snapshot anytime while working offline."),
        actions(prepareCandidateBtn, livePublishBtn),

        make("details", {
          class: "disclosure",
          open: simPanelOpen,
          ontoggle: (event) => { simPanelOpen = event.target.open; },
        },
        make("summary", {}, "Local publication simulation (Testing only — never publishes online)"),
        make("p", { class: "small" }, "Simulation records stay strictly separated from real production history."),
        field("Simulation scenario", simScenarioSelect, true),
        actions(runSimBtn, runSimRollbackBtn),
        bridge.simulation?.deployments?.length
          ? make("ul", { class: "text-list section-space" }, bridge.simulation.deployments.slice(-5).reverse().map((entry) =>
            make("li", {}, `[Simulation] ${entry.finalState} (${entry.scenario}) · ${dateTime(entry.recordedAt)}`)))
          : make("p", { class: "small section-space" }, "No local simulation runs recorded yet.")),
      ),
    )
    : null;

  return [
    pageHeader({
      breadcrumb: "Workspace / Review & publish",
      title: "Review & publish",
      description: "Save and privately preview your edits, mark approved changes Ready for review, then prepare and deploy an exact release.",
      controls: [linkButton("Release readiness check", "#releaseReadiness"), linkButton("Scheduled updates", "#schedules")],
    }),
    bridge?.holdingMode
      ? make("div", { id: "holding-mode-banner" }, alertBanner({
        tone: "info",
        title: "Online publishing has not been activated for direct Cloudflare uploads",
        items: [settings.deploymentMode === "git"
          ? "The staging Git publisher is available in Release history below. Approving a release does not deploy it; use Deploy approved release to send that exact revision to the connected main branch."
          : bridge.holdingNotice],
      }))
      : null,
    workflowStepper(3),
    bridgeGrid ? make("div", { class: "section-space" }, bridgeGrid) : null,
    grid(
      panel(
        make("h2", {}, "1. Still in private drafts"),
        make("p", { class: "subtle" }, "These edited items are saved privately and will wait until you set Review status to Ready for review."),
        draftsToReview.length ? make("ul", { class: "text-list" }, draftsToReview) : make("p", { class: "small" }, "No items are waiting as private drafts."),
      ),
      panel(
        make("h2", {}, "2. Apply ready changes locally"),
        make("p", { class: "subtle" }, "Updates your local approved file (for localhost:3000 preview) after backing up the current file."),
        currentJob ? alertBanner({ tone: "info", title: "Wait for the active background task to finish first." })
          : !localReadiness.baseMatches ? alertBanner({ tone: "warn", title: "Local approved content changed after this draft started." })
            : localValidationErrors.length ? alertBanner({
              tone: "danger",
              title: "Complete these fields before applying:",
              items: localValidationErrors.length > 8
                ? [...localValidationErrors.slice(0, 8), `…and ${localValidationErrors.length - 8} more validation check(s).`]
                : localValidationErrors,
            })
              : localReadiness.changeCount ? make("p", { class: "small" }, `${localReadiness.changeCount} ready change(s) will be applied.`)
                : make("p", { class: "small" }, "No ready changes yet. Mark an item Ready for review in its editor first."),
        localChangeItems.length ? make("ul", { class: "text-list" }, localChangeItems) : null,
        actions(applyLocal),
      ),
    ),
    blockers.length ? make("div", { class: "section-space" }, alertBanner({
      tone: "warn",
      title: "Public release preparation checklist",
      items: blockers,
      action: !readiness.originReady ? linkButton("Open Workstation settings", "#config") : null,
    })) : null,
    panel(
      make("h2", {}, "3. Prepare a release snapshot"),
      make("p", { class: "subtle" }, "Runs automated checks and creates a release package for owner approval. Preparation and approval do not publish the website."),
      detail("Workstation release configuration", make("p", { class: "small" }, `Base ${settings.releaseRef} · ${settings.siteOrigin} · mode ${settings.deploymentMode}`)),
      make("label", { class: "toggle" }, make("input", { type: "checkbox", id: "slug-consent" }), " Confirm if any product or news page URLs changed"),
      actions(prepareButton),
      jobState(),
    ),
    panel(
      make("h2", {}, "Release history"),
      make("p", { class: "subtle" }, settings.deploymentMode === "git"
        ? "For this Git-connected staging site: prepare, approve, then deploy. Deploy pushes the exact approved revision to main; Cloudflare Pages builds the staging site. Check status verifies the public page content. A separate read-only Cloudflare connection can also show the build ID."
        : "Prepare and approve a release, then deploy it through the configured destination. Approval alone does not publish the website."),
      releases.length ? releases.map((release) => {
        const ready = release.state === "ready" || release.state === "publishing";
        const deployable = release.revision && settings.deploymentMode !== "disabled";
        const plannedTime = make("input", { type: "datetime-local", required: true });
        const liveTotal = release.live?.checks?.length ?? 0;
        const livePassed = release.live?.checks?.filter((item) => item.okay).length ?? 0;
        return make("article", { class: "list-row" },
          make("div", {}, make("strong", {}, release.id, " "), badge(release.state),
            make("span", { class: "small" }, `${dateTime(release.createdAt)} · ${release.revision || release.base}`),
            release.error ? output(release.error) : null,
            release.provider ? make("span", { class: "small" }, "Cloudflare build: " + release.provider.status +
              (release.provider.id ? " · " + release.provider.id : "")) : null,
            release.live ? detail("Latest public-page check",
              make("p", { class: "small" }, (release.live.verified ? "Passed " : "Not verified: ") +
                livePassed + "/" + liveTotal + " expected page(s) matched."),
              make("p", { class: "small" }, release.live.verificationMethod === "public-content"
                ? "This checks page content and canonical links only. It does not confirm Cloudflare's build ID."
                : "Cloudflare matched the deployment revision and branch before checking page content."),
              release.live.unavailable ? output(release.live.unavailable) : null) : null,
            release.files ? detail("Changed files & diff", output(`${release.files.join("\n")}\n\n${release.diff || ""}`), release.health ? output(release.health) : null) : null),
          actions(
            ready ? confirmJob("Approve release", "PUBLISH", release.id) : null,
            deployable ? confirmJob("Deploy approved release", "DEPLOY", release.id) : null,
            release.deployment ? button("Check status", () => run(() => start("observe-release", { id: release.id }))) : null,
            release.revision ? button("Prepare rollback", () => prepare(release.id)) : null,
          ),
          deployable ? detail("Schedule this release", make("form", {
            class: "section-space",
            onsubmit: (event) => {
              event.preventDefault();
              run(async () => {
                const expected = `SCHEDULE ${release.id}`;
                const confirmation = await typedConfirmDialog({
                  headingId: "confirm-heading",
                  title: "Schedule approved update",
                  description: `Type ${expected} to schedule release ${release.id}.`,
                  expected,
                  confirmLabel: "Schedule release",
                });
                if (confirmation !== expected) return;
                await api("schedules", { releaseId: release.id, when: new Date(plannedTime.value).toISOString(), confirmation });
                message("Publication scheduled.");
                await show(false);
              });
            },
          }, field(`Time (${Intl.DateTimeFormat().resolvedOptions().timeZone})`, plannedTime),
          make("button", { class: "button section-space", type: "submit" }, "Schedule release"))) : null);
      }) : make("p", { class: "small" }, "No release packages created yet."),
    ),
    panel(
      make("h2", {}, "Scheduled updates & recent history"),
      schedules.length ? schedules.map((item) => make("div", { class: "list-row" },
        make("span", {}, `${item.releaseId} · ${dateTime(item.when)} `, badge(item.state)),
        item.state === "scheduled" ? button("Cancel schedule", () => run(async () => {
          const expected = `CANCEL ${item.id}`;
          const confirmation = await typedConfirmDialog({
            headingId: "confirm-heading",
            title: "Cancel scheduled update",
            description: `Type ${expected} to cancel schedule ${item.id}.`,
            expected,
            confirmLabel: "Cancel schedule",
            dangerous: true,
          });
          if (confirmation === expected) { await api("schedules/cancel", { id: item.id, confirmation }); await show(false); }
        })) : null)) : make("p", { class: "small" }, "No scheduled releases."),
      history.length ? make("ul", { class: "text-list" }, history.map((entry) => make("li", {}, `${entry.revision.slice(0, 10)} · ${entry.subject}`)))
        : make("p", { class: "small" }, "No recent Git commit history available in this workspace."),
    ),
  ];
}

async function schedulesView() {
  const [schedules, releases, settings] = await Promise.all([api("schedules"), api("releases"), api("config")]);
  const deployable = releases.filter((r) => r.revision && settings.deploymentMode !== "disabled");
  return [
    pageHeader({
      breadcrumb: "Advanced tools / Scheduled updates",
      title: "Scheduled updates",
      description: "View upcoming scheduled website publications or cancel pending schedules before they run.",
      controls: [linkButton("Open Review & publish", "#publishing")],
    }),
    panel(
      make("h2", {}, "Scheduled queue"),
      schedules.length ? schedules.map((item) => make("div", { class: "list-row" },
        make("div", {}, make("span", { class: "row-title" }, item.releaseId, " ", badge(item.state)),
          make("span", { class: "small" }, `Target time: ${dateTime(item.when)}`)),
        item.state === "scheduled" ? button("Cancel schedule", () => run(async () => {
          const expected = `CANCEL ${item.id}`;
          const confirmation = await typedConfirmDialog({
            headingId: "confirm-heading",
            title: "Cancel scheduled update?",
            description: `Type ${expected} to cancel.`,
            expected,
            confirmLabel: "Cancel schedule",
            dangerous: true,
          });
          if (confirmation === expected) { await api("schedules/cancel", { id: item.id, confirmation }); await show(false); }
        }), "danger") : null)) : make("p", { class: "small" }, "No updates are currently scheduled."),
    ),
    deployable.length ? panel(
      make("h2", {}, "Eligible releases"),
      make("p", { class: "subtle" }, "Open Review & publish to schedule a prepared and deployable release."),
      linkButton("Go to Review & publish", "#publishing", "primary"),
    ) : null,
  ];
}

function valueForm(fields, label, callback) {
  const entries = Object.entries(fields).map(([key, { label: fieldLabel, ...attributes }]) => {
    const control = attributes.options
      ? make("select", { name: key, required: attributes.required },
        attributes.options.map(([value, name]) => make("option", { value, selected: value === attributes.value }, name)))
      : make("input", { name: key, ...attributes });
    return { key, control, label: fieldLabel || human(key) };
  });
  const submit = make("button", { class: "button primary section-space", type: "submit" }, label);
  return make("form", {
    onsubmit: (event) => {
      event.preventDefault();
      submit.disabled = true;
      const values = Object.fromEntries(entries.map(({ key, control }) => [key, control.type === "checkbox" ? control.checked : control.value]));
      for (const { control } of entries) if (control.type === "password") control.value = "";
      run(() => callback(values)).finally(() => { submit.disabled = false; });
    },
  }, make("div", { class: "fields" }, entries.map((item) => field(item.label, item.control))), submit);
}

async function synchronization() {
  const status = await api("sync");
  return [
    pageHeader({
      breadcrumb: "Advanced tools / Draft sync",
      title: "Draft sync",
      description: "Move private drafts between authorized workstations or recover a local autosave.",
    }),
    grid(
      panel(
        make("h2", {}, "Private workstation sync"),
        make("p", {}, status.configured ? (status.localChanges ? "Local draft changes await sync." : "Draft matches the last sync.") : "Private bare Git sync directory not configured."),
        status.last ? make("p", { class: "small" }, `${status.last.action} · ${dateTime(status.last.time)} · ${status.last.revision.slice(0, 12)}`) : null,
        status.configured ? button("Check remote changes", () => run(() => start("check-drafts"))) : linkButton("Open Workstation settings", "#config"),
        status.configured ? valueForm({ password: { type: "password", label: "Draft transfer passphrase", required: true, minlength: 12 } },
          "Synchronize draft", (args) => start("sync-drafts", { ...args, revision: model.revision })) : null,
        jobState(),
      ),
      panel(
        make("h2", {}, "Autosave recovery"),
        make("p", { class: "subtle" }, "Use Drafts & unfinished work for one-click timestamped recovery points."),
        linkButton("Open Drafts & autosaves", "#drafts", "primary"),
      ),
    ),
  ];
}

async function diagnostics() {
  const [commands, jobs] = await Promise.all([api("commands"), api("jobs")]);
  return [
    pageHeader({
      breadcrumb: "Advanced tools / System checks",
      title: "System checks",
      description: "Run technical workstation verification checks and inspect recent job logs.",
    }),
    grid(
      panel(make("h2", {}, "Available checks"), make("div", { class: "card-list" }, commands.map((item) => button(item.label, () => run(() => start(item.id))))), jobState()),
      panel(make("h2", {}, "Recent results"), jobs.outcomes.length
        ? jobs.outcomes.map((item) => detail(`${item.operation.replaceAll("-", " ")} · ${item.state}`,
          make("p", { class: "small" }, `${dateTime(item.startedAt)} · ${item.durationMs ?? 0} ms`),
          output(item.error || item.result || "No recorded output."), item.log ? output(item.log) : null))
        : make("p", { class: "small" }, "Run an operation to record a result.")),
    ),
  ];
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

async function media() {
  return renderMediaLibrary({ api, show, message, run, valueForm });
}

async function mediaLifecycle() {
  return renderMediaLifecycle({ api, message, lifecycleState, dateTime });
}

async function marketing() {
  const settings = await api("config");
  return [
    pageHeader({
      breadcrumb: "Advanced tools / Marketing assets",
      title: "Marketing assets",
      description: "Generate MLN PDFs, print sheets, or campaign tracking URLs from approved content.",
    }),
    grid(
      panel(make("h2", {}, "Collateral and QR codes"), valueForm({
        kind: { label: "Asset", options: [["brochure", "Product brochure"], ["specification", "Specification sheet"], ["profile", "Corporate profile"], ["social", "Social sharing image"], ["announcement", "Announcement graphic"], ["qr", "Branded QR code"]] },
        slug: { label: "Approved product or announcement", options: [["", "Company profile / no selection"], ...model.base.products.filter((item) => !item.isPlaceholder).map((item) => [item.slug, item.name]), ...model.base.bulletins.filter((item) => !item.isDemo).map((item) => [item.slug, item.title])] },
        format: { options: [["pdf", "PDF document"], ["html", "Print-ready HTML"]] },
        url: { label: "QR destination", type: "url", value: settings.siteOrigin },
      }, "Download asset", (values) => api("marketing", values, true))),
      panel(make("h2", {}, "Campaign URL builder"), valueForm({
        url: { type: "url", value: settings.siteOrigin, required: true },
        source: { required: true },
        medium: { required: true },
        campaign: { required: true },
        term: {},
        content: {},
      }, "Generate campaign URL", async (values) => {
        const result = await api("campaign", values);
        document.querySelector("#campaign-result").textContent = result.url;
      }), make("p", { id: "campaign-result", role: "status", class: "section-space" })),
    ),
  ];
}

async function reports() {
  const settings = await api("config");
  return [
    pageHeader({
      breadcrumb: "Advanced tools / Reports",
      title: "Reports",
      description: "Download workstation engineering records and open configured analytics links.",
    }),
    grid(
      panel(make("h2", {}, "Downloadable reports"), actions(...[["maintenance", "Maintenance report"], ["management", "Management report"], ["agent", "Agent handover"]]
        .map(([kind, name]) => button(name, () => run(() => api("report", { kind }, true)))))),
      panel(make("h2", {}, "Analytics & search links"),
        settings.analyticsUrl ? make("p", {}, make("a", { href: settings.analyticsUrl, target: "_blank", rel: "noreferrer" }, "Open analytics dashboard")) : make("p", { class: "small" }, "Analytics dashboard awaits owner setup."),
        settings.searchConsoleUrl ? make("p", {}, make("a", { href: settings.searchConsoleUrl, target: "_blank", rel: "noreferrer" }, "Open Search Console")) : make("p", { class: "small" }, "Search Console awaits owner setup.")),
    ),
  ];
}

async function backup() {
  const entries = await api("backups");
  const archiveOptions = entries.map((item) => [item.name, item.name]);
  return [
    pageHeader({
      breadcrumb: "Advanced tools / Backups & restore",
      title: "Backups & restore",
      description: "Create encrypted backups of drafts and media, or restore into a clean folder.",
    }),
    grid(
      panel(make("h2", {}, "Create archive"), valueForm({
        kind: { options: [["backup", "Encrypted backup"], ["handover", "Handover package"]] },
        password: { type: "password", label: "Passphrase (minimum 12 characters)", minlength: 12 },
        useConfiguredDestination: { type: "checkbox", label: "Copy to configured backup directory" },
      }, "Create and verify archive", (values) => start("create-backup", values)), jobState()),
      panel(make("h2", {}, "Available archives"), entries.length
        ? entries.map((item) => make("div", { class: "list-row" },
          make("div", {}, make("span", { class: "row-title" }, item.name), make("span", { class: "small" }, `${dateTime(item.createdAt)} · ${bytes(item.bytes)}`)),
          make("a", { href: `/api/archive?name=${encodeURIComponent(item.name)}`, download: true }, "Download")))
        : make("p", { class: "small" }, "No archives created on this workstation.")),
    ),
    entries.length ? make("div", { class: "section-space" }, grid(
      panel(make("h2", {}, "Verify or restore archive"), valueForm({
        name: { options: archiveOptions },
        password: { type: "password", label: "Archive passphrase" },
        destination: { label: "Destination folder (for restore)" },
        operation: { options: [["verify-backup", "Verify archive"], ["restore-backup", "Restore to folder"]] },
      }, "Run operation", async ({ operation, ...values }) => {
        if (operation === "restore-backup") {
          const typed = await typedConfirmDialog({
            headingId: "confirm-heading",
            title: "Restore encrypted backup?",
            description: "Type RESTORE to extract this archive into the target folder.",
            expected: "RESTORE",
            confirmLabel: "Restore archive",
          });
          if (typed !== "RESTORE") return;
          values.confirmation = typed;
        }
        await start(operation, values);
      })),
      panel(make("h2", {}, "Retention cleanup"), valueForm({
        kind: { options: [["backup", "Encrypted backups"], ["handover", "Handover packages"]] },
        keep: { label: "Copies to retain", type: "number", min: 1, max: 200, value: 10, required: true },
      }, "Apply retention", async (values) => {
        const typed = await typedConfirmDialog({
          headingId: "confirm-heading",
          title: "Prune older local archives?",
          description: "Type PRUNE to remove older archive files beyond your retention count.",
          expected: "PRUNE",
          confirmLabel: "Prune archives",
          dangerous: true,
        });
        if (typed === "PRUNE") await start("prune-backups", { ...values, keep: Number(values.keep), confirmation: typed });
      })),
    )) : null,
  ];
}

async function config() {
  const settings = await api("config");
  const labels = {
    siteOrigin: "Website HTTPS origin", releaseRef: "Local release base", productionBranch: "Publication branch",
    simulationRemote: "Simulated Git directory", draftRemote: "Private draft Git directory", backupDestination: "Backup folder",
    cloudflareAccount: "Cloudflare account ID", cloudflareProject: "Cloudflare project", analyticsUrl: "Analytics URL", searchConsoleUrl: "Search Console URL",
  };
  const fields = Object.fromEntries(Object.entries(settings).map(([key, value]) => [key,
    key === "deploymentMode"
      ? { value, options: [["disabled", "Disabled"], ["simulated", "Local simulation"], ...(value === "git" ? [["git", "Owner-enabled production Git"]] : [])] }
      : { label: labels[key], value }]));
  return [
    pageHeader({
      breadcrumb: "Advanced tools / Workstation settings",
      title: "Workstation settings",
      description: "Technical workstation paths and release settings. Leave untouched unless instructed.",
    }),
    panel(make("h2", {}, "Settings"), valueForm(fields, "Save settings", async (values) => {
      await api("config", values);
      message("Workstation settings saved locally.");
    })),
  ];
}

function helpCenter() {
  const text = make("pre", { tabindex: 0 }, "Select any reference manual above to read its contents.");
  const documents = [
    ["manual", "Everyday manual"], ["operator", "Technical operator guide"], ["architecture", "Architecture"],
    ["recovery", "Backup & recovery"], ["media", "Media library"], ["state", "Execution state"],
    ["acceptance", "Acceptance matrix"], ["report", "Implementation report"],
  ];

  const cards = [
    { title: "How drafts & saving work", body: "Every form change autosaves locally on this computer. Editing here never changes the live website until items are marked Ready for review, previewed, and approved.", cta: linkButton("Open Drafts", "#drafts") },
    { title: "How to upload photos & PDFs", body: "Use Media library to upload images, videos, or PDF brochures (up to 25 MB). Every upload gets clear accessibility text so the website stays accessible.", cta: linkButton("Open Media library", "#media") },
    { title: "How to preview before publishing", body: "Go to Preview website and click Preview my changes. You can switch between Desktop and Mobile views safely on 127.0.0.1.", cta: linkButton("Open Preview", "#preview") },
    { title: "How to recover from a mistake", body: "Accidentally changed something? Open Drafts & unfinished work to restore any of your 12 timestamped local autosaves, or ask an administrator about Encrypted backups.", cta: linkButton("Open Autosaves", "#drafts") },
  ];

  return [
    pageHeader({
      breadcrumb: "Help / Help center",
      title: "Help center",
      description: "Plain-language answers for editing content safely, managing media, previewing updates, and recovering drafts.",
    }),
    make("div", { class: "help-grid" }, cards.map((card) =>
      panel(make("h2", {}, card.title), make("p", { class: "subtle" }, card.body), card.cta))),
    make("details", { class: "disclosure section-space" },
      make("summary", {}, "Open full workstation manuals & technical guides"),
      panel(
        make("h2", {}, "Reference manuals"),
        actions(...documents.map(([id, name]) => button(name, () => run(async () => {
          text.textContent = (await api(`docs?id=${id}`)).text;
          text.focus();
        })))),
        text,
      )),
  ];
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
        make("p", { class: "small" }, "Local preview builds use preview settings and never publish online."),
        make("p", { class: "small" }, `${previewReadiness.passCount} passed · ${previewReadiness.warningCount} warning(s) · ${previewReadiness.blockingCount} blocking`),
        actions(linkButton("Preview website", "#preview")),
      ),
      panel(
        make("h2", {}, "Production readiness ", make("span", { class: "badge", "data-readiness": productionReadiness.status }, statusText[productionReadiness.status] || productionReadiness.status)),
        make("p", { class: "small" }, "Public releases require passing checks plus manual MLN owner sign-off."),
        make("p", { class: "small" }, `${productionReadiness.passCount} passed · ${productionReadiness.warningCount} warning(s) · ${productionReadiness.blockingCount} blocking · ${productionReadiness.manualCount} manual`),
        actions(linkButton("Review changes", "#publishing")),
      ),
    );

    const metricsPanel = panel(
      make("h2", {}, "Operator snapshot"),
      make("p", { class: "small" }, `Evaluated ${dateTime(report.evaluatedAt)} · Read-only diagnostics.`),
      make("div", { class: "grid metrics section-space" },
        make("div", { class: "metric" }, make("strong", {}, String(summary.readyForReviewCount)), make("span", { class: "small" }, "Ready for review")),
        make("div", { class: "metric" }, make("strong", {}, String(summary.missingMediaCount)), make("span", { class: "small" }, "Missing media refs")),
        make("div", { class: "metric" }, make("strong", {}, String(summary.orphanMediaCount)), make("span", { class: "small" }, "Orphan media files")),
        make("div", { class: "metric" }, make("strong", {}, String(summary.pendingScheduleCount)), make("span", { class: "small" }, "Pending schedules")),
        make("div", { class: "metric" }, make("strong", {}, String(summary.backupArchiveCount)), make("span", { class: "small" }, "Backup archives"))),
      configuration
        ? make("p", { class: "small section-space" }, `Configuration: mode ${configuration.deploymentMode} · branch ${configuration.productionBranch} · origin ${configuration.originReady ? "configured" : "placeholder"} · Cloudflare ${configuration.cloudflareConfigured ? "configured" : "not configured"}`)
        : null,
      report.productionBridge
        ? make("p", { class: "small" }, `Pre-launch status: ${report.productionBridge.holdingMode ? "Holding mode (online publishing not activated)" : report.productionBridge.state} · Immutable candidate: ${report.productionBridge.hasCandidate ? (report.productionBridge.candidateCurrent ? "Current" : "Stale") : "None yet"}`)
        : null,
    );

    const checksPanel = panel(
      make("h2", {}, "Readiness checks"),
      make("div", { class: "card-list" }, checks.map((check) =>
        make("article", { class: "list-row readiness-row" },
          make("div", {},
            make("div", { class: "readiness-title" },
              make("strong", {}, check.title), " ",
              make("span", { class: "badge", "data-readiness": check.status }, checkBadge[check.status] || check.status), " ",
              make("span", { class: "badge" }, scopeLabel[check.scope] || check.scope)),
            make("p", { class: "small" }, `${check.category}: ${check.explanation}`)),
          check.actionRoute ? linkButton("Open", check.actionRoute) : null))),
    );

    container.replaceChildren(
      pageHeader({
        breadcrumb: "Advanced tools / Release readiness",
        title: "Release readiness",
        description: "Compare local preview vs public release readiness across content, media, schedules, backups, and config.",
        controls: [refreshBtn],
      }),
      workflowStepper(4),
      gateCards,
      make("div", { class: "section-space" }, metricsPanel),
      make("div", { class: "section-space" }, checksPanel),
    );
    if (focusRefresh) container.querySelector("#readiness-refresh")?.focus();
  }

  render(false);
  return [container];
}

const screens = {
  overview,
  drafts,
  preview,
  publishing,
  schedules: schedulesView,
  releaseReadiness,
  synchronization,
  diagnostics,
  media,
  mediaLifecycle,
  marketing,
  reports,
  backup,
  config,
  help: helpCenter,
  website: () => workspaceContent(websiteSections),
};

function syncNavigationDisclosure() {
  const details = navigation.querySelector("[data-nav-more]");
  if (details) details.open = advancedMode || Object.hasOwn(advancedTools, route);
  const switchBtn = document.querySelector("#mode-switch");
  if (switchBtn) {
    switchBtn.setAttribute("aria-pressed", String(advancedMode));
    switchBtn.textContent = advancedMode ? "Hide advanced tools" : "Show advanced tools";
  }
}

async function show(focus) {
  let requested = location.hash.slice(1);
  if (requested === "main") return;
  if (Object.hasOwn(routeAliases, requested)) {
    const [targetRoute, targetSection] = routeAliases[requested];
    if (targetSection) selected.website = targetSection;
    requested = targetRoute;
  }
  route = Object.hasOwn(names, requested) ? requested : "overview";
  const version = ++renderId;
  const group = Object.keys(allGroups).find((name) => Object.hasOwn(allGroups[name], route));
  if (locationLabel) locationLabel.textContent = route === "overview" ? "Workspace / Overview" : `${group} / ${names[route]}`;
  syncNavigationDisclosure();
  if (matchMedia("(max-width: 680px)").matches) {
    const railToggle = document.querySelector(".rail-toggle");
    if (railToggle) railToggle.open = false;
  }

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
          make("li", {}, "Wait until the status pill confirms changes are saved."),
          make("li", {}, "Stop the old Studio terminal with Ctrl+C."),
          make("li", {}, "Run “npm run studio” in your MLN project folder."),
          make("li", {}, "Open the fresh browser tab launched by Studio."))
        : button("Retry", () => run(() => show(true)));
      main.replaceChildren(
        pageHeader({ title: names[route] || "Studio" }),
        panel(make("p", {}, error.message), recovery),
      );
    }
  } finally {
    if (version === renderId) main.setAttribute("aria-busy", "false");
  }
}

const navigationItems = (pages) => make("div", { class: "nav-items" },
  Object.entries(pages).map(([target, name]) => make("a", { href: `#${target}` }, name)));

navigation.append(
  ...Object.entries(groups).map(([group, pages]) => make("div", { class: "nav-group" }, make("h2", {}, group), navigationItems(pages))),
  make("details", { class: "nav-group nav-more", "data-nav-more": true },
    make("summary", {}, "Advanced tools"),
    navigationItems(advancedTools)),
);

if (modeSwitchSlot) {
  const modeSwitchBtn = make("button", {
    id: "mode-switch",
    class: "button mode-switch",
    type: "button",
    "aria-pressed": String(advancedMode),
    onclick: () => {
      advancedMode = !advancedMode;
      writePref(STORAGE_KEYS.advanced, String(advancedMode));
      syncNavigationDisclosure();
    },
  }, advancedMode ? "Hide advanced tools" : "Show advanced tools");
  modeSwitchSlot.replaceChildren(modeSwitchBtn);
}

syncNavigationDisclosure();
const mobileRailQuery = matchMedia("(max-width: 680px)");
const syncRailToggle = () => {
  const railToggle = document.querySelector(".rail-toggle");
  if (railToggle) railToggle.open = !mobileRailQuery.matches;
};
syncRailToggle();
mobileRailQuery.addEventListener("change", syncRailToggle);

window.addEventListener("hashchange", () => run(async () => {
  if (model) {
    try { await save(); } catch (error) {
      history.replaceState(null, "", "#" + route);
      message(error.message, true);
      return;
    }
  }
  await show(true);
}));

window.addEventListener("beforeunload", (event) => {
  if (generation !== savedGeneration) { event.preventDefault(); event.returnValue = ""; }
});

run(async () => {
  [model, { current: currentJob }] = await Promise.all([api("draft"), api("jobs")]);
  setSaveStatus("saved", model.savedAt ? `Saved locally ${dateTime(model.savedAt)}` : "All changes saved locally", "All changes saved locally");
  await show(false);
  if (currentJob) setTimeout(poll, 500);
});
