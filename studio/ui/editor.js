export const make = (tag, attributes = {}, ...children) => {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === null || value === false) continue;
    if (name === "class") element.className = value;
    else if (name.startsWith("on")) element.addEventListener(name.slice(2), value);
    else element.setAttribute(name, value === true ? "" : String(value));
  }
  for (const child of children.flat(Infinity)) if (child !== undefined && child !== null) element.append(child);
  return element;
};

export function button(label, click, style = "") {
  return make("button", { class: `button ${style}`, type: "button", onclick: click }, label);
}

let fieldNumber = 0;

export function field(label, element, full = false) {
  const labelId = `atlas-field-${++fieldNumber}`;
  element.setAttribute("aria-labelledby", labelId);
  return make("label", { class: `field ${full ? "full" : ""}` }, make("span", { id: labelId }, label), element);
}

export const displayNames = {
  products: "Products", services: "Services", bulletins: "News", resources: "Downloads", homepage: "Homepage",
  company: "Company details", aboutPage: "About page", contactPage: "Contact details", navigation: "Menu links",
  productsPage: "Products page", servicesPage: "Services page", bulletinPage: "News page", settings: "Search visibility",
};

const textNames = {
  name: "Name", slug: "Page address", id: "Record ID", src: "Media path", alt: "Alternative text", seo: "SEO metadata",
  shortDescription: "Short description", kind: "Product type", bodyFormat: "Article format", cta: "Call to action", priceLabel: "Price label", categoryId: "Category ID", noIndex: "Exclude from search engines",
  isDemo: "Sample announcement", isSample: "Sample service", isPlaceholder: "Concept or placeholder", url: "URL", file: "Download path",
};
const labelOf = (key) => textNames[key] || String(key).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (letter) => letter.toUpperCase());
const variant = { id: "", name: "", specifications: {} };
const blankImage = { src: "", alt: "" };
const blankLink = { label: "", href: "" };
const seo = {};
const optional = {
  products: { priceLabel: "", reviewDate: "", showInListings: true, body: "",
    relatedProductIds: [], resourceIds: [], gallery: [], seo, variantLabel: "", variants: [], specifications: {},
    additionalSpecifications: [], applications: [] },
  services: { priceLabel: "", iconLabel: "", order: 0, reviewDate: "", category: "", image: blankImage, process: [], isSample: false },
  bulletins: { order: 0, reviewDate: "", expiresOn: "", body: "", bodyFormat: "plain", cta: blankLink, resourceIds: [], productIds: [], seo },
  resources: { category: "", publicationDate: "", reviewDate: "", order: 0, revision: "", productIds: [], seo },
  homepage: { featuredProductIds: [], featuredServiceIds: [], featuredBulletinIds: [],
    visibility: { audiences: true, company: true, products: true, services: true, bulletin: true, finalCta: true } },
  aboutPage: { tagline: "", showLeadership: false, showRegistration: false, showCertificate: false, video: { src: "", poster: "", label: "" } },
  productsPage: { priceTableProductId: "", packageOptions: [] }, servicesPage: { process: [] },
  contactPage: { links: [], officeImage: blankImage }, settings: { indexable: true, socialImage: blankImage, pageSeo: {} },
  hero: { image: blankImage }, paths: { image: blankImage }, variants: { priceLabel: "", flyerGuidance: "" }, gallery: { caption: "" },
  seo: { title: "", description: "", image: blankImage, noIndex: false },
  specifications: { capacitance: 0, ratedVoltage: 0, frequency: 0, tolerance: 0, phase: "", packCount: 0 },
  pageSeo: Object.fromEntries(["/", "/about/", "/products/", "/services/", "/bulletin/", "/contact/", "/resources/", "/products/compare/", "/products/finder/"].map((route) => [route, {}])),
};

const rowExamples = {
  variants: variant, gallery: blankImage, values: { title: "", description: "" }, process: { title: "", description: "" },
  paths: { title: "", audience: "", description: "", action: blankLink }, leadership: { name: "", position: "", image: blankImage },
  registration: { label: "", value: "" }, fields: { label: "", value: "" }, additionalSpecifications: { label: "", value: "" },
  links: blankLink, navigation: blankLink, packageOptions: { name: "", price: "", tier: "silver", label: "" },
};
const options = { kind: ["electrical", "supplement"], bodyFormat: ["plain", "markdown"], tier: ["silver", "gold", "diamond"] };
const longFields = new Set(["body", "description", "shortDescription", "detail", "purpose", "mission", "vision", "notice"]);
const assetFields = new Set(["src", "file", "poster"]);
const referenceGroups = { productIds: "products", relatedProductIds: "products", featuredProductIds: "products",
  featuredServiceIds: "services", featuredBulletinIds: "bulletins", resourceIds: "resources", priceTableProductId: "products" };

export function inputFor(key, value, event, { locked = false, list, required = false, suggestions = [] } = {}) {
  const attrs = { name: key, ...(list ? { list } : {}), ...(locked ? { readonly: true } : {}), ...(required ? { required: true } : {}) };
  const label = required ? `${labelOf(key)} (required)` : labelOf(key);
  if (typeof value === "boolean") {
    const control = make("input", { type: "checkbox", checked: value, onchange: (input) => event(input.target.checked) });
    return make("label", { class: "field toggle" }, control, labelOf(key));
  }
  if (options[key]) {
    const control = make("select", { name: key, onchange: (input) => event(input.target.value) }, options[key].map((item) =>
      make("option", { value: item, selected: item === value }, labelOf(item))));
    return field(label, control);
  }
  const type = typeof value === "number" ? "number" : /(?:Date|On)$/.test(key) ? "date" :
    key === "email" ? "email" : key === "phone" ? "tel" : key === "url" ? "url" : "text";
  const changed = (input) => event(type === "number" ? (input.target.value === "" ? undefined : input.target.valueAsNumber) : input.target.value);
  const control = longFields.has(key) ? make("textarea", { ...attrs, rows: key === "body" ? 8 : 3, oninput: changed }, value) :
    make("input", { ...attrs, type, value, step: type === "number" ? "any" : undefined,
      inputmode: key === "slug" ? "url" : type === "tel" ? "tel" : undefined,
      pattern: key === "slug" ? "[a-z0-9]+(?:-[a-z0-9]+)*" : undefined,
      title: key === "slug" ? "Use lowercase letters, numbers, and hyphens." : undefined,
      oninput: changed });
  const labelElement = field(label, control, longFields.has(key));
  if (suggestions.length && type === "text") {
    const suggestionId = `atlas-suggestions-${++fieldNumber}`;
    control.setAttribute("list", suggestionId);
    labelElement.append(make("datalist", { id: suggestionId }, suggestions.map((item) => make("option", { value: item }))));
  }
  if (type === "date" && !locked) return make("div", { class: "date-field" }, labelElement, button("Use today", () => {
    const today = new Date();
    const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    control.value = localDate;
    event(localDate);
  }));
  return labelElement;
}

function mediaPathField(value, event, media = []) {
  const labelId = `atlas-field-${++fieldNumber}`;
  const preview = make("div", { class: "media-path-preview", "aria-live": "polite" });
  const imageAssets = media.filter((asset) => asset.type?.startsWith("image/") || asset.originalType?.startsWith("image/"));
  const choiceGrid = make("div", { class: "media-path-choices" });
  const imageUrl = (item) => item.visibility === "private"
    ? `/api/media-file?id=${encodeURIComponent(item.id)}&variant=thumbnail`
    : `/api/media-file?src=${encodeURIComponent(item.src || item.id)}`;
  const updatePreview = (src) => {
    const item = media.find((asset) => asset.src === src || asset.id === src ||
      Object.values(asset.variants ?? {}).some((variant) => variant.src === src));
    for (const choice of choiceGrid.querySelectorAll("button")) {
      choice.setAttribute("aria-pressed", choice.dataset.path === src ? "true" : "false");
    }
    preview.replaceChildren();
    if (!item) {
      preview.append(make("span", { class: "media-path-empty" }, src ? "No preview found in the media library for this path." : "Choose an image path to see its preview."));
      return;
    }
    const isImage = item.type?.startsWith("image/") || item.originalType?.startsWith("image/");
    const title = item.name || item.alt || item.src || item.id;
    if (!isImage) {
      preview.append(make("span", { class: "media-path-empty" }, `${title} · This file is not an image.`));
      return;
    }
    preview.append(make("img", { class: "media-path-thumb", src: imageUrl(item), alt: "", loading: "lazy" }),
      make("span", { class: "media-path-name" }, title));
  };
  const control = make("input", { name: "src", type: "text", list: "choices-media", value, "aria-labelledby": labelId,
    oninput: (input) => { event(input.target.value); updatePreview(input.target.value); } });
  for (const asset of imageAssets) {
    const src = asset.src || asset.id;
    choiceGrid.append(make("button", { type: "button", class: "media-path-choice", "data-path": src,
      "aria-pressed": src === value ? "true" : "false", onclick: () => {
        control.value = src;
        control.dispatchEvent(new Event("input", { bubbles: true }));
      } },
    make("img", { src: imageUrl(asset), alt: "", loading: "lazy" }),
    make("span", {}, asset.name || asset.alt || src)));
  }
  updatePreview(value);
  const browse = make("details", { class: "media-path-gallery" },
    make("summary", {}, `Browse image previews (${imageAssets.length})`), choiceGrid);
  return make("div", { class: "field full" }, make("span", { id: labelId }, "Media path"),
    make("div", { class: "media-path-picker" }, control, preview, imageAssets.length ? browse : null));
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

  function redraw() {
    wrapper.replaceChildren();
    if (Array.isArray(value)) {
      const examples = rowExamples[schemaKey];
      value.forEach((item, index) => {
        const move = make("div", { class: "actions" },
          make("button", { class: "button", type: "button", disabled: index === 0,
            onclick: () => { [value[index - 1], value[index]] = [value[index], value[index - 1]]; changed(); redraw(); } }, "↑ Move up"),
          make("button", { class: "button", type: "button", disabled: index === value.length - 1,
            onclick: () => { [value[index], value[index + 1]] = [value[index + 1], value[index]]; changed(); redraw(); } }, "↓ Move down"));
        const remove = button("Remove item", () => {
          if (!window.confirm("Remove this item from the draft?")) return;
          value.splice(index, 1);
          changed();
          redraw();
        });
        if (item && typeof item === "object") {
          wrapper.append(make("fieldset", {}, make("legend", {}, item.name || item.title || item.label || `Entry ${index + 1}`),
            editor(item, schemaKey, context), make("div", { class: "section-space" }, move, remove)));
        } else {
          const label = referenceGroups[schemaKey] ? "Related record ID" : "Entry";
          const list = referenceGroups[schemaKey] ? `choices-${referenceGroups[schemaKey]}` : undefined;
          wrapper.append(field(label, make("input", { value: item, list, oninput: (event) => { value[index] = event.target.value; changed(); } })), move, remove);
        }
      });
      if (schemaKey !== "actions") wrapper.append(button("Add another", () => {
        value.push(structuredClone(examples ?? ""));
        changed();
        redraw();
      }));
      return;
    }
    const available = { ...(optional[schemaKey] ?? (schemaKey.startsWith("/") ? optional.seo : {})) };
    if (topLevelCollection) delete available.order;
    const technical = [];
    for (const [key, item] of Object.entries(value)) {
      if (topLevelCollection && key === "order") continue;
      if (schemaKey === "products" && ["cta", "pinned", "spotlight"].includes(key)) continue;
      if (key === "publication") continue;
      const assign = (newValue) => {
        value[key] = newValue;
        if (key === "slug") automaticSlug = false;
        if (automaticSlug && ["name", "title"].includes(key)) {
          const base = String(newValue).normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
            .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 85).replace(/-$/g, "");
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
        if (schemaKey === "products" && key === "slug" && value.cta) {
          value.cta = { label: "View product information", href: `/products/${newValue}` };
        }
        if (schemaKey === "image" && key === "src" && !value.alt) {
          const asset = context.media?.find((item) => item.src === newValue);
          if (asset?.alt) {
            value.alt = asset.alt;
            const altField = wrapper.querySelector('[name="alt"]');
            if (altField) altField.value = asset.alt;
          }
        }
        changed();
      };
      if (item === null) {
        wrapper.append(make("div", { class: "full" }, button(key === "image" ? "Attach image from library" : `Add ${labelOf(key).toLowerCase()}`, () => { assign(structuredClone(blankImage)); redraw(); }),
          key === "image" ? make("p", { class: "small" }, "Upload under Content → Images & files, then select the image here.") : null));
      } else if (typeof item === "object") {
        const details = make("details", { class: "editor-collapse" }, make("summary", {}, labelOf(key)), editor(item, key, context));
        if (Object.hasOwn(available, key) || key === "image") details.append(make("div", { class: "section-space" }, button(`Clear ${labelOf(key).toLowerCase()}`, () => {
          if (key === "image" && ["products", "bulletins"].includes(schemaKey)) value[key] = null;
          else delete value[key];
          changed(); redraw();
        })));
        wrapper.append(details);
      } else if (key !== "schemaVersion") {
        const list = assetFields.has(key) ? "choices-media" : referenceGroups[key] ? `choices-${referenceGroups[key]}` : undefined;
        const required = schemaKey === "bulletins" && ["title", "shortDescription", "category", "publicationDate"].includes(key);
        const control = key === "src" && list === "choices-media" && Array.isArray(context.media)
          ? mediaPathField(item, assign, context.media)
          : inputFor(key, item, assign, { locked: key === "id" && ["products", "services", "bulletins", "resources"].includes(schemaKey), list, required,
            suggestions: key === "category" ? context.categories ?? [] : [] });
        if (Object.hasOwn(available, key)) {
          wrapper.append(make("div", { class: longFields.has(key) ? "full" : "" }, control, button(`Clear ${labelOf(key).toLowerCase()}`, () => {
            delete value[key]; changed(); redraw();
          })));
        } else if (["id", "categoryId"].includes(key)) technical.push(control);
        else wrapper.append(control);
      }
    }
    const fields = Object.entries(available).filter(([key]) => !Object.hasOwn(value, key));
    if (fields.length) {
      const select = make("select", { onchange: (event) => {
        if (!event.target.value) return;
        value[event.target.value] = structuredClone(available[event.target.value]);
        changed(); redraw();
      } }, make("option", { value: "" }, "Choose a detail…"), fields.map(([key]) => make("option", { value: key }, labelOf(key))));
      wrapper.append(make("details", { class: "editor-collapse" }, make("summary", {}, "Add more details (optional)"),
        field("Choose a detail", select, true)));
    }
    if (technical.length) wrapper.append(make("details", { class: "editor-collapse" },
      make("summary", {}, "Record identifiers (advanced)"), technical));
  }
  redraw();
  return wrapper;
}
