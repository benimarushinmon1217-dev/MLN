import { button, confirmDialog, field, make } from "/components.js";

export { button, field, make };

export const displayNames = {
  products: "Products",
  services: "Services",
  bulletins: "News & announcements",
  resources: "Downloads & resources",
  homepage: "Homepage",
  company: "Company details",
  aboutPage: "About page",
  contactPage: "Contact details",
  navigation: "Menu links",
  productsPage: "Products page",
  servicesPage: "Services page",
  bulletinPage: "News page",
  settings: "Search visibility",
};

const textNames = {
  name: "Name",
  slug: "Web address part (slug)",
  id: "Internal ID",
  src: "Image or media path",
  alt: "Image description (for screen readers)",
  seo: "Search engine appearance",
  shortDescription: "Short summary",
  kind: "Product category type",
  bodyFormat: "Text formatting",
  cta: "Call to action button",
  priceLabel: "Price display note",
  categoryId: "Category identifier",
  noIndex: "Hide from search engines",
  isDemo: "Sample announcement (preview only)",
  isSample: "Sample service (preview only)",
  isPlaceholder: "Concept or placeholder (preview only)",
  url: "Website link (URL)",
  file: "Document path",
  publicationDate: "Publish date",
  expiresOn: "Expiration date",
  reviewDate: "Next review reminder",
};

const helperHints = {
  slug: "Short URL name using lowercase letters, numbers, and hyphens (automatically created for new items).",
  category: "Displayed on product filters and cards (e.g., Power Protection).",
  categoryId: "Internal lowercase slug automatically generated from the category.",
  shortDescription: "Appears on cards, search results, and social summaries.",
  alt: "Briefly describe what appears in the image so visually impaired visitors and search engines understand it.",
  publicationDate: "Format: YYYY-MM-DD.",
  expiresOn: "Optional date when this announcement automatically hides from the live bulletin.",
  reviewDate: "Optional internal reminder date to re-verify accuracy.",
  isDemo: "Keep unchecked unless this is an internal sample announcement.",
  isSample: "Keep unchecked unless this is an internal sample service.",
  isPlaceholder: "Keep checked until final company specifications and artwork are approved.",
};

const labelOf = (key) => textNames[key] || String(key).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (letter) => letter.toUpperCase());

const toSlug = (text) =>
  String(text || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 85)
    .replace(/-$/g, "");

const variant = { id: "", name: "", specifications: {} };
const blankImage = { src: "", alt: "" };
const blankLink = { label: "", href: "" };
const seo = {};
const optional = {
  products: {
    priceLabel: "",
    reviewDate: "",
    showInListings: true,
    body: "",
    relatedProductIds: [],
    resourceIds: [],
    gallery: [],
    seo,
    variantLabel: "",
    variants: [],
    specifications: {},
    additionalSpecifications: [],
    applications: [],
  },
  services: { priceLabel: "", iconLabel: "", order: 0, reviewDate: "", category: "", image: blankImage, process: [], isSample: false },
  bulletins: { order: 0, reviewDate: "", expiresOn: "", body: "", bodyFormat: "plain", cta: blankLink, resourceIds: [], productIds: [], seo },
  resources: { category: "", publicationDate: "", reviewDate: "", order: 0, revision: "", productIds: [], seo },
  homepage: {
    featuredProductIds: [],
    featuredServiceIds: [],
    featuredBulletinIds: [],
    visibility: { audiences: true, company: true, products: true, services: true, bulletin: true, finalCta: true },
  },
  aboutPage: { tagline: "", showLeadership: false, showRegistration: false, showCertificate: false, video: { src: "", poster: "", label: "" } },
  productsPage: { priceTableProductId: "", packageOptions: [] },
  servicesPage: { process: [] },
  contactPage: { links: [], officeImage: blankImage },
  settings: { indexable: true, socialImage: blankImage, pageSeo: {} },
  hero: { image: blankImage },
  paths: { image: blankImage },
  variants: { priceLabel: "", flyerGuidance: "" },
  gallery: { caption: "" },
  seo: { title: "", description: "", image: blankImage, noIndex: false },
  specifications: { capacitance: 0, ratedVoltage: 0, frequency: 0, tolerance: 0, phase: "", packCount: 0 },
  pageSeo: Object.fromEntries(["/", "/about/", "/products/", "/services/", "/bulletin/", "/contact/", "/resources/", "/products/compare/", "/products/finder/"].map((route) => [route, {}])),
};

const rowExamples = {
  variants: variant,
  gallery: blankImage,
  values: { title: "", description: "" },
  process: { title: "", description: "" },
  paths: { title: "", audience: "", description: "", action: blankLink },
  leadership: { name: "", position: "", image: blankImage },
  registration: { label: "", value: "" },
  fields: { label: "", value: "" },
  additionalSpecifications: { label: "", value: "" },
  links: blankLink,
  navigation: blankLink,
  packageOptions: { name: "", price: "", tier: "silver", label: "" },
};
const options = { kind: ["electrical", "supplement"], bodyFormat: ["plain", "markdown"], tier: ["silver", "gold", "diamond"] };
const longFields = new Set(["body", "description", "shortDescription", "detail", "purpose", "mission", "vision", "notice"]);
const assetFields = new Set(["src", "file", "poster"]);
const referenceGroups = {
  productIds: "products",
  relatedProductIds: "products",
  featuredProductIds: "products",
  featuredServiceIds: "services",
  featuredBulletinIds: "bulletins",
  resourceIds: "resources",
  priceTableProductId: "products",
};

const sectionLayouts = {
  products: [
    { title: "1. Basic information", open: true, keys: ["name", "slug", "category", "kind", "priceLabel", "isPlaceholder"] },
    { title: "2. Descriptions & applications", open: true, keys: ["shortDescription", "body", "applications"] },
    { title: "3. Specifications & model options", open: false, keys: ["specifications", "variantLabel", "variants", "additionalSpecifications"] },
    { title: "4. Images, gallery & linked downloads", open: false, keys: ["image", "gallery", "resourceIds", "relatedProductIds", "showInListings"] },
    { title: "5. Search metadata & identifiers", open: false, keys: ["seo", "reviewDate", "id", "categoryId"] },
  ],
  services: [
    { title: "1. Service summary", open: true, keys: ["name", "slug", "category", "shortDescription", "priceLabel", "isSample"] },
    { title: "2. Process steps & image", open: false, keys: ["image", "process", "iconLabel"] },
    { title: "3. Schedule & identifiers", open: false, keys: ["reviewDate", "id"] },
  ],
  bulletins: [
    { title: "1. Headline, category & dates", open: true, keys: ["title", "slug", "category", "publicationDate", "expiresOn", "featured", "isDemo"] },
    { title: "2. Article text & cover image", open: true, keys: ["shortDescription", "bodyFormat", "body", "image"] },
    { title: "3. Related items, search & identifiers", open: false, keys: ["cta", "productIds", "resourceIds", "seo", "reviewDate", "id"] },
  ],
  resources: [
    { title: "1. Document details", open: true, keys: ["title", "slug", "file", "description", "category", "publicationDate", "revision"] },
    { title: "2. Related products & identifiers", open: false, keys: ["productIds", "seo", "reviewDate", "id"] },
  ],
};

export function inputFor(key, value, event, { locked = false, list, required = false, suggestions = [] } = {}) {
  const attrs = { name: key, ...(list ? { list } : {}), ...(locked ? { readonly: true } : {}), ...(required ? { required: true } : {}) };
  const label = required ? `${labelOf(key)} (required)` : labelOf(key);
  const help = helperHints[key] || "";
  if (typeof value === "boolean") {
    const control = make("input", { type: "checkbox", checked: value, onchange: (input) => event(input.target.checked) });
    return make("div", { class: "full" },
      make("label", { class: "toggle" }, control, labelOf(key)),
      help ? make("p", { class: "field-help" }, help) : null);
  }
  if (options[key]) {
    const control = make("select", { name: key, onchange: (input) => event(input.target.value) }, options[key].map((item) =>
      make("option", { value: item, selected: item === value }, labelOf(item))));
    return field(label, control, false, help);
  }
  const type = typeof value === "number" ? "number" : /(?:Date|On)$/.test(key) ? "date" :
    key === "email" ? "email" : key === "phone" ? "tel" : key === "url" ? "url" : "text";
  const changed = (input) => event(type === "number" ? (input.target.value === "" ? undefined : input.target.valueAsNumber) : input.target.value);
  const control = longFields.has(key)
    ? make("textarea", { ...attrs, rows: key === "body" ? 7 : 3, oninput: changed }, value)
    : make("input", {
        ...attrs,
        type,
        value,
        step: type === "number" ? "any" : undefined,
        inputmode: key === "slug" ? "url" : type === "tel" ? "tel" : undefined,
        pattern: key === "slug" ? "[a-z0-9]+(?:-[a-z0-9]+)*" : undefined,
        title: key === "slug" ? "Use lowercase letters, numbers, and hyphens." : undefined,
        oninput: changed,
      });
  const labelElement = field(label, control, longFields.has(key), help);
  if (suggestions.length && type === "text") {
    const suggestionId = `atlas-suggestions-${Math.random().toString(36).slice(2, 9)}`;
    control.setAttribute("list", suggestionId);
    labelElement.append(make("datalist", { id: suggestionId }, suggestions.map((item) => make("option", { value: item }))));
  }
  if (type === "date" && !locked) {
    return make("div", { class: "date-field" }, labelElement, button("Use today", () => {
      const today = new Date();
      const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      control.value = localDate;
      event(localDate);
    }, "subtle-btn"));
  }
  return labelElement;
}

function mediaPathField(value, event, media = []) {
  const preview = make("div", { class: "media-path-preview", "aria-live": "polite" });
  const imageAssets = media.filter((asset) => asset.type?.startsWith("image/") || asset.originalType?.startsWith("image/"));
  const choiceGrid = make("div", { class: "media-path-choices" });
  const filterBox = make("input", { type: "search", placeholder: "Filter library images…", "aria-label": "Filter image choices" });
  const imageUrl = (item) => item.visibility === "private"
    ? `/api/media-file?id=${encodeURIComponent(item.id)}&variant=thumbnail`
    : `/api/media-file?src=${encodeURIComponent(item.src || item.id)}`;

  const control = make("input", {
    name: "src",
    type: "text",
    list: "choices-media",
    value,
    oninput: (input) => {
      event(input.target.value);
      updatePreview(input.target.value);
    },
  });

  const renderChoices = () => {
    const q = filterBox.value.trim().toLowerCase();
    const list = q ? imageAssets.filter((a) => `${a.name || ""} ${a.alt || ""} ${a.src || ""}`.toLowerCase().includes(q)) : imageAssets;
    choiceGrid.replaceChildren(...list.map((asset) => {
      const src = asset.src || asset.id;
      return make(
        "button",
        {
          type: "button",
          class: "media-path-choice",
          "data-path": src,
          "aria-pressed": src === control.value ? "true" : "false",
          onclick: () => {
            control.value = src;
            control.dispatchEvent(new Event("input", { bubbles: true }));
          },
        },
        make("img", { src: imageUrl(asset), alt: "", loading: "lazy" }),
        make("span", {}, asset.name || asset.alt || src),
      );
    }));
  };

  function updatePreview(src) {
    const item = media.find((asset) => asset.src === src || asset.id === src ||
      Object.values(asset.variants ?? {}).some((v) => v.src === src));
    for (const choice of choiceGrid.querySelectorAll("button")) {
      choice.setAttribute("aria-pressed", choice.dataset.path === src ? "true" : "false");
    }
    preview.replaceChildren();
    if (!item) {
      preview.append(make("span", { class: "media-path-empty" }, src ? "No library thumbnail available for this path." : "Choose an image below or upload one in Media library."));
      return;
    }
    const isImage = item.type?.startsWith("image/") || item.originalType?.startsWith("image/");
    const title = item.name || item.alt || item.src || item.id;
    if (!isImage) {
      preview.append(make("span", { class: "media-path-empty" }, `${title} · Document or video file.`));
      return;
    }
    preview.append(make("img", { class: "media-path-thumb", src: imageUrl(item), alt: "", loading: "lazy" }),
      make("span", { class: "media-path-name" }, title));
  }

  filterBox.addEventListener("input", renderChoices);
  renderChoices();
  updatePreview(value);
  const browse = make("details", { class: "media-path-gallery" },
    make("summary", {}, `Choose from image library (${imageAssets.length} available)`),
    filterBox,
    choiceGrid);
  return make("div", { class: "field full" },
    field("Image or media path", control, true, "Pick an image from the visual library below, or paste an approved media path."),
    preview,
    imageAssets.length ? browse : null);
}

export function createRow(section, id) {
  const today = new Date();
  const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const defaults = {
    products: { name: "", shortDescription: "", category: "", categoryId: "", kind: "electrical", isPlaceholder: false, image: null },
    services: { name: "", shortDescription: "", iconLabel: "", isSample: false },
    bulletins: { title: "", shortDescription: "", category: "News", publicationDate: localDate, body: "", bodyFormat: "plain", image: null, featured: false, isDemo: false },
    resources: { title: "", description: "", file: "", publicationDate: localDate },
  };
  const row = { id, slug: id, ...defaults[section] };
  if (section === "products") row.cta = { label: "View product information", href: `/products/${id}` };
  return row;
}

export function editor(value, schemaKey, context) {
  const wrapper = make("div", { class: "fields" });
  const changed = () => context.change();
  const topLevelCollection = ["products", "services", "bulletins", "resources"].includes(schemaKey);
  let automaticSlug = topLevelCollection &&
    value.slug === value.id && value.id?.startsWith("new-") && !(value.name || value.title);
  let lastAutoCategoryId = topLevelCollection ? toSlug(value.category || "") : "";

  function buildFieldNode(key, item, available, technicalBucket) {
    const assign = (newValue) => {
      value[key] = newValue;
      if (key === "slug") automaticSlug = false;
      if (automaticSlug && ["name", "title"].includes(key)) {
        const base = toSlug(newValue);
        if (base) {
          let slug = base;
          let suffix = 2;
          while ((context.existingSlugs ?? []).includes(slug)) slug = `${base}-${suffix++}`;
          value.slug = slug;
          if (schemaKey === "products" && value.cta) value.cta = { label: "View product information", href: `/products/${slug}` };
          const slugField = wrapper.querySelector('[name="slug"]');
          if (slugField) slugField.value = slug;
        }
      }
      if (schemaKey === "products" && key === "category") {
        const nextCatId = toSlug(newValue);
        if (!value.categoryId || value.categoryId === lastAutoCategoryId) {
          value.categoryId = nextCatId;
          lastAutoCategoryId = nextCatId;
          const catIdInput = wrapper.querySelector('[name="categoryId"]');
          if (catIdInput) catIdInput.value = nextCatId;
        }
      }
      if (schemaKey === "products" && key === "slug" && value.cta) {
        value.cta = { label: "View product information", href: `/products/${newValue}` };
      }
      if (schemaKey === "image" && key === "src" && !value.alt) {
        const asset = context.media?.find((m) => m.src === newValue);
        if (asset?.alt) {
          value.alt = asset.alt;
          const altField = wrapper.querySelector('[name="alt"]');
          if (altField) altField.value = asset.alt;
        }
      }
      changed();
    };

    if (item === null) {
      return make("div", { class: "full" },
        button(key === "image" ? "Attach image from library" : `Add ${labelOf(key).toLowerCase()}`, () => {
          assign(structuredClone(blankImage));
          redraw();
        }),
        key === "image" ? make("p", { class: "small" }, "Upload new images under Media library, or choose an existing library image.") : null);
    }
    if (typeof item === "object") {
      const details = make("details", { class: "editor-collapse", open: ["variants", "specifications", "image", "cta"].includes(key) && schemaKey !== "products" },
        make("summary", {}, labelOf(key)),
        editor(item, key, context));
      if (Object.hasOwn(available, key) || key === "image") {
        details.append(make("div", { class: "section-space" }, button(`Remove ${labelOf(key).toLowerCase()}`, () => {
          if (key === "image" && ["products", "bulletins"].includes(schemaKey)) value[key] = null;
          else delete value[key];
          changed();
          redraw();
        }, "subtle-btn")));
      }
      return details;
    }
    const list = assetFields.has(key) ? "choices-media" : referenceGroups[key] ? `choices-${referenceGroups[key]}` : undefined;
    const required = (schemaKey === "bulletins" && ["title", "shortDescription", "category", "publicationDate"].includes(key)) ||
      (schemaKey === "products" && ["name", "slug", "category", "shortDescription"].includes(key)) ||
      (schemaKey === "resources" && ["title", "slug", "file", "description"].includes(key));
    const control = key === "src" && list === "choices-media" && Array.isArray(context.media)
      ? mediaPathField(item, assign, context.media)
      : inputFor(key, item, assign, {
          locked: key === "id" && ["products", "services", "bulletins", "resources"].includes(schemaKey),
          list,
          required,
          suggestions: key === "category" ? context.categories ?? [] : [],
        });
    if (Object.hasOwn(available, key)) {
      return make("div", { class: longFields.has(key) ? "full" : "" },
        control,
        button(`Remove ${labelOf(key).toLowerCase()}`, () => {
          delete value[key];
          changed();
          redraw();
        }, "subtle-btn section-space"));
    }
    if (["id", "categoryId"].includes(key) && technicalBucket) {
      technicalBucket.push(control);
      return null;
    }
    return control;
  }

  function redraw() {
    wrapper.replaceChildren();
    if (Array.isArray(value)) {
      const examples = rowExamples[schemaKey];
      value.forEach((item, index) => {
        const move = make("div", { class: "actions" },
          make("button", { class: "button", type: "button", disabled: index === 0,
            onclick: () => { [value[index - 1], value[index]] = [value[index], value[index - 1]]; changed(); redraw(); } }, "Move up"),
          make("button", { class: "button", type: "button", disabled: index === value.length - 1,
            onclick: () => { [value[index], value[index + 1]] = [value[index + 1], value[index]]; changed(); redraw(); } }, "Move down"));
        const remove = button("Remove item", async () => {
          const ok = await confirmDialog({
            title: "Remove entry from draft?",
            body: "This removes the item from your local draft. Changes stay private until reviewed and approved.",
            confirmLabel: "Remove item",
            dangerous: true,
          });
          if (!ok) return;
          value.splice(index, 1);
          changed();
          redraw();
        }, "danger");
        if (item && typeof item === "object") {
          wrapper.append(make("fieldset", {}, make("legend", {}, item.name || item.title || item.label || `Entry ${index + 1}`),
            editor(item, schemaKey, context), make("div", { class: "section-space actions" }, move, remove)));
        } else {
          const label = referenceGroups[schemaKey] ? "Linked record" : "Entry";
          const list = referenceGroups[schemaKey] ? `choices-${referenceGroups[schemaKey]}` : undefined;
          wrapper.append(field(label, make("input", { value: item, list, oninput: (event) => { value[index] = event.target.value; changed(); } })),
            make("div", { class: "actions" }, move, remove));
        }
      });
      if (schemaKey !== "actions") {
        wrapper.append(make("div", { class: "full" }, button("Add another entry", () => {
          value.push(structuredClone(examples ?? ""));
          changed();
          redraw();
        })));
      }
      return;
    }

    const available = { ...(optional[schemaKey] ?? (schemaKey.startsWith("/") ? optional.seo : {})) };
    if (topLevelCollection) delete available.order;
    const technical = [];
    const layoutGroups = sectionLayouts[schemaKey];

    if (layoutGroups) {
      const renderedKeys = new Set();
      for (const group of layoutGroups) {
        const nodes = [];
        for (const key of group.keys) {
          if (!Object.hasOwn(value, key) || (topLevelCollection && key === "order") ||
              (schemaKey === "products" && ["cta", "pinned", "spotlight"].includes(key)) ||
              key === "publication" || key === "schemaVersion") continue;
          renderedKeys.add(key);
          const node = buildFieldNode(key, value[key], available, null);
          if (node) nodes.push(node);
        }
        if (nodes.length) {
          wrapper.append(make("details", { class: "editor-section", open: group.open },
            make("summary", {}, group.title),
            make("div", { class: "fields" }, nodes)));
        }
      }
      const leftover = [];
      for (const [key, item] of Object.entries(value)) {
        if (renderedKeys.has(key) || (topLevelCollection && key === "order") ||
            (schemaKey === "products" && ["cta", "pinned", "spotlight"].includes(key)) ||
            key === "publication" || key === "schemaVersion") continue;
        const node = buildFieldNode(key, item, available, technical);
        if (node) leftover.push(node);
      }
      if (leftover.length) wrapper.append(...leftover);
    } else {
      for (const [key, item] of Object.entries(value)) {
        if ((topLevelCollection && key === "order") || (schemaKey === "products" && ["cta", "pinned", "spotlight"].includes(key)) ||
            key === "publication" || key === "schemaVersion") continue;
        const node = buildFieldNode(key, item, available, technical);
        if (node) wrapper.append(node);
      }
    }

    const fields = Object.entries(available).filter(([key]) => !Object.hasOwn(value, key));
    if (fields.length) {
      const select = make("select", { onchange: (event) => {
        if (!event.target.value) return;
        value[event.target.value] = structuredClone(available[event.target.value]);
        changed();
        redraw();
      } }, make("option", { value: "" }, "Choose an optional field…"), fields.map(([key]) => make("option", { value: key }, labelOf(key))));
      wrapper.append(make("details", { class: "editor-collapse" }, make("summary", {}, "Add optional information"),
        field("Optional section or field", select, true)));
    }
    if (technical.length) {
      wrapper.append(make("details", { class: "editor-collapse" },
        make("summary", {}, "Internal identifiers (advanced)"),
        make("div", { class: "fields" }, technical)));
    }
  }
  redraw();
  return wrapper;
}
