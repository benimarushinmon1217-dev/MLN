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
  products: "Products", services: "Services", bulletins: "Bulletin", resources: "Resources", homepage: "Homepage",
  company: "Company introduction", aboutPage: "About page", contactPage: "Contact and office", navigation: "Navigation",
  productsPage: "Products page", servicesPage: "Services page", bulletinPage: "Bulletin page", settings: "Search and SEO",
};

const textNames = {
  name: "Name", slug: "URL slug", id: "Stable ID", src: "Media path", alt: "Alternative text", seo: "SEO metadata",
  shortDescription: "Short description", cta: "Call to action", priceLabel: "Price label", categoryId: "Category ID", noIndex: "Exclude from search engines",
  isDemo: "Sample announcement", isSample: "Sample service", isPlaceholder: "Concept or placeholder", url: "URL", file: "Download path",
};
const labelOf = (key) => textNames[key] || String(key).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (letter) => letter.toUpperCase());
const variant = { id: "", name: "", specifications: {} };
const blankImage = { src: "", alt: "" };
const blankLink = { label: "", href: "" };
const seo = {};
const optional = {
  products: { priceLabel: "", order: 0, reviewDate: "", showInListings: true, pinned: false, spotlight: false, body: "", cta: blankLink,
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

export function inputFor(key, value, event, { locked = false, list } = {}) {
  const attrs = { name: key, ...(list ? { list } : {}), ...(locked ? { readonly: true } : {}) };
  if (typeof value === "boolean") {
    const control = make("input", { type: "checkbox", checked: value, onchange: (input) => event(input.target.checked) });
    return make("label", { class: "field toggle" }, control, key);
  }
  if (options[key]) {
    const control = make("select", { name: key, onchange: (input) => event(input.target.value) }, options[key].map((item) =>
      make("option", { value: item, selected: item === value }, labelOf(item))));
    return field(labelOf(key), control);
  }
  const type = typeof value === "number" ? "number" : /(?:Date|On)$/.test(key) ? "date" : "text";
  const changed = (input) => event(type === "number" ? (input.target.value === "" ? undefined : input.target.valueAsNumber) : input.target.value);
  const control = longFields.has(key) ? make("textarea", { ...attrs, rows: key === "body" ? 8 : 3, oninput: changed }, value) :
    make("input", { ...attrs, type, value, step: type === "number" ? "any" : undefined, oninput: changed });
  return field(labelOf(key), control, longFields.has(key));
}

export function createRow(section, id) {
  const defaults = {
    products: { name: "", shortDescription: "", category: "", categoryId: "", kind: "electrical", isPlaceholder: false, image: null },
    services: { name: "", shortDescription: "", iconLabel: "", isSample: false },
    bulletins: { title: "", shortDescription: "", category: "", publicationDate: "", image: null, featured: false, isDemo: false },
    resources: { title: "", description: "", file: "" },
  };
  return { id, slug: id, ...defaults[section] };
}

export function editor(value, schemaKey, context) {
  const wrapper = make("div", { class: "fields" });
  const changed = () => context.change();

  function redraw() {
    wrapper.replaceChildren();
    if (Array.isArray(value)) {
      const examples = rowExamples[schemaKey];
      value.forEach((item, index) => {
        const remove = button("Remove entry", () => {
          if (!window.confirm("Remove this entry from the draft?")) return;
          value.splice(index, 1);
          changed();
          redraw();
        });
        if (item && typeof item === "object") {
          wrapper.append(make("fieldset", {}, make("legend", {}, item.name || item.title || item.label || `Entry ${index + 1}`),
            editor(item, schemaKey, context), make("div", { class: "section-space" }, remove)));
        } else {
          const label = referenceGroups[schemaKey] ? "Related record ID" : "Entry";
          const list = referenceGroups[schemaKey] ? `choices-${referenceGroups[schemaKey]}` : undefined;
          wrapper.append(field(label, make("input", { value: item, list, oninput: (event) => { value[index] = event.target.value; changed(); } })), remove);
        }
      });
      if (schemaKey !== "actions") wrapper.append(button("Add entry", () => {
        value.push(structuredClone(examples ?? ""));
        changed();
        redraw();
      }));
      return;
    }
    const available = optional[schemaKey] ?? (schemaKey.startsWith("/") ? optional.seo : {});
    for (const [key, item] of Object.entries(value)) {
      if (key === "publication") continue;
      const assign = (newValue) => { value[key] = newValue; changed(); };
      if (item === null) {
        wrapper.append(make("div", { class: "full" }, button(`Add ${labelOf(key).toLowerCase()}`, () => { assign(structuredClone(blankImage)); redraw(); })));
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
        const control = inputFor(key, item, assign, { locked: key === "id" && ["products", "services", "bulletins", "resources"].includes(schemaKey), list });
        if (Object.hasOwn(available, key)) {
          wrapper.append(make("div", { class: longFields.has(key) ? "full" : "" }, control, button(`Clear ${labelOf(key).toLowerCase()}`, () => {
            delete value[key]; changed(); redraw();
          })));
        } else wrapper.append(control);
      }
    }
    const fields = Object.entries(available).filter(([key]) => !Object.hasOwn(value, key));
    if (fields.length) {
      const select = make("select", { onchange: (event) => {
        if (!event.target.value) return;
        value[event.target.value] = structuredClone(available[event.target.value]);
        changed(); redraw();
      } }, make("option", { value: "" }, "Select a field…"), fields.map(([key]) => make("option", { value: key }, labelOf(key))));
      wrapper.append(field("Add an optional field", select, true));
    }
  }
  redraw();
  return wrapper;
}
