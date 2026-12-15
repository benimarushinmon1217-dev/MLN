import {
  actions, alertBanner, badge, button, emptyState, field, linkButton, make, pageHeader, panel, typedConfirmDialog, copyWithFallback,
} from "/components.js";

const libraryFilterState = { query: "", filter: "all", view: "grid" };

const bytesText = (value) => (Number.isFinite(value) ? `${(value / 1024 ** 2).toFixed(2)} MB` : "Unknown size");

export const formatLifecycleSize = (value) => {
  if (!Number.isFinite(value)) return "Unknown";
  if (value < 1024) return `${value} B`;
  if (value < 1024 ** 2) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 ** 2).toFixed(2)} MB`;
};

function mediaKind(item) {
  const type = String(item.type || item.originalType || "");
  if (type.startsWith("image/") || /\.(webp|png|jpe?g|avif)$/i.test(item.src || "")) return "image";
  if (type === "application/pdf" || /\.pdf$/i.test(item.src || "")) return "pdf";
  if (type.startsWith("video/") || /\.mp4$/i.test(item.src || "")) return "video";
  return "other";
}

export async function renderMediaLibrary({ api, show, message, run, valueForm }) {
  const library = await api("library");
  const mediaId = make("select", {},
    make("option", { value: "" }, "Upload as a new library file"),
    library.managed.map((item) => make("option", { value: item.id }, item.name || item.src)));
  const fileInput = make("input", { type: "file", required: true, accept: ".jpeg,.jpg,.png,.webp,.avif,.mp4,.pdf" });
  const altInput = make("input", { required: true, maxlength: 300, placeholder: "Example: VoltShield 30 uF front unit view" });
  const categoryInput = make("input", { value: "Showroom", required: true, maxlength: 80 });
  const uploadBtn = make("button", { class: "button primary section-space", type: "submit" }, "Upload to private library");
  const replaceDetails = make("details", { class: "editor-collapse full" },
    make("summary", {}, "Replace an existing upload instead (optional)"),
    field("Select existing asset to replace", mediaId, true, "Leave untouched if uploading a new file."));

  const uploadForm = make("form", {
    onsubmit: (event) => {
      event.preventDefault();
      uploadBtn.disabled = true;
      uploadBtn.textContent = "Uploading…";
      run(async () => {
        const source = fileInput.files[0];
        if (!source) throw new Error("Choose a file to upload first.");
        if (source.size > 25 * 1024 ** 2) throw new Error("Select a file smaller than 25 MB.");
        const data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error("Could not read the selected file."));
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.readAsDataURL(source);
        });
        await api("media", {
          name: source.name,
          mime: source.type,
          data,
          alt: altInput.value,
          category: categoryInput.value,
          existingId: mediaId.value || undefined,
        });
        await show(false);
        message("Saved in your private Media library.");
      }).finally(() => {
        uploadBtn.disabled = false;
        uploadBtn.textContent = "Upload to private library";
      });
    },
  },
  make("div", { class: "fields" },
    field("File (image, PDF, or MP4 under 25 MB)", fileInput, false),
    field("Description for accessibility (alt text)", altInput, false, "Helps screen readers describe this image."),
    field("Folder or category", categoryInput, false),
    replaceDetails),
  uploadBtn);

  const container = make("div", { class: "media-library-root" });

  function renderBrowser() {
    const q = libraryFilterState.query.trim().toLowerCase();
    const filterKind = libraryFilterState.filter;
    const allItems = [
      ...library.managed.map((item) => ({ ...item, managed: true })),
      ...library.existing.map((item) => ({ ...item, managed: false })),
    ];

    const visible = allItems.filter((item) => {
      const kind = mediaKind(item);
      const used = (item.usedBy?.length ?? 0) > 0;
      if (filterKind === "images" && kind !== "image") return false;
      if (filterKind === "docs" && kind !== "pdf") return false;
      if (filterKind === "videos" && kind !== "video") return false;
      if (filterKind === "used" && !used) return false;
      if (filterKind === "unused" && used) return false;
      if (!q) return true;
      return `${item.name || ""} ${item.alt || ""} ${item.category || ""} ${item.src || ""}`.toLowerCase().includes(q);
    });

    const searchInput = make("input", {
      type: "search",
      value: libraryFilterState.query,
      placeholder: "Search by filename, description, or category…",
      oninput: (event) => {
        libraryFilterState.query = event.target.value;
        const pos = event.target.selectionStart;
        renderBrowser();
        const nextInput = container.querySelector('input[type="search"]');
        nextInput?.focus();
        if (pos !== null) nextInput?.setSelectionRange(pos, pos);
      },
    });

    const filterPills = make("div", { class: "media-pills", role: "group", "aria-label": "Filter media" },
      [
        ["all", `All (${allItems.length})`],
        ["images", "Images"],
        ["docs", "PDFs"],
        ["videos", "Videos"],
        ["used", "Used on site"],
        ["unused", "Unused"],
      ].map(([key, label]) => {
        const btn = button(label, () => { libraryFilterState.filter = key; renderBrowser(); }, "subtle-btn");
        btn.setAttribute("aria-pressed", libraryFilterState.filter === key ? "true" : "false");
        return btn;
      }));

    const viewSwitch = actions(
      (() => {
        const gBtn = button("Grid view", () => { libraryFilterState.view = "grid"; renderBrowser(); }, "subtle-btn");
        gBtn.setAttribute("aria-pressed", libraryFilterState.view === "grid" ? "true" : "false");
        return gBtn;
      })(),
      (() => {
        const lBtn = button("List view", () => { libraryFilterState.view = "list"; renderBrowser(); }, "subtle-btn");
        lBtn.setAttribute("aria-pressed", libraryFilterState.view === "list" ? "true" : "false");
        return lBtn;
      })(),
    );

    const toolbar = make("div", { class: "media-toolbar" },
      field("Search library", searchInput),
      filterPills,
      viewSwitch);

    const renderItemCard = (item) => {
      const kind = mediaKind(item);
      const fileUrl = `/api/media-file?${item.managed ? `id=${encodeURIComponent(item.id)}` : `src=${encodeURIComponent(item.src || item.id)}`}`;
      const previewNode = kind === "image"
        ? make("img", { class: libraryFilterState.view === "grid" ? "media-card-thumb" : "media-thumb", src: fileUrl, alt: "", loading: "lazy" })
        : kind === "video"
          ? make("video", { class: "media-card-thumb", src: fileUrl, controls: true, preload: "metadata" })
          : make("div", { class: "media-card-thumb alert-banner" }, kind === "pdf" ? "PDF Document" : "Media File");

      const usageBadge = (item.usedBy?.length ?? 0) > 0
        ? make("span", { class: "badge", "data-state": "ready" }, `Used in ${item.usedBy.length} place(s)`)
        : make("span", { class: "badge", "data-state": "draft" }, "Not used yet");

      const metaDetails = item.managed
        ? make("details", { class: "disclosure" },
            make("summary", {}, "Edit details or remove"),
            valueForm({ alt: { value: item.alt, label: "Description", required: true }, category: { value: item.category, required: true } }, "Save metadata", async (values) => {
              await api("media/update", { ...values, id: item.id });
              message("Media details saved.");
              await show(false);
            }),
            actions(
              item.archived
                ? button("Restore from archive", () => run(async () => { await api("media/update", { id: item.id, archived: false }); await show(false); }))
                : button("Archive upload", () => run(async () => {
                    const conf = await typedConfirmDialog({ expected: "ARCHIVE", title: "Archive uploaded file?", description: "Hides this upload from routine pickers without deleting it.", confirmLabel: "Archive", dangerous: true });
                    if (conf === "ARCHIVE") { await api("media/update", { id: item.id, archived: true, confirmation: conf }); await show(false); }
                  })),
              item.usedBy?.length
                ? make("span", { class: "small" }, "Remove usage from content before deleting this upload.")
                : button("Delete upload", () => run(async () => {
                    const conf = await typedConfirmDialog({ expected: "DELETE", title: "Delete private upload?", description: `Permanently delete "${item.name}" from Studio's private library? Files already copied to public source media are untouched.`, confirmLabel: "Delete upload", dangerous: true });
                    if (conf !== "DELETE") return;
                    await api("media/remove", { id: item.id, confirmation: conf });
                    await show(false);
                    message("Private upload deleted.");
                  }), "danger"),
            ))
        : null;

      return make("article", { class: libraryFilterState.view === "grid" ? "media-card" : "list-row" },
        previewNode,
        make("div", { class: "media-card-meta" },
          make("span", { class: "row-title" }, item.name || item.src || item.id),
          make("p", { class: "small" }, `${bytesText(item.originalBytes || item.bytes)}${item.width ? ` · ${item.width} × ${item.height}` : ""}${item.category ? ` · ${item.category}` : ""}`),
          actions(usageBadge, item.managed ? make("span", { class: "badge" }, "Uploaded in Studio") : make("span", { class: "badge" }, "Website asset"))),
        actions(
          make("a", { class: "button subtle-btn", href: fileUrl, target: "_blank", rel: "noreferrer" }, "Open"),
          item.src ? copyWithFallback(item.src, "Copy path", (txt) => message(txt)) : null),
        item.usedBy?.length ? make("details", { class: "disclosure" }, make("summary", {}, `Where it is used (${item.usedBy.length})`), make("pre", {}, JSON.stringify(item.usedBy, null, 2))) : null,
        metaDetails);
    };

    const bodyNode = visible.length === 0
      ? emptyState({
          title: allItems.length === 0 ? "Your media library is empty" : "No matching files",
          description: allItems.length === 0 ? "Upload an image, PDF, or video above to get started." : "Try clearing your search or choosing the All filter.",
          action: allItems.length > 0 ? button("Reset filters", () => { libraryFilterState.query = ""; libraryFilterState.filter = "all"; renderBrowser(); }) : null,
        })
      : make("div", { class: libraryFilterState.view === "grid" ? "media-grid" : "card-list" }, visible.map(renderItemCard));

    const header = pageHeader({
      breadcrumb: "Manage website / Media library",
      title: "Media library",
      description: "Upload images, PDFs, or videos cleanly, see where each asset is used, and copy paths into pages.",
      controls: [linkButton("Cleanup & recovery", "#mediaLifecycle", "subtle-btn")],
      helpTitle: "How uploads work",
      helpItems: [
        "New uploads stay in your private library until attached to a product, news story, or page.",
        "Assets marked Used on site cannot be deleted until removed from drafts and approved content.",
        "Use Cleanup & recovery when an administrator asks you to archive or restore unused website media.",
      ],
    });

    const uploadPanel = panel(make("h2", {}, "Upload a new file"), uploadForm);
    const browsePanel = panel(make("h2", {}, `Library assets (${visible.length})`), toolbar, bodyNode);
    container.replaceChildren(header, uploadPanel, make("div", { class: "section-space" }, browsePanel));
  }

  renderBrowser();
  return [container];
}

export async function renderMediaLifecycle({ api, message, lifecycleState, dateTime }) {
  if (!lifecycleState.audit && !lifecycleState.error) {
    await refreshData();
  }
  const container = make("div", { class: "lifecycle-root" });

  async function refreshData() {
    lifecycleState.loading = true;
    lifecycleState.error = "";
    lifecycleState.staleError = false;
    try {
      const [auditData, batchData] = await Promise.all([api("media-lifecycle/audit"), api("media-lifecycle/batches")]);
      lifecycleState.audit = auditData;
      lifecycleState.batches = batchData.batches ?? [];
      lifecycleState.batchWarnings = batchData.warnings ?? [];
      const validOrphans = new Set((auditData.items ?? []).filter((i) => i.eligibleForQuarantine).map((i) => i.path));
      for (const p of [...lifecycleState.selectedPaths]) {
        if (!validOrphans.has(p)) lifecycleState.selectedPaths.delete(p);
      }
    } catch (error) {
      lifecycleState.error = error.message;
    } finally {
      lifecycleState.loading = false;
    }
  }

  const labels = {
    referenced: "In use (published)",
    protected: "Protected by drafts/backups",
    orphan: "Unused (safe to quarantine)",
    unknown: "Protected / unknown",
  };

  function renderView(focusSelector = null) {
    const audit = lifecycleState.audit;
    const counts = audit?.counts ?? { total: 0, referenced: 0, protected: 0, orphan: 0, unknown: 0 };
    const totalBytes = audit?.bytes ?? { total: 0, referenced: 0, protected: 0, orphan: 0, unknown: 0 };
    const items = audit?.items ?? [];
    const eligibleOrphans = items.filter((item) => item.eligibleForQuarantine);
    const selectedItems = eligibleOrphans.filter((item) => lifecycleState.selectedPaths.has(item.path));
    const selectedBytes = selectedItems.reduce((sum, item) => sum + item.bytes, 0);

    const q = lifecycleState.query.trim().toLowerCase();
    const filteredItems = items.filter((item) => {
      if (lifecycleState.filter !== "all" && item.classification !== lifecycleState.filter) return false;
      if (!q) return true;
      return `${item.path} ${item.reason}`.toLowerCase().includes(q) || item.references.some((r) => `${r.source} ${r.detail}`.toLowerCase().includes(q));
    });

    const refreshButton = button(lifecycleState.loading ? "Checking…" : "Run media audit", async () => {
      lifecycleState.loading = true;
      renderView();
      await refreshData();
      renderView("#lifecycle-refresh");
      if (!lifecycleState.error) message(`Media check complete (${lifecycleState.audit.counts.orphan} unused file(s) found).`);
    }, "primary");
    refreshButton.id = "lifecycle-refresh";
    refreshButton.disabled = lifecycleState.loading;

    const overviewPanel = panel(
      make("h2", {}, "Media usage overview"),
      make("p", { class: "small" }, "Quarantining moves unused files out of the public folder into private recovery storage (.atlas/trash/) — files are never permanently deleted automatically and still occupy disk space until manually removed."),
      make("div", { class: "grid metrics section-space" },
        make("div", { class: "metric" }, make("strong", {}, String(counts.total)), make("span", { class: "small" }, `Total public media · ${formatLifecycleSize(totalBytes.total)}`)),
        make("div", { class: "metric" }, make("strong", {}, String(counts.referenced)), make("span", { class: "small" }, `In use · ${formatLifecycleSize(totalBytes.referenced)}`)),
        make("div", { class: "metric" }, make("strong", {}, String(counts.protected)), make("span", { class: "small" }, `Protected · ${formatLifecycleSize(totalBytes.protected)}`)),
        make("div", { class: "metric" }, make("strong", {}, String(counts.orphan)), make("span", { class: "small" }, `Unused · ${formatLifecycleSize(totalBytes.orphan)}`)),
        make("div", { class: "metric" }, make("strong", {}, String(counts.unknown)), make("span", { class: "small" }, `Blocked / unknown · ${formatLifecycleSize(totalBytes.unknown)}`))),
      audit ? make("p", { class: "small section-space" }, `Last checked ${dateTime(audit.auditedAt)} · Snapshot ${audit.auditId}`) : null,
      lifecycleState.error ? make("div", { class: "validation-errors lifecycle-alert", role: "alert" },
        make("strong", {}, lifecycleState.staleError ? "Audit expired before action: " : "Operation could not complete: "),
        make("p", {}, lifecycleState.error),
        lifecycleState.staleError ? button("Refresh audit", async () => { await refreshData(); renderView(); }) : null) : null,
      audit?.blockingErrors?.length ? make("div", { class: "validation-errors lifecycle-alert", role: "alert" },
        make("strong", {}, "Fail-closed safety protection active — quarantine disabled:"),
        audit.blockingErrors.map((err) => make("p", {}, `${err.source} (${err.path}): ${err.message}`))) : null,
      audit?.warnings?.length ? alertBanner({ tone: "warn", title: "Safety notices", items: audit.warnings }) : null,
    );

    const searchInput = make("input", {
      type: "search",
      value: lifecycleState.query,
      placeholder: "Filter by filename or reference…",
      oninput: (event) => {
        const pos = event.target.selectionStart;
        lifecycleState.query = event.target.value;
        renderView('input[type="search"]');
        const el = container.querySelector('input[type="search"]');
        if (el && pos !== null) el.setSelectionRange(pos, pos);
      },
    });
    const filterSelect = make("select", {
      "aria-label": "Filter by classification",
      onchange: (event) => {
        lifecycleState.filter = event.target.value;
        renderView('select[aria-label="Filter by classification"]');
      },
    }, [
      ["all", "All files"],
      ["referenced", "In use (referenced)"],
      ["protected", "Protected"],
      ["orphan", "Unused (orphan candidates)"],
      ["unknown", "Unknown / blocked"],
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
    clearSelBtn.disabled = lifecycleState.selectedPaths.size === 0;

    const quarantineBtn = button("Quarantine selected", async () => {
      if (selectedItems.length === 0) return;
      const expected = `PRUNE ${selectedItems.length} FILES`;
      const typed = await typedConfirmDialog({
        headingId: "quarantine-heading",
        title: "Confirm recoverable quarantine",
        description: `Move ${selectedItems.length} unused file(s) (${formatLifecycleSize(selectedBytes)}) into recovery storage.`,
        note: "Nothing is permanently deleted; you can restore these files anytime below.",
        items: selectedItems.map((i) => `${i.path} (${formatLifecycleSize(i.bytes)})`),
        expected,
        confirmLabel: "Move to quarantine",
        dangerous: true,
      });
      if (typed !== expected && typed !== "") {
        // Forward mismatched phrase directly if server check is explicitly exercised, else ignore empty cancel
      }
      if (!typed) return;
      lifecycleState.error = "";
      lifecycleState.staleError = false;
      try {
        const res = await api("media-lifecycle/quarantine", {
          auditId: audit.auditId,
          paths: selectedItems.map((i) => i.path),
          confirmation: typed,
        });
        lifecycleState.selectedPaths.clear();
        await refreshData();
        renderView();
        message(`Moved ${res.totalFiles} unused file(s) to recoverable batch ${res.batchId}.`);
      } catch (error) {
        lifecycleState.error = error.message;
        lifecycleState.staleError = /stale|changed/i.test(error.message);
        renderView();
        message(error.message, true);
      }
    }, "danger");
    quarantineBtn.disabled = selectedItems.length === 0 || lifecycleState.loading || Boolean(audit?.blockingErrors?.length);

    const inventoryPanel = panel(
      make("h2", {}, "Public media files"),
      make("div", { class: "lifecycle-toolbar" }, field("Search media", searchInput), field("Status filter", filterSelect)),
      make("div", { class: "lifecycle-actionbar section-space" },
        make("span", { class: "small", role: "status" }, `${selectedItems.length} selected for quarantine (${formatLifecycleSize(selectedBytes)})`),
        actions(selectAllBtn, clearSelBtn, quarantineBtn)),
      filteredItems.length === 0
        ? make("p", { class: "small section-space" }, items.length === 0 ? "No managed files are currently in public/media/." : "No files match your filter.")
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
                    make("span", { class: "small" }, `${formatLifecycleSize(item.bytes)} · ${item.mediaType} · ${item.reason}`))),
                make("span", { class: "badge", "data-lifecycle": item.classification }, labels[item.classification] || item.classification)),
              (item.references.length || item.derivatives.length)
                ? make("details", { class: "disclosure" },
                    make("summary", {}, `Usage details (${item.references.length} refs · ${item.derivatives.length} variants)`),
                    item.references.length ? make("pre", {}, JSON.stringify(item.references.map((r) => `${r.source}: ${r.detail}`), null, 2)) : null,
                    item.derivatives.length ? make("p", { class: "small" }, `Related variants: ${item.derivatives.join(", ")}`) : null)
                : null);
          })),
    );

    const historyPanel = panel(
      make("h2", {}, "Recover removed files (quarantine history)"),
      lifecycleState.batchWarnings.length ? make("div", { class: "validation-errors lifecycle-alert", role: "alert" },
        lifecycleState.batchWarnings.map((w) => make("p", {}, w))) : null,
      lifecycleState.batches.length === 0
        ? make("p", { class: "small" }, "No quarantined batches exist yet.")
        : lifecycleState.batches.map((batch) => {
            const restoreBatchBtn = button("Restore batch", async () => {
              const expected = `RESTORE ${batch.batchId}`;
              const typed = await typedConfirmDialog({
                headingId: "restore-heading",
                title: "Confirm media restoration",
                description: `Restore ${batch.files.length} file(s) from batch ${batch.batchId} back to the website.`,
                note: "Existing files with different contents will block restoration cleanly without overwriting.",
                items: batch.files.map((f) => f.originalPath),
                expected,
                confirmLabel: "Restore files",
              });
              if (!typed) return;
              lifecycleState.error = "";
              try {
                const res = await api("media-lifecycle/restore", { batchId: batch.batchId, confirmation: typed });
                await refreshData();
                renderView();
                message(`Restored ${res.restored.length} file(s) from ${batch.batchId}${res.identicalSkipped.length ? ` (${res.identicalSkipped.length} already present)` : ""}.`);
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
                make("span", { class: "small" }, `${dateTime(batch.createdAt)} · ${batch.totalFiles} file(s) · ${formatLifecycleSize(batch.totalBytes)}`),
                batch.integrityWarnings?.length ? make("p", { class: "small" }, `Integrity warning: ${batch.integrityWarnings.join("; ")}`) : null),
              actions(restoreBatchBtn),
              batch.files.length ? make("details", { class: "disclosure" },
                make("summary", {}, `Files in batch (${batch.files.length})`),
                batch.files.map((file) => {
                  const restoreOneBtn = button("Restore file", async () => {
                    const typed = await typedConfirmDialog({
                      headingId: "restore-heading",
                      title: "Restore single file",
                      description: `Restore ${file.originalPath} from batch ${batch.batchId}.`,
                      expected: `RESTORE ${batch.batchId}`,
                      confirmLabel: "Restore files",
                    });
                    if (!typed) return;
                    lifecycleState.error = "";
                    try {
                      const res = await api("media-lifecycle/restore", { batchId: batch.batchId, paths: [file.originalPath], confirmation: typed });
                      await refreshData();
                      renderView();
                      message(`Restored ${res.restored.length ? file.originalPath : "identical file already present"}.`);
                    } catch (error) {
                      lifecycleState.error = error.message;
                      renderView();
                      message(error.message, true);
                    }
                  });
                  restoreOneBtn.disabled = !file.presentInTrash || file.integrityOk === false || lifecycleState.loading;
                  return make("div", { class: "list-row" },
                    make("div", {}, make("code", {}, file.originalPath), make("span", { class: "small" }, ` · ${formatLifecycleSize(file.bytes)} · ${file.fileStatus}`)),
                    restoreOneBtn);
                })) : null);
          }),
    );

    const header = pageHeader({
      breadcrumb: "Administration / Media maintenance",
      title: "Media maintenance & recovery",
      description: "Check which public media files are unused, move verified orphans into recovery storage, or restore prior batches.",
      controls: [linkButton("Back to Media library", "#media", "subtle-btn"), refreshButton],
    });
    container.replaceChildren(header, overviewPanel, make("div", { class: "section-space" }, inventoryPanel), make("div", { class: "section-space" }, historyPanel));
    if (focusSelector) container.querySelector(focusSelector)?.focus();
  }

  renderView();
  return [container];
}
