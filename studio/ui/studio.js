import { button, createRow, displayNames, editor, field, make } from "/editor.js";

const main = document.querySelector("main");
const notice = document.querySelector("#notice");
const navigation = document.querySelector("#navigation");
const groups = {
  Workspace: { overview: "Overview", products: "Products", services: "Services", bulletins: "Bulletin", company: "Company", homepage: "Homepage", media: "Media library", resources: "Resource library", settings: "SEO and navigation" },
  Operations: { preview: "Website preview", publishing: "Publishing", synchronization: "Synchronization" },
  Tools: { diagnostics: "Command center", marketing: "Marketing", reports: "Reports" },
  System: { backup: "Backup and recovery", config: "Configuration", docs: "Documentation" },
};
const names = Object.assign({}, ...Object.values(groups));
const collectionKeys = ["products", "services", "bulletins", "resources"];
const selected = {};
const stateLabels = { ready: "Ready to publish", draft: "Saved privately", withdraw: "Pending withdrawal", archived: "Archived", published: "Published source",
  local: "Local revision recorded", "git-accepted": "Git accepted", "remote-building": "Remote build running", "remote-failed": "Remote build failed", deployed: "Deployed", "live-verified": "Live routes verified", publishing: "Interrupted approval can resume" };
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
const jobState = () => make("p", { role: "status", class: "form-note", "data-job-state": true }, currentJob ? `${currentJob.operation} is running.` : "");
const human = (key) => key.replace(/([A-Z])/g, " $1").toLowerCase().replace(/^./, (letter) => letter.toUpperCase());

async function api(path, data, file = false) {
  const response = await fetch(`/api/${path}${file ? "?download=ticket" : ""}`, data === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!response.ok) throw new Error((await response.json()).error);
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

function confirmText(expected) {
  return new Promise((resolve) => {
    const input = make("input", { autocomplete: "off", required: true });
    const dialog = make("dialog", { class: "panel", "aria-labelledby": "confirm-heading" });
    const form = make("form", { method: "dialog", onsubmit: (event) => { event.preventDefault(); dialog.close(input.value); } },
      make("h2", { id: "confirm-heading" }, "Confirm this operation"),
      make("p", {}, `Enter ${expected} to continue.`), field("Confirmation", input),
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
  if (key && model.decisions[key] === "ready") {
    model.decisions[key] = "draft";
    const selector = document.getElementById("publication-choice");
    if (selector) selector.value = "draft";
  }
  generation++;
  refreshSaveNote("Unsaved changes");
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
  message(`${operation.replaceAll("-", " ")} started.`);
  setTimeout(poll, 350);
}

function updateJobStatus() {
  for (const element of document.querySelectorAll("[data-job-state]")) {
    element.replaceChildren();
    if (!currentJob) continue;
    element.append(`${currentJob.operation.replaceAll("-", " ")} is running. `);
    if (currentJob.log) element.append(currentJob.log.trim().split("\n").at(-1), " ");
    if (currentJob.cancelable) element.append(button("Cancel operation", () => run(() => api("jobs/cancel", { id: currentJob.id }))));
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
  if (ended) message(ended.error || `${ended.operation.replaceAll("-", " ")} ${ended.state}.`, ended.state === "failed");
  if (["approve-release", "sync-drafts"].includes(previous.operation) && generation === savedGeneration) model = await api("draft");
  if (![...collectionKeys, "company", "homepage", "settings"].includes(route)) await show(false);
}

function libraryChoices(media) {
  const lists = collectionKeys.map((key) => make("datalist", { id: `choices-${key}` }, model.content[key].map((item) => make("option", { value: item.id }, item.name || item.title || item.id))));
  lists.push(make("datalist", { id: "choices-media" }, media.map((item) => make("option", { value: item.src || item.id }, item.alt || item.name || item.src || item.id))));
  return lists;
}

function engine(key, value, schema, title) {
  const status = model.decisions[key] || (key.includes("/") && !model.base[key.split("/")[0]].some((item) => item.id === key.split("/")[1]) ? "draft" : "published");
  const options = ["published", "draft", "ready", ...(key.includes("/") ? ["withdraw", "archived"] : [])];
  const choice = make("select", { id: "publication-choice", onchange: (event) => run(async () => {
    const next = event.target.value;
    if (["withdraw", "archived"].includes(next) && !(await confirmText(next === "withdraw" ? "WITHDRAW" : "ARCHIVE"))) { event.target.value = status; return; }
    if (next === "published") delete model.decisions[key];
    else model.decisions[key] = next;
    changed();
    await save();
  }) }, options.map((option) => make("option", { value: option, selected: option === status }, stateLabels[option])));
  return panel(make("h2", {}, title), field("Publication choice", choice), make("div", { class: "section-space" }, editor(value, schema, { change: () => changed(key) })),
    make("p", { class: "form-note", role: "status", "data-save-state": true }, model.savedAt ? `Saved locally ${dateTime(model.savedAt)}` : "Edits autosave to this workstation."),
    actions(button("Save draft", () => run(async () => { await save(); message("Draft saved locally."); }), "primary"), link("Preview workspace", "#preview")));
}

async function workspaceContent(sections) {
  const key = selected[route] || sections[0];
  const library = await api("library");
  return [heading(names[route], "Edit structured copy and choose when each section is ready for review."), libraryChoices([...library.managed, ...library.existing]),
    make("div", { class: "editor-grid" }, panel(make("h2", {}, "Sections"), sections.map((section) => make("button", {
      class: "record-button", type: "button", "aria-current": section === key ? "true" : undefined,
      onclick: () => run(async () => { await save(); selected[route] = section; await show(false); }),
    }, displayNames[section]))), engine(key, model.content[key], key, displayNames[key]))];
}

function newId(section, prefix) {
  const existing = new Set(model.content[section].map((item) => item.id));
  let number = 1;
  while (existing.has(`${prefix}-${number}`)) number++;
  return `${prefix}-${number}`;
}

async function collection(section) {
  const records = model.content[section];
  const title = displayNames[section];
  const record = records.find((item) => item.id === selected[section]) || records[0];
  const library = await api("library");
  async function add(copy) {
    await save();
    const id = newId(section, copy?.id ? `${copy.id.slice(0, 60)}-copy` : `new-${section.slice(0, -1)}`);
    const item = copy ? { ...structuredClone(copy), id, slug: id } : createRow(section, id);
    model.content[section].push(item);
    model.decisions[`${section}/${id}`] = "draft";
    selected[section] = id;
    changed();
    await save();
    await show(false);
    main.querySelector("[name=name], [name=title]")?.focus();
  }
  return [heading(title, "Choose a record to edit. Publication requires a separate release review.", button("New record", () => run(() => add()), "primary"),
    record ? button("Duplicate record", () => run(() => add(record))) : null), libraryChoices([...library.managed, ...library.existing]),
    make("div", { class: "editor-grid" }, panel(make("h2", {}, "Records"), records.length ? records.map((item) => make("button", { class: "record-button", type: "button",
      "aria-current": item === record ? "true" : undefined, onclick: () => run(async () => { await save(); selected[section] = item.id; await show(false); }) },
    item.title || item.name || item.id, make("span", { class: "small" }, stateLabels[model.decisions[`${section}/${item.id}`] || "published"]))) : make("p", { class: "small" }, "No records yet.")),
    record ? engine(`${section}/${record.id}`, record, section, record.title || record.name || record.id) : panel(make("h2", {}, "No selection"), "Create a record to start editing."))];
}

async function overview() {
  const [{ outcomes }, releases] = await Promise.all([api("jobs"), api("releases")]);
  return [heading("Workspace overview", "Manage MLN showroom content and review operational work from this workstation.", link("Open draft preview", "#preview", "primary")),
    make("div", { class: "grid metrics" }, collectionKeys.map((key) => make("div", { class: "panel metric" }, make("strong", {}, String(model.content[key].length)), make("a", { href: `#${key}` }, names[key])))),
    make("div", { class: "section-space" }, grid(panel(make("h2", {}, "Draft workflow"),
      make("p", {}, `${Object.values(model.decisions).filter((choice) => choice === "ready" || choice === "withdraw" || choice === "archived").length} changes selected for review.`),
      make("p", { class: "small" }, model.savedAt ? `Last saved ${dateTime(model.savedAt)}` : "No local draft changes have been saved."), link("Review publication", "#publishing")),
    panel(make("h2", {}, "Latest activity"), releases[0] ? make("p", {}, "Release ", badge(releases[0].state)) : make("p", { class: "small" }, "No release has been prepared."),
      outcomes[0] ? make("p", { class: "small" }, `${outcomes[0].operation.replaceAll("-", " ")} · ${outcomes[0].state}`) : make("p", { class: "small" }, "Completed operations will appear here."))))];
}

async function preview() {
  const choices = ["/", "/about/", "/products/", "/services/", "/bulletin/", "/contact/", "/resources/", "/search/",
    ...model.content.products.map((item) => `/products/${item.slug}/`), ...model.content.bulletins.map((item) => `/bulletin/${item.slug}/`),
    ...model.content.resources.map((item) => `/resources/${item.slug}/`)];
  const select = make("select", { onchange: (event) => { previewRoute = event.target.value; run(() => show(false)); } }, choices.map((item) => make("option", { value: item, selected: item === previewRoute }, item)));
  const frame = await api(`preview?path=${encodeURIComponent(previewRoute)}`).catch(() => null);
  return [heading("Website preview", "Render the showroom templates in a private browser session."),
    panel(actions(button("Build draft preview", () => run(() => start("draft-preview")), "primary"), button("Build approved preview", () => run(() => start("approved-preview"))),
      ...(frame ? [button("Close preview", () => run(() => start("close-preview")))] : [])), jobState(),
    make("div", { class: "fields" }, field("Page to preview", select), field("Viewport", make("select", { onchange: (event) => { previewPhone = event.target.value === "phone"; document.querySelector("iframe")?.classList.toggle("phone", previewPhone); } },
      make("option", { value: "desktop", selected: !previewPhone }, "Desktop"), make("option", { value: "phone", selected: previewPhone }, "Mobile")))),
    frame ? make("iframe", { src: frame.url, title: "Private showroom preview", class: `preview-frame${previewPhone ? " phone" : ""}`, referrerpolicy: "no-referrer" }) : make("p", { class: "small section-space" }, "Build a preview to view the selected page."))];
}

async function publishing() {
  const [releases, settings, schedules, history] = await Promise.all([api("releases"), api("config"), api("schedules"), api("history")]);
  const confirmJob = (name, command, id) => button(name, () => run(async () => { const confirmation = await confirmText(`${command} ${id}`); if (confirmation) await start(command === "PUBLISH" ? "approve-release" : "deploy", { id, confirmation }); }));
  const prepare = (restoreId) => run(() => start("prepare-release", { restoreId, slugConfirmation: document.querySelector("#slug-consent").checked ? "CHANGE PUBLIC URLS" : "" }));
  return [heading("Publishing center", "Prepare an isolated export, review the exact Git changes, then approve a revision."),
    panel(make("h2", {}, "Prepare review"), make("p", {}, `Release base ${settings.releaseRef} · ${settings.siteOrigin} · deployment mode ${settings.deploymentMode}`),
      make("label", { class: "toggle" }, make("input", { type: "checkbox", id: "slug-consent" }), " I reviewed inbound links for any changed public URLs"),
      actions(button("Prepare reviewed release", () => prepare(undefined), "primary")), jobState()),
    make("section", { class: "panel section-space" }, make("h2", {}, "Release history"), releases.length ? releases.map((release) => {
      const ready = release.state === "ready" || release.state === "publishing";
      const deployable = release.revision && settings.deploymentMode !== "disabled";
      const plannedTime = make("input", { type: "datetime-local", required: true });
      return make("article", { class: "section-space" }, make("h3", {}, release.id, " ", badge(release.state)), make("p", { class: "small" }, `${dateTime(release.createdAt)} · ${release.revision || release.base}`),
        release.error ? output(release.error) : null, release.files ? detail("Review exact changes", output(`${release.files.join("\n")}\n\n${release.diff || ""}`), release.health ? output(release.health) : null) : null,
        release.provider || release.live ? detail("Deployment evidence", output({ provider: release.provider, live: release.live })) : null,
        actions(ready ? confirmJob("Approve local revision", "PUBLISH", release.id) : null, deployable ? confirmJob("Deploy approved revision", "DEPLOY", release.id) : null,
          release.deployment ? button("Check remote and live results", () => run(() => start("observe-release", { id: release.id }))) : null,
          release.revision ? button("Prepare previous content", () => prepare(release.id)) : null),
        deployable ? detail("Schedule this exact revision", make("form", { class: "section-space", onsubmit: (event) => {
          event.preventDefault();
          run(async () => {
            const confirmation = await confirmText(`SCHEDULE ${release.id}`);
            if (!confirmation) return;
            await api("schedules", { releaseId: release.id, when: new Date(plannedTime.value).toISOString(), confirmation });
            message("Publication scheduled."); await show(false);
          });
        } }, field(`Publication time (${Intl.DateTimeFormat().resolvedOptions().timeZone})`, plannedTime),
        make("button", { class: "button section-space", type: "submit" }, "Authorize schedule"))) : null);
    }) : make("p", { class: "small" }, "No release history yet.")),
    make("section", { class: "panel section-space" }, make("h2", {}, "Schedules"), schedules.length ? schedules.map((item) => make("div", { class: "list-row" },
      make("span", {}, item.releaseId, " · ", dateTime(item.when), " ", badge(item.state)), item.state === "scheduled" ? button("Cancel schedule", () => run(async () => {
        const confirmation = await confirmText(`CANCEL ${item.id}`);
        if (confirmation) { await api("schedules/cancel", { id: item.id, confirmation }); await show(false); }
      })) : null, item.error ? make("p", { class: "small" }, item.error) : null)) : make("p", { class: "small" }, "No authorized schedules.")),
    make("section", { class: "panel section-space" }, make("h2", {}, "Source content history"), history.length ? make("ul", { class: "text-list" }, history.map((entry) => make("li", {}, `${entry.revision.slice(0, 10)} · ${entry.subject}`))) : make("p", { class: "small" }, "No committed content revision is present in this checkout."))];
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
  return [heading("Draft synchronization", "Use a separate encrypted Git history to move drafts between authorized workstations."), grid(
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
  return [heading("Command center", "Run verification and view recorded results from this workstation."), grid(panel(make("h2", {}, "Operations"),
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
  return [heading("Media library", "Review file information and usage. Uploads stay private until an approved release references them."), panel(make("h2", {}, "Upload or replace"), upload),
    make("div", { class: "section-space" }, grid(panel(make("h2", {}, "Private library"), library.managed.length ? rows(library.managed, true) : make("p", { class: "small" }, "No managed uploads yet.")), panel(make("h2", {}, "Public source media"), rows(library.existing, false))))];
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
  return [heading("Backup and recovery", "Create a verified encrypted recovery archive or a public-source handover package."), grid(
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
  return [heading("Configuration", "Set the paths and links for this workstation. Credentials are supplied by the operating environment."),
    panel(make("h2", {}, "Workstation settings"), valueForm(fields, "Save configuration", async (values) => { await api("config", values); message("Configuration saved locally."); }))];
}

function docs() {
  const text = make("pre", { tabindex: 0 }, "Choose a document.");
  const documents = [["operator", "Operator guide"], ["architecture", "Architecture"], ["recovery", "Backup and recovery"], ["media", "Media library"], ["state", "Execution state"], ["acceptance", "Acceptance matrix"], ["report", "Implementation report"]];
  return [heading("Documentation"), panel(actions(...documents.map(([id, name]) => button(name, () => run(async () => { text.textContent = (await api(`docs?id=${id}`)).text; text.focus(); })))), text)];
}

const screens = { overview, preview, publishing, synchronization, diagnostics, media, marketing, reports, backup, config, docs,
  company: () => workspaceContent(["company", "aboutPage", "contactPage"]), homepage: () => workspaceContent(["homepage", "productsPage", "servicesPage", "bulletinPage"]),
  settings: () => workspaceContent(["settings", "navigation"]) };

async function show(focus) {
  const requested = location.hash.slice(1);
  if (requested === "main") return;
  route = Object.hasOwn(names, requested) ? requested : "overview";
  const version = ++renderId;
  document.querySelector("#location").textContent = `${Object.keys(groups).find((group) => Object.hasOwn(groups[group], route))} / ${names[route]}`;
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
    if (version === renderId) { main.replaceChildren(heading(names[route]), panel(make("p", {}, error.message), button("Retry", () => run(() => show(true))))); }
  } finally { if (version === renderId) main.setAttribute("aria-busy", "false"); }
}

navigation.append(...Object.entries(groups).map(([group, pages]) => make("div", { class: "nav-group" }, make("h2", {}, group),
  Object.entries(pages).map(([target, name]) => make("a", { href: `#${target}` }, name)))));
if (matchMedia("(max-width: 650px)").matches) document.querySelector(".rail-toggle").open = false;
window.addEventListener("hashchange", () => run(async () => { if (model) { await save(); await show(true); } }));
window.addEventListener("beforeunload", (event) => { if (generation !== savedGeneration) event.preventDefault(); });
run(async () => {
  [model, { current: currentJob }] = await Promise.all([api("draft"), api("jobs")]);
  await show(false);
  if (currentJob) setTimeout(poll, 500);
});
