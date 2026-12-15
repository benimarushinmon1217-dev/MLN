# ATLAS 2.0 — Design System & UI Architecture

**Version:** 2.0 (Mission 013)
**Stylesheet:** `studio/ui/studio.css`
**Primitives Module:** `studio/ui/components.js`
**Layout Shell:** `studio/ui/index.html`

---

## 1. Design Philosophy

ATLAS Content Studio is an internal operations tool used by MLN business staff to manage corporate content safely. The design system prioritizes:
- **Clarity over visual decoration:** Zero gratuitous gradients, glassmorphism, decorative dashboards, or motion distractions.
- **Explicit operational state:** Constant visibility of workstation mode (`Private workstation · Not live`) and local persistence (`#global-save-status`).
- **Progressive disclosure:** Everyday content workflows sit in clear top-level sections; workstation/Git/backup diagnostics sit behind `#mode-switch` (`Show advanced tools`).
- **Accessible by default:** Keyboard-navigable native controls, focus-restoring `<dialog>` modals, and WCAG 2.1 AA contrast across Light and Dark themes.

---

## 2. Three-Layer Token Architecture (`studio/ui/studio.css`)

| Layer | Examples | Purpose |
| --- | --- | --- |
| **1. Primitive Palette** | `--navy-950`, `--blue-700`, `--blue-600`, `--slate-050..900`, `--green-700`, `--amber-800`, `--red-700` | Immutable hex stops chosen for high legibility on enterprise displays |
| **2. Semantic Tokens** | `--bg`, `--surface`, `--surface-subtle`, `--nav`, `--ink`, `--muted`, `--line`, `--accent`, `--accent-strong`, `--accent-soft`, `--good`, `--warn`, `--alert`, `--focus` | Mapped cleanly for both `:root` (Light theme) and `[data-theme="dark"]` (Dark theme) |
| **3. Component Styling** | `.save-pill`, `.workflow-stepper`, `.alert-banner`, `.quick-action-btn`, `.editor-section`, `.media-card`, `.dialog-box` | Consumes semantic tokens only — theme switches update the entire Studio with zero component-level overrides |

### Theme Switching
- Controlled by `#theme-toggle` in the top utility bar.
- Persists `"light"` / `"dark"` in `localStorage` (`atlas_theme`) and sets `<html data-theme="...">` + `color-scheme: light dark`.
- Verified with `axe-core` WCAG 2.1 AA scans (`0` contrast violations in Light and Dark modes).

---

## 3. Core Component Catalog (`studio/ui/components.js`)

| Component / Helper | Role | Accessibility & Safety Guarantees |
| --- | --- | --- |
| `pageHeader({ breadcrumb, title, description, controls, helpTitle, helpItems })` | Standardized top-of-screen framing answering *"Where am I?"* and *"What can I do here?"* | Semantic `<header>`, single `<h1>`, optional collapsible `<details class="page-help">` |
| `workflowStepper(activeStep)` | Shared 5-stage visual roadmap (`1. Edit` → `2. Save draft` → `3. Preview` → `4. Review & approve` → `5. Prepare release`) | Uses `<nav aria-label="Website update lifecycle">` and `aria-current="step"` |
| `field(labelText, element, full, helperText)` | Form label wrapper binding control to unique ID + helper description | Sets `aria-labelledby` and `aria-describedby` cleanly even for complex nested controls |
| `badge(value, customLabels)` | Plain-language status indicator (`ready`, `draft`, `withdraw`, `published`, `quarantined`, `restored`, `blocked`, etc.) | Color + semantic text label (`data-state`), never color-only |
| `alertBanner({ tone, title, items, action })` | Contextual feedback banner (`info`, `warn`, `danger`, `success`) | Uses `role="alert"` for warnings/errors and `role="status"` for informational notices |
| `emptyState({ title, description, action })` | Clear zero-record placeholder with a direct next action | Guides first-time creation or filter reset |
| `confirmDialog(...)` & `typedConfirmDialog(...)` | Modal `<dialog>` confirmations replacing native `window.confirm()` | Native top-layer modal, `aria-labelledby`, keyboard Escape support, restores focus to the triggering element on close |
| `copyWithFallback(text, label, onCopied)` | One-click clipboard copy with automatic selectable read-only `<input>` fallback | Works cleanly even in restricted/headless clipboard contexts |

---

## 4. Layout, Forms & Progressive Disclosure (`editor.js`, `media-views.js`, `studio.js`)

- **Shell Grid (`.shell`):** Fixed `262px` dark navigation rail alongside fluid main workspace (`minmax(0, 1fr)`, `max-width: 1460px`).
- **Guided Collection Forms:** Fields in `products`, `services`, `bulletins`, and `resources` are grouped into logical `<details class="editor-section">` panels (`1. Basic information` open by default; optional/technical metadata folded cleanly).
- **What Happens Next Bar (`.next-step-bar`):** Anchored below every editor with real save status (`[data-save-state]`), `"Save draft now"`, one-click `"Mark ready for review"`, `"Preview website"`, and `"Delete record"`.
- **Disabled Control Cursor Rule:** `button:disabled { cursor: not-allowed; }`; `cursor: wait` applies solely inside `[aria-busy="true"] button:disabled`.

---

## 5. Responsive Breakpoints (`320px` – `1920px`)

- `@container (max-width: 580px)`: Collapses `.product-edit-fields > .fields` to single column when sticky live preview narrows form container.
- `@media (max-width: 1260px)`: Stacks `.product-edit-layout` vertically and removes sticky constraints on live product preview.
- `@media (max-width: 960px)`: Narrows navigation rail (`215px`), stacks multi-column grids (`.columns`, `.steps`, `.media-toolbar`) cleanly, wraps workflow steps to 2 columns.
- `@media (max-width: 768px)`: Stacks left record list above editor panel (`.editor-grid`).
- `@media (max-width: 680px)`: Converts sidebar into top collapsible `<details class="rail-toggle">` drawer (auto-collapsing on navigation and viewport cross via `matchMedia`), stacks workflow steps cleanly to 1 column.
- `@media (max-width: 380px)`: Stacks mobile nav drawer grid to 1 column for `320px` phones with `0` horizontal overflow verified across all 9 target widths (`320, 375, 390, 430, 768, 1024, 1280, 1440, 1920`).
