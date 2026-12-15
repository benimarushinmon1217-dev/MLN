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
  return make("button", { class: `button ${style}`.trim(), type: "button", onclick: click }, label);
}

export function linkButton(label, target, style = "") {
  return make("a", { class: `button ${style}`.trim(), href: target }, label);
}

export const panel = (...items) => make("section", { class: "panel" }, items);
export const actions = (...items) => make("div", { class: "actions" }, items);
export const grid = (...items) => make("div", { class: "grid columns" }, items);

let fieldNumber = 0;

export function field(labelText, element, full = false, helperText = "") {
  const labelId = `atlas-field-${++fieldNumber}`;
  element.setAttribute("aria-labelledby", labelId);
  let helpNode = null;
  if (helperText) {
    const helpId = `atlas-help-${fieldNumber}`;
    element.setAttribute("aria-describedby", helpId);
    helpNode = make("span", { class: "field-help", id: helpId }, helperText);
  }
  return make(
    "label",
    { class: `field ${full ? "full" : ""}`.trim() },
    make("span", { class: "field-label", id: labelId }, labelText),
    element,
    helpNode,
  );
}

export function badge(value, customLabels = {}) {
  const defaults = {
    ready: "Ready for review",
    draft: "Private draft",
    withdraw: "Remove after approval",
    archived: "Archived after approval",
    published: "On website (published)",
    local: "Local revision recorded",
    "git-accepted": "Git accepted",
    "remote-building": "Remote build running",
    "remote-failed": "Remote build failed",
    deployed: "Deployed",
    "live-verified": "Live routes verified",
    publishing: "Interrupted approval can resume",
    quarantined: "In recovery trash",
    restored: "Restored",
    partially_restored: "Partially restored",
    partial_failure: "Needs recovery check",
    rolled_back: "Rolled back",
    in_progress: "In progress",
    invalid_manifest: "Invalid record",
    ready_status: "Ready",
    blocked: "Blocked",
    attention: "Needs attention",
    manual_approval_required: "Owner sign-off required",
    pass: "Pass",
    warn: "Attention",
    block: "Blocked",
    manual: "Owner sign-off",
  };
  return make("span", { class: "badge", "data-state": value }, customLabels[value] || defaults[value] || value);
}

export function pageHeader({ breadcrumb, title, description, controls = [], helpTitle = "", helpItems = [] }) {
  const helpBox = helpItems.length
    ? make(
        "details",
        { class: "page-help disclosure" },
        make("summary", {}, helpTitle || "What you can do here"),
        make("ul", { class: "text-list" }, helpItems.map((item) => make("li", {}, item))),
      )
    : null;
  const controlBar = controls.filter(Boolean);
  return make(
    "header",
    { class: "page-header" },
    breadcrumb ? make("p", { class: "breadcrumb-inline" }, breadcrumb) : null,
    make(
      "div",
      { class: "heading" },
      make("div", {}, make("h1", {}, title), description ? make("p", { class: "subtle" }, description) : null),
      controlBar.length ? actions(...controlBar) : null,
    ),
    helpBox,
  );
}

export function workflowStepper(activeStep = 0) {
  const steps = [
    { name: "1. Edit", note: "Update text or images", href: "#products" },
    { name: "2. Save draft", note: "Stored privately here", href: "#drafts" },
    { name: "3. Preview", note: "Check site safely", href: "#preview" },
    { name: "4. Review & approve", note: "Check ready items", href: "#publishing" },
    { name: "5. Prepare release", note: "Ready for authorized launch", href: "#releaseReadiness" },
  ];
  return make(
    "nav",
    { class: "workflow-stepper", "aria-label": "Website update lifecycle" },
    make(
      "ol",
      { class: "workflow-steps" },
      steps.map((step, index) => {
        const isCurrent = index === activeStep;
        return make(
          "li",
          { class: `workflow-step ${index < activeStep ? "is-done" : ""} ${isCurrent ? "is-current" : ""}`.trim() },
          make(
            "a",
            { href: step.href, "aria-current": isCurrent ? "step" : undefined },
            make("strong", {}, step.name),
            make("span", { class: "small" }, step.note),
          ),
        );
      }),
    ),
  );
}

export function alertBanner({ tone = "info", title, items = [], action = null }) {
  return make(
    "div",
    { class: `alert-banner alert-${tone}`, role: tone === "danger" || tone === "warn" ? "alert" : "status" },
    title ? make("strong", {}, title) : null,
    items.length
      ? make("ul", { class: "text-list" }, items.map((item) => make("li", {}, item)))
      : null,
    action ? make("div", { class: "section-space" }, action) : null,
  );
}

export function emptyState({ title, description, action = null }) {
  return make(
    "div",
    { class: "empty-state panel" },
    make("h3", {}, title),
    description ? make("p", { class: "subtle" }, description) : null,
    action ? actions(action) : null,
  );
}

export function confirmDialog({ title, body, confirmLabel = "Confirm", cancelLabel = "Cancel", dangerous = false }) {
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  return new Promise((resolve) => {
    const dialog = make("dialog", { class: "panel dialog-box", "aria-labelledby": "atlas-confirm-title" });
    const form = make(
      "form",
      { method: "dialog", onsubmit: (event) => { event.preventDefault(); dialog.close("confirm"); } },
      make("h2", { id: "atlas-confirm-title" }, title),
      make("p", {}, body),
      actions(
        make("button", { class: `button ${dangerous ? "danger" : "primary"}`.trim(), type: "submit" }, confirmLabel),
        button(cancelLabel, () => dialog.close("")),
      ),
    );
    dialog.append(form);
    dialog.addEventListener("close", () => {
      resolve(dialog.returnValue === "confirm");
      dialog.remove();
      opener?.focus?.();
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  });
}

export function typedConfirmDialog({
  headingId = "confirm-heading",
  title = "Confirm this operation",
  description,
  note = "",
  items = [],
  expected,
  confirmLabel = "Confirm",
  dangerous = false,
}) {
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  return new Promise((resolve) => {
    const input = make("input", { autocomplete: "off", required: true });
    const dialog = make("dialog", { class: "panel dialog-box", "aria-labelledby": headingId });
    const list = items.length ? make("ul", { class: "text-list" }, items.slice(0, 12).map((item) => make("li", {}, item))) : null;
    const form = make(
      "form",
      { method: "dialog", onsubmit: (event) => { event.preventDefault(); dialog.close(input.value); } },
      make("h2", { id: headingId }, title),
      description ? make("p", {}, description) : null,
      note ? make("p", { class: "small" }, note) : null,
      list,
      field(`Type ${expected} to confirm`, input, true),
      actions(
        make("button", { class: `button ${dangerous ? "danger" : "primary"}`.trim(), type: "submit" }, confirmLabel),
        button("Cancel", () => dialog.close("")),
      ),
    );
    dialog.append(form);
    dialog.addEventListener("close", () => {
      resolve(dialog.returnValue);
      dialog.remove();
      opener?.focus?.();
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  });
}

export function copyWithFallback(text, label = "Copy", onCopied) {
  const host = make("div", { class: "copy-wrap" });
  const copyBtn = button(label, async () => {
    try {
      await navigator.clipboard.writeText(text);
      onCopied?.("Copied to clipboard.");
    } catch {
      const box = host.querySelector(".copy-fallback");
      if (box) {
        box.hidden = false;
        box.select();
      }
      onCopied?.("Clipboard access blocked — press Ctrl+C to copy.");
    }
  });
  const fallback = make("input", {
    class: "copy-fallback",
    type: "text",
    value: text,
    readonly: true,
    hidden: true,
    "aria-label": "Selectable copy value",
    onclick: (event) => event.target.select(),
  });
  host.append(copyBtn, fallback);
  return host;
}
