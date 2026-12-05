(() => {
  const state = {
    settings: null,
    workspaces: [],
    activeWorkspaceId: null,
    categories: [],
    links: [],
    customBangs: [],
    icons: [],
    authEnabled: false,
    authenticated: false,
    parsedBookmarks: [],
    // Batch icon recolor state
    batchRecolorMode: "palette",
    batchRecolorRunning: false,
    // FreshRSS feed picker state
    freshrssFeeds: [],
    freshrssSelectedIds: new Set(),
    freshrssFilter: "",
    // Link modal working icon state
    modalIconMode: "selfhst", // selfhst | upload | gallery | url | initials
    modalIconType: "initials", // upload | url | initials
    modalIconValue: "",
    convertedIcon: null, // { mode, blob, ext, mime, previewUrl }
    recoloring: false,
    // selfh.st/icons picker state
    selfhst: {
      query: "",
      category: "",
      variant: "default", // default | light | dark
      items: [],
      categories: [],
      total: 0,
      catalogTotal: 0,
      offset: 0,
      limit: 60,
      loading: false,
      loadedOnce: false,
      lastLoadedKey: null,
      error: null,
      requestSeq: 0,
      selectedSlug: "",
      importingSlug: "",
      debounceTimer: null,
    },
    // Drag state
    dragType: null, // 'category' | 'link'
    dragId: null,
  };

  // ==================== AUTH & INIT ====================

  async function init() {
    bindStaticEvents();
    try {
      const [dashboard, auth] = await Promise.all([API.getDashboard(), API.getAuthStatus()]);
      state.settings = dashboard.settings;
      state.workspaces = dashboard.workspaces || [];
      syncActiveWorkspaceId();
      state.categories = dashboard.categories;
      state.links = dashboard.links;
      state.customBangs = dashboard.custom_bangs || [];
      state.authEnabled = auth.auth_enabled;
      state.authenticated = auth.authenticated;

      if (I18N.syncSetting(state.settings.language)) return;
      ThemeHelper.applySettings(state.settings);

      if (state.authEnabled && !state.authenticated) {
        document.getElementById("login-screen").classList.remove("hidden");
        document.getElementById("settings-shell").classList.add("hidden");
      } else {
        await enterSettings();
      }
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function syncActiveWorkspaceId() {
    if (!state.workspaces || state.workspaces.length === 0) {
      state.activeWorkspaceId = null;
      return;
    }
    if (state.activeWorkspaceId && state.workspaces.some((w) => w.id === state.activeWorkspaceId)) {
      return;
    }
    let saved = null;
    try {
      saved = Number(localStorage.getItem("kubstart_active_workspace"));
    } catch {
      saved = null;
    }
    const found = state.workspaces.find((w) => w.id === saved);
    state.activeWorkspaceId = found ? found.id : state.workspaces[0].id;
  }

  async function enterSettings() {
    document.getElementById("login-screen").classList.add("hidden");
    document.getElementById("settings-shell").classList.remove("hidden");
    document.getElementById("logout-btn").classList.toggle("hidden", !state.authEnabled);
    populateDesignForm();
    populateSearchForm();
    populateWidgetsForm();
    renderBangsList();
    updateSecurityUI();
    initBookmarkletUI();
    renderWorkspacesBar();
    renderCategoriesManager();
    syncBatchRecolorUI();
    await refreshIconsGallery();
    await handleQuickAddFromQuery();
  }

  async function reloadDashboard() {
    const data = await API.getDashboard();
    state.settings = data.settings;
    state.workspaces = data.workspaces || [];
    syncActiveWorkspaceId();
    state.categories = data.categories;
    state.links = data.links;
    state.customBangs = data.custom_bangs || [];
    ThemeHelper.applySettings(state.settings);
    renderWorkspacesBar();
    renderCategoriesManager();
    renderBangsList();
    syncBatchRecolorUI();
  }

  async function refreshIconsGallery() {
    try {
      state.icons = await API.listIcons();
      renderIconGallery();
    } catch {
      state.icons = [];
    }
  }

  // ==================== TABS & MODALS ====================

  function openModal(id) {
    document.getElementById(id).classList.remove("hidden");
  }

  function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal && document.activeElement && modal.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    if (modal) modal.classList.add("hidden");
    if (id === "link-modal") {
      clearConvertedIcon();
    }
  }

  function bindStaticEvents() {
    // Login
    document.getElementById("login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const pw = document.getElementById("login-password").value;
      const errEl = document.getElementById("login-error");
      errEl.classList.add("hidden");
      try {
        await API.login(pw);
        state.authenticated = true;
        document.getElementById("login-password").value = "";
        await enterSettings();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove("hidden");
      }
    });

    // Logout
    document.getElementById("logout-btn").addEventListener("click", async () => {
      await API.logout();
      state.authenticated = false;
      document.getElementById("settings-shell").classList.add("hidden");
      document.getElementById("login-screen").classList.remove("hidden");
      showToast(t("Abgemeldet"));
    });

    // Tabs
    document.querySelectorAll(".tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
      });
    });

    // Modal close buttons & backdrop click
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop").forEach((m) => closeModal(m.id));
      }
    });

    // Workspace buttons & form
    document.getElementById("add-workspace-btn").addEventListener("click", () => openWorkspaceModal(null));
    document.getElementById("edit-workspace-btn").addEventListener("click", () => {
      const active = getActiveWorkspace();
      if (active) openWorkspaceModal(active);
    });
    document.getElementById("delete-workspace-btn").addEventListener("click", deleteActiveWorkspace);
    document.getElementById("workspace-form").addEventListener("submit", onSaveWorkspace);

    // Category buttons & form
    document.getElementById("add-category-btn").addEventListener("click", () => openCategoryModal(null));
    document.getElementById("category-form").addEventListener("submit", onSaveCategory);

    // Link buttons & form
    document.getElementById("add-link-btn").addEventListener("click", () => {
      const wsCats = getActiveWorkspaceCategories();
      if (wsCats.length === 0) {
        showToast(t("Bitte lege zuerst eine Kategorie in diesem Workspace an"), "error");
        openCategoryModal(null);
        return;
      }
      openLinkModal(null, wsCats[0].id);
    });
    document.getElementById("link-form").addEventListener("submit", onSaveLink);

    // Batch icon theme converter
    document.querySelectorAll("#batch-recolor-mode [data-batch-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.batchRecolorMode = btn.dataset.batchMode;
        syncBatchRecolorUI();
      });
    });
    document.getElementById("batch-recolor-run").addEventListener("click", runBatchRecolor);
    document.getElementById("batch-recolor-restore").addEventListener("click", restoreAllOriginalIcons);

    // Live preview updates inside link modal
    ["link-title", "link-description", "link-url"].forEach((id) => {
      document.getElementById(id).addEventListener("input", updateLinkPreview);
    });
    document.getElementById("link-icon-url").addEventListener("input", (e) => {
      clearConvertedIcon();
      state.modalIconType = "url";
      state.modalIconValue = e.target.value.trim();
      updateLinkPreview();
    });
    document.getElementById("link-icon-initials").addEventListener("input", (e) => {
      clearConvertedIcon();
      state.modalIconType = "initials";
      state.modalIconValue = e.target.value.trim();
      updateLinkPreview();
    });

    // Icon mode switcher
    document.querySelectorAll("#icon-type-segmented button").forEach((btn) => {
      btn.addEventListener("click", () => setIconMode(btn.dataset.iconOpt));
    });

    // Theme-color icon converter controls
    document.querySelectorAll("#icon-recolor-bar [data-recolor]").forEach((btn) => {
      btn.addEventListener("click", () => handleRecolorIcon(btn.dataset.recolor));
    });
    document.getElementById("icon-recolor-reset").addEventListener("click", () => {
      if (!state.convertedIcon) return;
      clearConvertedIcon();
      updateLinkPreview();
      showToast(t("Original-Icon wiederhergestellt"));
    });

    // selfh.st/icons picker controls
    bindSelfhstEvents();

    // Icon file upload & drag-drop
    const iconFileInput = document.getElementById("icon-file-input");
    const dropzone = document.getElementById("icon-dropzone");
    document.getElementById("icon-browse-btn").addEventListener("click", () => iconFileInput.click());
    iconFileInput.addEventListener("change", () => {
      if (iconFileInput.files[0]) handleIconUpload(iconFileInput.files[0]);
      iconFileInput.value = "";
    });
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("drag-over");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("drag-over");
      if (e.dataTransfer.files[0]) handleIconUpload(e.dataTransfer.files[0]);
    });

    // Favicon fetcher
    document.getElementById("fetch-favicon-btn").addEventListener("click", handleFetchFavicon);

    // Design form & live preview controls
    bindDesignControls();

    // Search form & Custom Bangs
    document.getElementById("set-search-engine").addEventListener("change", (e) => {
      document
        .getElementById("custom-search-url-wrap")
        .classList.toggle("hidden", e.target.value !== "custom");
    });
    document.getElementById("search-settings-form").addEventListener("submit", onSaveSearchSettings);
    document.getElementById("widgets-form").addEventListener("submit", onSaveWidgetsSettings);
    document.getElementById("set-freshrss-enabled").addEventListener("change", (e) => {
      document.getElementById("freshrss-config-box").classList.toggle("hidden", !e.target.checked);
    });
    document.getElementById("freshrss-load-feeds-btn").addEventListener("click", onLoadFreshRssFeeds);
    document.getElementById("freshrss-feed-filter").addEventListener("input", (e) => {
      state.freshrssFilter = e.target.value.trim().toLowerCase();
      renderFreshRssFeedsList();
    });
    document.getElementById("freshrss-select-all").addEventListener("click", () => {
      for (const f of state.freshrssFeeds) state.freshrssSelectedIds.add(f.id);
      renderFreshRssFeedsList();
    });
    document.getElementById("freshrss-select-none").addEventListener("click", () => {
      state.freshrssSelectedIds.clear();
      renderFreshRssFeedsList();
    });
    document.getElementById("link-healthcheck").addEventListener("change", (e) => {
      document.getElementById("hc-advanced-box").classList.toggle("hidden", !e.target.checked);
    });
    document.getElementById("bang-form").addEventListener("submit", onSaveBang);
    document.getElementById("bang-cancel-btn").addEventListener("click", resetBangForm);

    // Security, Backup, Bookmarklet & Browser Bookmarks Import
    document.getElementById("password-form").addEventListener("submit", onSavePassword);
    document.getElementById("pw-disable-btn").addEventListener("click", onDisablePassword);
    document.getElementById("export-btn").addEventListener("click", onExportBackup);
    document.getElementById("export-bookmarks-btn").addEventListener("click", onExportBookmarks);
    const importInput = document.getElementById("import-input");
    document.getElementById("import-btn").addEventListener("click", () => importInput.click());
    importInput.addEventListener("change", () => {
      if (importInput.files[0]) onImportBackup(importInput.files[0]);
      importInput.value = "";
    });

    const bmHtmlInput = document.getElementById("bookmarks-html-input");
    document.getElementById("bookmarks-import-btn").addEventListener("click", () => bmHtmlInput.click());
    document.getElementById("bookmarks-toolbar-btn").addEventListener("click", () => bmHtmlInput.click());
    bmHtmlInput.addEventListener("change", () => {
      if (bmHtmlInput.files[0]) onSelectBookmarksFile(bmHtmlInput.files[0]);
      bmHtmlInput.value = "";
    });
    document.getElementById("bm-select-all").addEventListener("click", () => setAllBookmarksChecked(true));
    document.getElementById("bm-select-none").addEventListener("click", () => setAllBookmarksChecked(false));
    document.getElementById("bm-confirm-import").addEventListener("click", onConfirmBookmarksImport);
    document.getElementById("copy-bookmarklet-btn").addEventListener("click", onCopyBookmarklet);
  }

  // ==================== WORKSPACES MANAGER ====================

  function getActiveWorkspace() {
    if (!state.workspaces || state.workspaces.length === 0) return null;
    return (
      state.workspaces.find((w) => w.id === state.activeWorkspaceId) || state.workspaces[0]
    );
  }

  function getActiveWorkspaceCategories() {
    const ws = getActiveWorkspace();
    if (!ws) return state.categories;
    return state.categories.filter((c) => (c.workspace_id || ws.id) === ws.id);
  }

  function renderWorkspacesBar() {
    const tabs = document.getElementById("settings-workspaces-tabs");
    const delBtn = document.getElementById("delete-workspace-btn");
    if (!tabs) return;
    tabs.innerHTML = "";
    const active = getActiveWorkspace();

    state.workspaces.forEach((ws, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ws-pill-btn";
      if (active && active.id === ws.id) btn.classList.add("active");
      const catCount = state.categories.filter((c) => (c.workspace_id || 1) === ws.id).length;
      btn.innerHTML = `<span class="ws-pill-idx">[${idx + 1}]</span> ${ws.icon ? escapeHtml(ws.icon) + " " : ""}${escapeHtml(ws.name)} <span class="ws-pill-cnt">${catCount}</span>`;
      btn.addEventListener("click", () => {
        state.activeWorkspaceId = ws.id;
        try {
          localStorage.setItem("kubstart_active_workspace", String(ws.id));
        } catch {
          // ignore
        }
        renderWorkspacesBar();
        renderCategoriesManager();
      });
      tabs.appendChild(btn);
    });

    if (delBtn) {
      delBtn.classList.toggle("hidden", state.workspaces.length <= 1);
    }
  }

  function openWorkspaceModal(ws) {
    document.getElementById("ws-modal-title").textContent = ws
      ? t("Workspace bearbeiten")
      : t("Neuer Workspace");
    document.getElementById("ws-id").value = ws ? ws.id : "";
    document.getElementById("ws-name").value = ws ? ws.name : "";
    document.getElementById("ws-icon").value = ws ? ws.icon : "";
    openModal("workspace-modal");
    document.getElementById("ws-name").focus();
  }

  async function onSaveWorkspace(e) {
    e.preventDefault();
    const id = document.getElementById("ws-id").value;
    const payload = {
      name: document.getElementById("ws-name").value.trim(),
      icon: document.getElementById("ws-icon").value.trim(),
    };
    try {
      if (id) {
        await API.updateWorkspace(id, payload);
        showToast(t("Workspace aktualisiert"));
      } else {
        const created = await API.createWorkspace(payload);
        state.activeWorkspaceId = created.id;
        try {
          localStorage.setItem("kubstart_active_workspace", String(created.id));
        } catch {
          // ignore
        }
        showToast(t("Workspace „{name}“ erstellt", { name: created.name }));
      }
      closeModal("workspace-modal");
      await reloadDashboard();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function deleteActiveWorkspace() {
    const ws = getActiveWorkspace();
    if (!ws || state.workspaces.length <= 1) return;
    const wsCats = getActiveWorkspaceCategories();
    const msg =
      wsCats.length > 0
        ? t("Workspace „{name}“ samt {count} Kategorie(n) und allen enthaltenen Links wirklich löschen?", {
            name: ws.name,
            count: wsCats.length,
          })
        : t("Workspace „{name}“ wirklich löschen?", { name: ws.name });
    if (!confirm(msg)) return;
    try {
      await API.deleteWorkspace(ws.id);
      state.activeWorkspaceId = null;
      await reloadDashboard();
      showToast(t("Workspace gelöscht"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // ==================== CATEGORIES & LINKS MANAGER ====================

  function renderCategoriesManager() {
    const container = document.getElementById("categories-manager");
    container.innerHTML = "";
    const wsCats = getActiveWorkspaceCategories();
    const activeWs = getActiveWorkspace();

    if (wsCats.length === 0) {
      const msg = activeWs
        ? t("Noch keine Kategorien im Workspace „{name}“ vorhanden. Klicke oben auf „+ Kategorie“.", { name: activeWs.name })
        : t("Noch keine Kategorien vorhanden. Klicke oben auf „+ Kategorie“.");
      container.innerHTML = `<div class="empty-state">${escapeHtml(msg)}</div>`;
      return;
    }

    for (const cat of wsCats) {
      const catLinks = state.links.filter((l) => l.category_id === cat.id);
      const block = document.createElement("div");
      block.className = "cat-block";
      block.dataset.catId = cat.id;
      block.draggable = true;

      // Category Drag & Drop
      block.addEventListener("dragstart", (e) => {
        if (e.target !== block) return;
        state.dragType = "category";
        state.dragId = cat.id;
        block.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
      });
      block.addEventListener("dragend", () => {
        block.classList.remove("dragging");
        document.querySelectorAll(".drag-over").forEach((el) => el.classList.remove("drag-over"));
        state.dragType = null;
        state.dragId = null;
      });
      block.addEventListener("dragover", (e) => {
        if (state.dragType !== "category" || state.dragId === cat.id) return;
        e.preventDefault();
        block.classList.add("drag-over");
      });
      block.addEventListener("dragleave", () => block.classList.remove("drag-over"));
      block.addEventListener("drop", async (e) => {
        if (state.dragType !== "category" || state.dragId === cat.id) return;
        e.preventDefault();
        block.classList.remove("drag-over");
        await moveCategoryBefore(state.dragId, cat.id);
      });

      const header = document.createElement("div");
      header.className = "cat-block-header";
      header.innerHTML = `
        <div class="cat-block-title">
          <span class="drag-handle" title="${escapeHtml(t("Kategorie verschieben"))}">⠿</span>
          <span>${cat.icon ? escapeHtml(cat.icon) + " " : ""}${escapeHtml(cat.name)}</span>
          <span class="category-count">${catLinks.length}</span>
        </div>
        <div class="cat-block-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-act="add-link">${escapeHtml(t("+ Link"))}</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="edit-cat">${escapeHtml(t("Bearbeiten"))}</button>
          <button type="button" class="btn btn-danger btn-sm" data-act="del-cat">${escapeHtml(t("Löschen"))}</button>
        </div>
      `;

      header.querySelector('[data-act="add-link"]').addEventListener("click", () => openLinkModal(null, cat.id));
      header.querySelector('[data-act="edit-cat"]').addEventListener("click", () => openCategoryModal(cat));
      header.querySelector('[data-act="del-cat"]').addEventListener("click", () => deleteCategory(cat));

      const list = document.createElement("div");
      list.className = "cat-links-list";
      list.dataset.catId = cat.id;

      // Allow dropping links onto category list (e.g. empty category or end of list)
      list.addEventListener("dragover", (e) => {
        if (state.dragType !== "link") return;
        e.preventDefault();
        list.classList.add("drag-over");
      });
      list.addEventListener("dragleave", (e) => {
        if (!list.contains(e.relatedTarget)) list.classList.remove("drag-over");
      });
      list.addEventListener("drop", async (e) => {
        if (state.dragType !== "link") return;
        e.preventDefault();
        list.classList.remove("drag-over");
        if (e.target.closest(".link-row")) return; // handled by row drop
        await moveLinkTo(state.dragId, cat.id, null);
      });

      if (catLinks.length === 0) {
        list.innerHTML = `<div class="empty-cat-hint">${escapeHtml(t("Keine Links in dieser Kategorie – ziehe einen Link hierher oder klicke auf „+ Link“."))}</div>`;
      } else {
        for (const link of catLinks) {
          const row = createLinkRow(link, cat.id);
          list.appendChild(row);
        }
      }

      block.appendChild(header);
      block.appendChild(list);
      container.appendChild(block);
    }
  }

  function createLinkRow(link, catId) {
    const row = document.createElement("div");
    row.className = "link-row";
    row.dataset.linkId = link.id;
    row.draggable = true;

    row.addEventListener("dragstart", (e) => {
      e.stopPropagation();
      state.dragType = "link";
      state.dragId = link.id;
      row.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
    });
    row.addEventListener("dragend", (e) => {
      e.stopPropagation();
      row.classList.remove("dragging");
      document.querySelectorAll(".drag-over").forEach((el) => el.classList.remove("drag-over"));
      state.dragType = null;
      state.dragId = null;
    });
    row.addEventListener("dragover", (e) => {
      if (state.dragType !== "link" || state.dragId === link.id) return;
      e.preventDefault();
      e.stopPropagation();
      row.classList.add("drag-over");
    });
    row.addEventListener("dragleave", () => row.classList.remove("drag-over"));
    row.addEventListener("drop", async (e) => {
      if (state.dragType !== "link" || state.dragId === link.id) return;
      e.preventDefault();
      e.stopPropagation();
      row.classList.remove("drag-over");
      await moveLinkTo(state.dragId, catId, link.id);
    });

    const handle = document.createElement("span");
    handle.className = "drag-handle";
    handle.title = t("Link verschieben");
    handle.textContent = "⠿";
    row.appendChild(handle);

    row.appendChild(ThemeHelper.createIconElement(link));

    const info = document.createElement("div");
    info.className = "link-row-info";
    info.innerHTML = `
      <div class="link-row-title">${escapeHtml(link.title)}${
      link.healthcheck_enabled ? ` <span class="hc-badge hc-up" title="${escapeHtml(t("Healthcheck aktiv"))}"><span class="hc-dot"></span>HC</span>` : ""
    }</div>
      <div class="link-row-url">${escapeHtml(link.url)}${link.description ? " · " + escapeHtml(link.description) : ""}</div>
    `;
    row.appendChild(info);

    const actions = document.createElement("div");
    actions.className = "link-row-actions";
    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn btn-ghost btn-sm";
    editBtn.textContent = t("Bearbeiten");
    editBtn.addEventListener("click", () => openLinkModal(link, catId));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-danger btn-sm";
    delBtn.textContent = t("Löschen");
    delBtn.addEventListener("click", () => deleteLink(link));

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);
    row.appendChild(actions);

    return row;
  }

  async function moveCategoryBefore(sourceId, targetId) {
    const ids = state.categories.map((c) => c.id);
    const fromIdx = ids.indexOf(sourceId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, sourceId);

    try {
      await API.reorderCategories(ids);
      await reloadDashboard();
      showToast(t("Kategorienreihenfolge gespeichert"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function moveLinkTo(sourceLinkId, targetCatId, beforeLinkId) {
    const moving = state.links.find((l) => l.id === sourceLinkId);
    if (!moving) return;

    // Neue Reihenfolge je betroffener Kategorie berechnen
    const affectedCats = new Set([moving.category_id, targetCatId]);
    const payload = [];

    for (const catId of affectedCats) {
      let list = state.links.filter((l) => l.category_id === catId && l.id !== sourceLinkId);
      if (catId === targetCatId) {
        if (beforeLinkId !== null) {
          const idx = list.findIndex((l) => l.id === beforeLinkId);
          if (idx >= 0) {
            list.splice(idx, 0, { ...moving, category_id: targetCatId });
          } else {
            list.push({ ...moving, category_id: targetCatId });
          }
        } else {
          list.push({ ...moving, category_id: targetCatId });
        }
      }
      list.forEach((item, pos) => {
        payload.push({ id: item.id, category_id: catId, position: pos });
      });
    }

    try {
      await API.reorderLinks(payload);
      await reloadDashboard();
      showToast(t("Reihenfolge gespeichert"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // ==================== CATEGORY CRUD ====================

  function openCategoryModal(cat) {
    document.getElementById("cat-modal-title").textContent = cat
      ? t("Kategorie bearbeiten")
      : t("Neue Kategorie");
    document.getElementById("cat-id").value = cat ? cat.id : "";
    document.getElementById("cat-name").value = cat ? cat.name : "";
    document.getElementById("cat-icon").value = cat ? cat.icon : "";

    const wsSelect = document.getElementById("cat-workspace");
    if (wsSelect) {
      wsSelect.innerHTML = "";
      for (const ws of state.workspaces) {
        const opt = document.createElement("option");
        opt.value = ws.id;
        opt.textContent = `${ws.icon ? ws.icon + " " : ""}${ws.name}`;
        wsSelect.appendChild(opt);
      }
      wsSelect.value = cat ? cat.workspace_id : state.activeWorkspaceId || state.workspaces[0]?.id || 1;
    }

    openModal("category-modal");
    document.getElementById("cat-name").focus();
  }

  async function onSaveCategory(e) {
    e.preventDefault();
    const id = document.getElementById("cat-id").value;
    const wsSelect = document.getElementById("cat-workspace");
    const payload = {
      name: document.getElementById("cat-name").value.trim(),
      icon: document.getElementById("cat-icon").value.trim(),
      workspace_id: wsSelect ? Number(wsSelect.value) : state.activeWorkspaceId || undefined,
    };
    try {
      if (id) {
        await API.updateCategory(id, payload);
        showToast(t("Kategorie aktualisiert"));
      } else {
        await API.createCategory(payload);
        showToast(t("Kategorie erstellt"));
      }
      closeModal("category-modal");
      await reloadDashboard();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function deleteCategory(cat) {
    const count = state.links.filter((l) => l.category_id === cat.id).length;
    const msg =
      count > 0
        ? t("Kategorie „{name}“ und alle {count} enthaltenen Links wirklich löschen?", { name: cat.name, count })
        : t("Kategorie „{name}“ wirklich löschen?", { name: cat.name });
    if (!confirm(msg)) return;
    try {
      await API.deleteCategory(cat.id);
      await reloadDashboard();
      showToast(t("Kategorie gelöscht"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // ==================== LINK CRUD & ICON PICKER ====================

  function openLinkModal(link, defaultCatId, prefill = null) {
    document.getElementById("link-modal-title").textContent = link
      ? t("Link bearbeiten")
      : t("Neuer Link");
    document.getElementById("link-id").value = link ? link.id : "";
    document.getElementById("link-title").value = link ? link.title : prefill?.title || "";
    document.getElementById("link-url").value = link ? link.url : prefill?.url || "";
    document.getElementById("link-description").value = link ? link.description : prefill?.description || "";
    const hcEnabled = Boolean(link?.healthcheck_enabled);
    document.getElementById("link-healthcheck").checked = hcEnabled;
    document.getElementById("hc-advanced-box").classList.toggle("hidden", !hcEnabled);
    document.getElementById("link-hc-interval").value = String(link?.healthcheck_interval_secs || 45);
    document.getElementById("link-hc-status").value =
      link?.healthcheck_expected_status != null ? String(link.healthcheck_expected_status) : "";
    document.getElementById("link-hc-keyword").value = link?.healthcheck_keyword || "";

    const select = document.getElementById("link-category");
    select.innerHTML = "";
    const wsNameById = new Map(state.workspaces.map((w) => [w.id, w.name]));
    const showWsPrefix = state.workspaces.length > 1;
    for (const cat of state.categories) {
      const opt = document.createElement("option");
      opt.value = cat.id;
      const wsPrefix = showWsPrefix && wsNameById.has(cat.workspace_id)
        ? `[${wsNameById.get(cat.workspace_id)}] `
        : "";
      opt.textContent = `${wsPrefix}${cat.icon ? cat.icon + " " : ""}${cat.name}`;
      select.appendChild(opt);
    }
    select.value = link ? link.category_id : defaultCatId;

    const newTabSelect = document.getElementById("link-new-tab");
    if (!link || link.open_in_new_tab === null || link.open_in_new_tab === undefined) {
      newTabSelect.value = "inherit";
    } else {
      newTabSelect.value = link.open_in_new_tab ? "true" : "false";
    }

    clearConvertedIcon();
    state.modalIconType = link ? link.icon_type : "initials";
    state.modalIconValue = link ? link.icon_value : "";

    document.getElementById("link-icon-url").value =
      state.modalIconType === "url" ? state.modalIconValue : "";
    document.getElementById("link-icon-initials").value =
      state.modalIconType === "initials" ? state.modalIconValue : "";

    // Reset selfh.st picker state for this modal session
    state.selfhst.query = "";
    state.selfhst.category = "";
    state.selfhst.importingSlug = "";
    state.selfhst.selectedSlug = extractSelfhstSlug(state.modalIconType, state.modalIconValue);
    state.selfhst.variant = state.selfhst.selectedSlug.endsWith("-light")
      ? "light"
      : state.selfhst.selectedSlug.endsWith("-dark")
      ? "dark"
      : "default";
    document.getElementById("selfhst-search").value = "";
    document.getElementById("selfhst-category").value = "";
    document.querySelectorAll("#selfhst-variant-segmented button").forEach((b) => {
      b.classList.toggle("active", b.dataset.variant === state.selfhst.variant);
    });

    const isSelfhstIcon = Boolean(state.selfhst.selectedSlug);
    const initialMode = !link
      ? "selfhst"
      : isSelfhstIcon
      ? "selfhst"
      : state.modalIconType === "upload"
      ? "upload"
      : state.modalIconType === "url"
      ? "url"
      : "initials";
    setIconMode(initialMode);
    renderIconGallery();
    updateLinkPreview();
    openModal("link-modal");
    document.getElementById("link-title").focus();
  }

  function extractSelfhstSlug(iconType, iconValue) {
    if (!iconValue) return "";
    if (iconType === "upload" && iconValue.startsWith("selfhst-")) {
      return iconValue.replace(/^selfhst-/, "").replace(/\.[^.]+$/, "");
    }
    if (iconType === "url" && iconValue.includes("/selfhst/icons")) {
      const m = iconValue.match(/\/([^/?#]+)\.(?:svg|png|webp|avif)(?:[?#].*)?$/i);
      return m ? m[1] : "";
    }
    return "";
  }

  function clearConvertedIcon() {
    if (state.convertedIcon?.previewUrl) {
      URL.revokeObjectURL(state.convertedIcon.previewUrl);
    }
    state.convertedIcon = null;
  }

  function getCurrentOriginalIconSrc() {
    if (state.modalIconType === "upload" && state.modalIconValue) {
      return `/uploads/icons/${encodeURIComponent(state.modalIconValue)}`;
    }
    if (state.modalIconType === "url" && state.modalIconValue) {
      return state.modalIconValue;
    }
    return "";
  }

  function syncIconRecolorUI() {
    const bar = document.getElementById("icon-recolor-bar");
    if (!bar || typeof IconThemeConverter === "undefined") return;

    const hasIcon = Boolean(getCurrentOriginalIconSrc());
    bar.classList.toggle("hidden", !hasIcon);
    if (!hasIcon) return;

    const palette = IconThemeConverter.getActiveThemePalette();
    const swatches = document.getElementById("icon-recolor-swatches");
    if (swatches) {
      const colors = [
        { hex: palette.accent, label: t("Akzent") },
        { hex: palette.accent2, label: t("Sekundär") },
        { hex: palette.text, label: t("Textfarbe") },
      ];
      swatches.innerHTML = "";
      for (const c of colors) {
        const dot = document.createElement("span");
        dot.className = "icon-recolor-dot";
        dot.style.background = c.hex;
        dot.title = `${c.label}: ${c.hex}`;
        swatches.appendChild(dot);
      }
    }

    const activeMode = state.convertedIcon?.mode || "";
    bar.querySelectorAll("[data-recolor]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.recolor === activeMode);
      btn.disabled = state.recoloring;
    });

    const resetBtn = document.getElementById("icon-recolor-reset");
    const badge = document.getElementById("icon-recolor-badge");
    const hasConverted = Boolean(state.convertedIcon);
    if (resetBtn) {
      resetBtn.classList.toggle("hidden", !hasConverted);
      resetBtn.disabled = state.recoloring;
    }
    if (badge) {
      badge.classList.toggle("hidden", !hasConverted);
    }
  }

  async function handleRecolorIcon(mode) {
    if (state.recoloring || typeof IconThemeConverter === "undefined") return;
    const src = getCurrentOriginalIconSrc();
    if (!src) return;

    state.recoloring = true;
    syncIconRecolorUI();
    try {
      const converted = await IconThemeConverter.convertIconUrl(src, mode);
      clearConvertedIcon();
      state.convertedIcon = { mode, ...converted };
      const labels = {
        palette: t("Theme-Palette"),
        accent: t("Akzentfarbe"),
        secondary: t("Sekundärfarbe"),
        text: t("Textfarbe"),
      };
      showToast(t("Icon in {target} konvertiert (Vorschau)", { target: labels[mode] || t("Theme-Farben") }));
    } catch (err) {
      showToast(err.message || t("Icon konnte nicht konvertiert werden"), "error");
    } finally {
      state.recoloring = false;
      updateLinkPreview();
    }
  }

  function setIconMode(mode) {
    state.modalIconMode = mode;
    document.querySelectorAll("#icon-type-segmented button").forEach((b) => {
      b.classList.toggle("active", b.dataset.iconOpt === mode);
    });
    ["selfhst", "upload", "gallery", "url", "initials"].forEach((p) => {
      document.getElementById(`icon-panel-${p}`).classList.toggle("hidden", p !== mode);
    });

    if (mode === "initials") {
      clearConvertedIcon();
      state.modalIconType = "initials";
      state.modalIconValue = document.getElementById("link-icon-initials").value.trim();
    } else if (mode === "url") {
      const urlVal = document.getElementById("link-icon-url").value.trim();
      if (state.modalIconType !== "url" || state.modalIconValue !== urlVal) {
        clearConvertedIcon();
      }
      state.modalIconType = "url";
      state.modalIconValue = urlVal;
    } else if (mode === "selfhst") {
      onEnterSelfhstTab();
    }
    updateLinkPreview();
  }

  function updateLinkPreview() {
    const preview = document.getElementById("link-live-preview");
    preview.innerHTML = "";
    const draft = {
      title: document.getElementById("link-title").value.trim() || t("Beispiel-App"),
      description: document.getElementById("link-description").value.trim() || t("Beschreibung"),
      icon_type: state.convertedIcon ? "url" : state.modalIconType,
      icon_value: state.convertedIcon ? state.convertedIcon.previewUrl : state.modalIconValue,
    };
    preview.appendChild(ThemeHelper.createIconElement(draft));
    const meta = document.createElement("div");
    meta.className = "link-meta";
    meta.innerHTML = `
      <div class="link-title">${escapeHtml(draft.title)}</div>
      <div class="link-desc">${escapeHtml(draft.description)}</div>
    `;
    preview.appendChild(meta);
    syncIconRecolorUI();
  }

  async function handleIconUpload(file) {
    try {
      const res = await API.uploadIcon(file);
      clearConvertedIcon();
      state.modalIconType = "upload";
      state.modalIconValue = res.filename;
      updateLinkPreview();
      await refreshIconsGallery();
      showToast(t("Icon hochgeladen"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function handleFetchFavicon() {
    const url = document.getElementById("link-url").value.trim();
    if (!url) {
      showToast(t("Bitte zuerst eine URL eingeben"), "error");
      return;
    }
    const btn = document.getElementById("fetch-favicon-btn");
    const oldText = btn.textContent;
    btn.disabled = true;
    btn.textContent = t("Lädt…");
    try {
      const res = await API.fetchFavicon(url);
      clearConvertedIcon();
      state.modalIconType = "upload";
      state.modalIconValue = res.filename;
      setIconMode("upload");
      updateLinkPreview();
      await refreshIconsGallery();
      showToast(t("Favicon erfolgreich abgerufen"));
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = oldText;
    }
  }

  function renderIconGallery() {
    const grid = document.getElementById("icon-gallery-grid");
    grid.innerHTML = "";
    if (state.icons.length === 0) {
      grid.innerHTML = `<div class="muted small">${escapeHtml(t("Noch keine Icons hochgeladen."))}</div>`;
      return;
    }
    for (const icon of state.icons) {
      const item = document.createElement("div");
      item.className = "gallery-item";
      if (state.modalIconType === "upload" && state.modalIconValue === icon.filename) {
        item.classList.add("selected");
      }

      const img = document.createElement("img");
      img.src = icon.url;
      img.alt = icon.filename;
      item.appendChild(img);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "gallery-delete";
      delBtn.title = t("Icon löschen");
      delBtn.textContent = "×";
      delBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (!confirm(t("Dieses hochgeladene Icon dauerhaft löschen?"))) return;
        try {
          await API.deleteIcon(icon.filename);
          if (state.modalIconType === "upload" && state.modalIconValue === icon.filename) {
            clearConvertedIcon();
            state.modalIconType = "initials";
            state.modalIconValue = "";
            updateLinkPreview();
          }
          await refreshIconsGallery();
          showToast(t("Icon entfernt"));
        } catch (err) {
          showToast(err.message, "error");
        }
      });
      item.appendChild(delBtn);

      item.addEventListener("click", () => {
        clearConvertedIcon();
        state.modalIconType = "upload";
        state.modalIconValue = icon.filename;
        renderIconGallery();
        updateLinkPreview();
      });

      grid.appendChild(item);
    }
  }

  // ==================== SELFH.ST ICON PICKER ====================

  function bindSelfhstEvents() {
    const searchInput = document.getElementById("selfhst-search");
    const categorySelect = document.getElementById("selfhst-category");
    const refreshBtn = document.getElementById("selfhst-refresh-btn");
    const loadMoreBtn = document.getElementById("selfhst-load-more");

    searchInput.addEventListener("input", () => {
      state.selfhst.query = searchInput.value.trim();
      clearTimeout(state.selfhst.debounceTimer);
      state.selfhst.debounceTimer = setTimeout(() => {
        loadSelfhstIcons({ reset: true });
      }, 220);
    });

    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        clearTimeout(state.selfhst.debounceTimer);
        state.selfhst.query = searchInput.value.trim();
        loadSelfhstIcons({ reset: true });
      }
    });

    categorySelect.addEventListener("change", () => {
      state.selfhst.category = categorySelect.value;
      loadSelfhstIcons({ reset: true });
    });

    document.querySelectorAll("#selfhst-variant-segmented button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selfhst.variant = btn.dataset.variant;
        document.querySelectorAll("#selfhst-variant-segmented button").forEach((b) => {
          b.classList.toggle("active", b.dataset.variant === state.selfhst.variant);
        });
        renderSelfhstGrid();
      });
    });

    refreshBtn.addEventListener("click", () => {
      loadSelfhstIcons({ reset: true, refresh: true });
    });

    loadMoreBtn.addEventListener("click", () => {
      loadSelfhstIcons({ reset: false });
    });
  }

  function onEnterSelfhstTab() {
    const searchInput = document.getElementById("selfhst-search");
    const linkTitle = document.getElementById("link-title").value.trim();
    const shouldAutoQuery = !searchInput.value.trim() && Boolean(linkTitle);

    state.selfhst.selectedSlug = extractSelfhstSlug(state.modalIconType, state.modalIconValue);

    if (shouldAutoQuery) {
      searchInput.value = linkTitle;
      state.selfhst.query = linkTitle;
      loadSelfhstIcons({ reset: true, autoFallbackFirstWord: true });
    } else {
      const key = `${state.selfhst.query}::${state.selfhst.category}`;
      if (!state.selfhst.loadedOnce || state.selfhst.error || state.selfhst.lastLoadedKey !== key) {
        loadSelfhstIcons({ reset: true });
      } else {
        renderSelfhstGrid();
      }
    }
  }

  async function loadSelfhstIcons({ reset = true, refresh = false, autoFallbackFirstWord = false } = {}) {
    const s = state.selfhst;
    const reqSeq = ++s.requestSeq;
    const offset = reset ? 0 : s.items.length;

    s.loading = true;
    s.error = null;
    if (reset) {
      s.items = [];
      s.total = 0;
    }
    renderSelfhstStatus();
    if (reset) renderSelfhstGrid();

    const loadMoreBtn = document.getElementById("selfhst-load-more");
    if (!reset && loadMoreBtn) {
      loadMoreBtn.disabled = true;
      loadMoreBtn.textContent = t("Lädt…");
    }

    try {
      const data = await API.searchSelfhstIcons({
        q: s.query,
        category: s.category,
        offset,
        limit: s.limit,
        refresh,
      });

      if (reqSeq !== s.requestSeq) return;

      // Falls automatische Titelsuche (z. B. "Proxmox VE") keine Treffer liefert, erstes Wort probieren
      if (autoFallbackFirstWord && reset && data.total === 0 && s.query.includes(" ")) {
        const firstWord = s.query.split(/\s+/)[0];
        if (firstWord && firstWord.length >= 2) {
          s.query = firstWord;
          document.getElementById("selfhst-search").value = firstWord;
          s.loading = false;
          await loadSelfhstIcons({ reset: true, refresh: false, autoFallbackFirstWord: false });
          return;
        }
      }

      s.loadedOnce = true;
      s.lastLoadedKey = `${s.query}::${s.category}`;
      s.total = data.total;
      s.catalogTotal = data.catalog_total;
      s.items = reset ? data.items : s.items.concat(data.items);
      s.offset = s.items.length;
      syncSelfhstCategories(data.categories || []);
    } catch (err) {
      if (reqSeq !== s.requestSeq) return;
      s.error = err.message || t("Fehler beim Laden des selfh.st/icons-Katalogs");
    } finally {
      if (reqSeq === s.requestSeq) {
        s.loading = false;
        renderSelfhstStatus();
        renderSelfhstGrid();
      }
    }
  }

  function syncSelfhstCategories(categories) {
    const select = document.getElementById("selfhst-category");
    if (!categories || categories.length === 0) {
      select.classList.add("hidden");
      return;
    }

    const prevKey = state.selfhst.categories.join("|");
    const nextKey = categories.join("|");
    if (prevKey !== nextKey) {
      state.selfhst.categories = categories;
      const current = state.selfhst.category;
      select.innerHTML = `<option value="">${escapeHtml(t("Alle Kategorien"))}</option>`;
      for (const cat of categories) {
        const opt = document.createElement("option");
        opt.value = cat;
        opt.textContent = cat;
        select.appendChild(opt);
      }
      select.value = current;
    }
    select.classList.remove("hidden");
  }

  function renderSelfhstStatus() {
    const statusEl = document.getElementById("selfhst-status");
    const s = state.selfhst;

    if (s.loading && s.items.length === 0) {
      statusEl.textContent = t("Lade Katalog von selfh.st/icons…");
      return;
    }
    if (s.error) {
      statusEl.textContent = t("Katalog nicht erreichbar");
      return;
    }
    if (s.query || s.category) {
      statusEl.textContent = t("{n} Treffer (von {total} Icons)", {
        n: s.total.toLocaleString(I18N.locale()),
        total: s.catalogTotal.toLocaleString(I18N.locale()),
      });
    } else {
      statusEl.textContent = t("{total} Icons verfügbar", { total: s.catalogTotal.toLocaleString(I18N.locale()) });
    }
  }

  function resolveSelfhstVariant(icon, requestedVariant) {
    if (requestedVariant === "light" && icon.light && icon.urls?.light) {
      return {
        variant: "light",
        slug: `${icon.reference}-light`,
        url: icon.urls.light,
      };
    }
    if (requestedVariant === "dark" && icon.dark && icon.urls?.dark) {
      return {
        variant: "dark",
        slug: `${icon.reference}-dark`,
        url: icon.urls.dark,
      };
    }
    return {
      variant: "default",
      slug: icon.reference,
      url: icon.urls.default,
    };
  }

  function renderSelfhstGrid() {
    const grid = document.getElementById("selfhst-grid");
    const moreWrap = document.getElementById("selfhst-more-wrap");
    const loadMoreBtn = document.getElementById("selfhst-load-more");
    const s = state.selfhst;

    grid.innerHTML = "";
    moreWrap.classList.add("hidden");

    if (s.loading && s.items.length === 0) {
      grid.innerHTML = `<div class="selfhst-state">${escapeHtml(t("Lade Icons von selfh.st/icons…"))}</div>`;
      return;
    }

    if (s.error) {
      const box = document.createElement("div");
      box.className = "selfhst-state";
      box.innerHTML = `<span>${escapeHtml(s.error)}</span>`;
      const retryBtn = document.createElement("button");
      retryBtn.type = "button";
      retryBtn.className = "btn btn-ghost btn-sm";
      retryBtn.textContent = t("Erneut versuchen");
      retryBtn.addEventListener("click", () => loadSelfhstIcons({ reset: true, refresh: true }));
      box.appendChild(retryBtn);
      grid.appendChild(box);
      return;
    }

    if (s.items.length === 0) {
      grid.innerHTML = `<div class="selfhst-state">${escapeHtml(t("Keine passenden Icons für „{q}“ gefunden.", { q: s.query || s.category }))}</div>`;
      return;
    }

    for (const icon of s.items) {
      const resolved = resolveSelfhstVariant(icon, s.variant);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "selfhst-item";
      if (s.selectedSlug === resolved.slug) {
        btn.classList.add("selected");
      }
      if (s.importingSlug === resolved.slug) {
        btn.classList.add("loading");
      }

      const variantsList = [t("Standard")];
      if (icon.light) variantsList.push(t("Hell"));
      if (icon.dark) variantsList.push(t("Dunkel"));
      const metaParts = [
        icon.name,
        `Ref: ${icon.reference}`,
        t("Varianten: {list}", { list: variantsList.join(", ") }),
      ];
      if (icon.category) metaParts.push(t("Kategorie: {name}", { name: icon.category }));
      if (icon.tags && icon.tags.length > 0) metaParts.push(`Tags: ${icon.tags.join(", ")}`);
      btn.title = metaParts.join("\n");

      if (icon.light || icon.dark) {
        const dots = document.createElement("span");
        dots.className = "selfhst-variant-dots";
        if (icon.light) {
          const d = document.createElement("span");
          d.className = "selfhst-dot selfhst-dot-light";
          d.title = t("Helle Variante verfügbar");
          dots.appendChild(d);
        }
        if (icon.dark) {
          const d = document.createElement("span");
          d.className = "selfhst-dot selfhst-dot-dark";
          d.title = t("Dunkle Variante verfügbar");
          dots.appendChild(d);
        }
        btn.appendChild(dots);
      }

      const thumb = document.createElement("div");
      thumb.className = `selfhst-thumb variant-${resolved.variant}`;

      const img = document.createElement("img");
      img.src = resolved.url;
      img.alt = icon.name;
      img.loading = "lazy";
      img.decoding = "async";
      img.onerror = () => {
        if (!img.dataset.fallbackTried && icon.png && !resolved.url.endsWith(".png")) {
          img.dataset.fallbackTried = "1";
          img.src = `https://cdn.jsdelivr.net/gh/selfhst/icons@main/png/${resolved.slug}.png`;
        } else {
          thumb.textContent = icon.name.slice(0, 2).toUpperCase();
        }
      };
      thumb.appendChild(img);
      btn.appendChild(thumb);

      const label = document.createElement("span");
      label.className = "selfhst-name";
      label.textContent = s.importingSlug === resolved.slug ? t("Lädt…") : icon.name;
      btn.appendChild(label);

      btn.addEventListener("click", () => handleSelectSelfhstIcon(icon, resolved));
      grid.appendChild(btn);
    }

    const remaining = s.total - s.items.length;
    if (remaining > 0) {
      moreWrap.classList.remove("hidden");
      loadMoreBtn.disabled = false;
      loadMoreBtn.textContent = t("Mehr laden ({n} weitere)", { n: remaining.toLocaleString(I18N.locale()) });
    }
  }

  async function handleSelectSelfhstIcon(icon, resolved) {
    const saveLocal = document.getElementById("selfhst-save-local").checked;

    if (!saveLocal) {
      clearConvertedIcon();
      state.modalIconType = "url";
      state.modalIconValue = resolved.url;
      state.selfhst.selectedSlug = resolved.slug;
      document.getElementById("link-icon-url").value = resolved.url;
      updateLinkPreview();
      renderSelfhstGrid();
      showToast(t("Icon „{name}“ ausgewählt", { name: icon.name }));
      return;
    }

    state.selfhst.importingSlug = resolved.slug;
    renderSelfhstGrid();

    try {
      const res = await API.importSelfhstIcon({
        reference: icon.reference,
        variant: resolved.variant,
        format: icon.preferred_format,
      });
      clearConvertedIcon();
      state.modalIconType = "upload";
      state.modalIconValue = res.filename;
      state.selfhst.selectedSlug = resolved.slug;
      updateLinkPreview();
      await refreshIconsGallery();
      showToast(t("Icon „{name}“ lokal gespeichert", { name: icon.name }));
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      state.selfhst.importingSlug = "";
      renderSelfhstGrid();
    }
  }

  async function onSaveLink(e) {
    e.preventDefault();
    const id = document.getElementById("link-id").value;
    const newTabVal = document.getElementById("link-new-tab").value;
    const openInNewTab = newTabVal === "inherit" ? null : newTabVal === "true";
    const submitBtn = document.querySelector('#link-form button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const existingLink = id ? state.links.find((l) => String(l.id) === String(id)) : null;
      let originalBackup = null;

      if (state.convertedIcon) {
        if (existingLink?.icon_original_type && existingLink?.icon_original_value) {
          originalBackup = {
            type: existingLink.icon_original_type,
            value: existingLink.icon_original_value,
          };
        } else if (state.modalIconType === "upload" || state.modalIconType === "url") {
          originalBackup = {
            type: state.modalIconType,
            value: state.modalIconValue,
          };
        }

        const { blob, ext, mime } = state.convertedIcon;
        const file = new File([blob], `themed-icon.${ext}`, { type: mime });
        const uploaded = await API.uploadIcon(file);
        state.modalIconType = "upload";
        state.modalIconValue = uploaded.filename;
        clearConvertedIcon();
        await refreshIconsGallery();
      }

      const rawExpected = document.getElementById("link-hc-status").value.trim();
      let expectedStatus = null;
      if (rawExpected !== "") {
        const parsedCode = Number(rawExpected);
        if (!Number.isInteger(parsedCode) || parsedCode < 100 || parsedCode > 599) {
          showToast(t("Erwarteter HTTP-Status muss zwischen 100 und 599 liegen"), "error");
          return;
        }
        expectedStatus = parsedCode;
      }

      const payload = {
        category_id: Number(document.getElementById("link-category").value),
        title: document.getElementById("link-title").value.trim(),
        url: document.getElementById("link-url").value.trim(),
        description: document.getElementById("link-description").value.trim(),
        icon_type: state.modalIconType,
        icon_value: state.modalIconValue,
        open_in_new_tab: openInNewTab,
        healthcheck_enabled: document.getElementById("link-healthcheck").checked,
        healthcheck_interval_secs: Number(document.getElementById("link-hc-interval").value) || 45,
        healthcheck_expected_status: expectedStatus,
        healthcheck_keyword: document.getElementById("link-hc-keyword").value.trim(),
      };

      if (id && originalBackup) {
        payload.icon_original_type = originalBackup.type;
        payload.icon_original_value = originalBackup.value;
      }

      if (id) {
        await API.updateLink(id, payload);
        showToast(t("Link aktualisiert"));
      } else {
        const created = await API.createLink(payload);
        if (originalBackup && created?.id) {
          await API.updateLink(created.id, {
            icon_original_type: originalBackup.type,
            icon_original_value: originalBackup.value,
          });
        }
        showToast(t("Link erstellt"));
      }
      closeModal("link-modal");
      await reloadDashboard();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  async function deleteLink(link) {
    if (!confirm(t("Link „{title}“ wirklich löschen?", { title: link.title }))) return;
    try {
      await API.deleteLink(link.id);
      await reloadDashboard();
      showToast(t("Link gelöscht"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // ==================== DESIGN SETTINGS ====================

  let designDraft = {};

  function populateDesignForm() {
    const s = state.settings;
    designDraft = { ...s };

    document.getElementById("set-title").value = s.site_title || "";
    document.getElementById("set-subtitle").value = s.site_subtitle || "";
    document.getElementById("set-show-clock").checked = Boolean(s.show_clock);
    document.getElementById("set-new-tab").checked = Boolean(s.open_links_in_new_tab);
    document.getElementById("set-accent").value = s.accent_color || "#3b82f6";
    document.getElementById("set-columns").value = s.columns || "auto";
    document.getElementById("set-language").value = s.language || "auto";
    document.getElementById("set-custom-css").value = s.custom_css || "";
    updateCustomCssSize();
    document.getElementById("set-bg-blur").value = s.background_blur ?? 0;
    document.getElementById("bg-blur-val").textContent = s.background_blur ?? 0;
    const opPct = Math.round((s.background_opacity ?? 0.45) * 100);
    document.getElementById("set-bg-opacity").value = opPct;
    document.getElementById("bg-opacity-val").textContent = opPct;

    syncDesignControlsUI();
  }

  function syncDesignControlsUI() {
    document.querySelectorAll("#layout-segmented button").forEach((b) => {
      b.classList.toggle("active", b.dataset.layoutOpt === (designDraft.layout || "terminal"));
    });
    document.querySelectorAll("#theme-segmented button").forEach((b) => {
      b.classList.toggle("active", b.dataset.themeOpt === designDraft.theme);
    });
    document.querySelectorAll("#tile-size-segmented button").forEach((b) => {
      b.classList.toggle("active", b.dataset.sizeOpt === designDraft.tile_size);
    });
    document.querySelectorAll("#bg-type-segmented button").forEach((b) => {
      b.classList.toggle("active", b.dataset.bgOpt === designDraft.background_type);
    });
    document.querySelectorAll("#color-swatches .swatch").forEach((s) => {
      s.classList.toggle("active", s.dataset.color.toLowerCase() === (designDraft.accent_color || "").toLowerCase());
    });
    document.querySelectorAll("#gradient-grid .gradient-chip").forEach((g) => {
      g.classList.toggle("active", g.dataset.gradient === designDraft.background_value);
    });

    document
      .getElementById("bg-gradient-picker")
      .classList.toggle("hidden", designDraft.background_type !== "gradient");
    document
      .getElementById("bg-image-picker")
      .classList.toggle("hidden", designDraft.background_type !== "image");

    const bgLabel = document.getElementById("bg-current-label");
    bgLabel.textContent =
      designDraft.background_type === "image" && designDraft.background_value
        ? t("Bild aktiv")
        : t("Kein Bild ausgewählt");

    ThemeHelper.applySettings(designDraft);
    syncBatchRecolorUI();
  }

  const CUSTOM_CSS_MAX_BYTES = 64 * 1024;

  function updateCustomCssSize() {
    const el = document.getElementById("custom-css-size");
    const ta = document.getElementById("set-custom-css");
    if (!el || !ta) return;
    const bytes = new TextEncoder().encode(ta.value).length;
    el.textContent = t("{kb} / 64 KB", { kb: (bytes / 1024).toFixed(1) });
    el.classList.toggle("form-error", bytes > CUSTOM_CSS_MAX_BYTES);
  }

  // ==================== BATCH ICON THEME CONVERTER ====================

  function getLinkSourceIcon(link) {
    if (link.icon_original_type && link.icon_original_value) {
      return { type: link.icon_original_type, value: link.icon_original_value };
    }
    if ((link.icon_type === "upload" || link.icon_type === "url") && link.icon_value) {
      return { type: link.icon_type, value: link.icon_value };
    }
    return null;
  }

  function iconRefToSrc(ref) {
    if (!ref) return "";
    if (ref.type === "upload") return `/uploads/icons/${encodeURIComponent(ref.value)}`;
    if (ref.type === "url") return ref.value;
    return "";
  }

  function syncBatchRecolorUI() {
    if (typeof IconThemeConverter === "undefined") return;
    const swatches = document.getElementById("batch-recolor-swatches");
    const runBtn = document.getElementById("batch-recolor-run");
    const restoreBtn = document.getElementById("batch-recolor-restore");
    const metaEl = document.getElementById("batch-recolor-meta");
    if (!runBtn) return;

    document.querySelectorAll("#batch-recolor-mode [data-batch-mode]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.batchMode === state.batchRecolorMode);
      btn.disabled = state.batchRecolorRunning;
    });

    if (swatches) {
      const palette = IconThemeConverter.getActiveThemePalette();
      const colors = [
        { hex: palette.accent, label: t("Akzent") },
        { hex: palette.accent2, label: t("Sekundär") },
        { hex: palette.text, label: t("Textfarbe") },
      ];
      swatches.innerHTML = "";
      for (const c of colors) {
        const dot = document.createElement("span");
        dot.className = "icon-recolor-dot";
        dot.style.background = c.hex;
        dot.title = `${c.label}: ${c.hex}`;
        swatches.appendChild(dot);
      }
    }

    const eligible = state.links.filter((l) => Boolean(getLinkSourceIcon(l)));
    const backedUp = state.links.filter((l) => Boolean(l.icon_original_type && l.icon_original_value));

    runBtn.disabled = state.batchRecolorRunning || eligible.length === 0;
    if (restoreBtn) {
      restoreBtn.classList.toggle("hidden", backedUp.length === 0);
      restoreBtn.disabled = state.batchRecolorRunning;
      restoreBtn.textContent = t("↺ Alle Originale wiederherstellen ({n})", { n: backedUp.length });
    }
    if (metaEl) {
      metaEl.textContent =
        eligible.length === 0
          ? t("Keine Bild-Icons vorhanden (Initialen-Icons werden übersprungen).")
          : t("{n} Icon(s) konvertierbar · {b} Original(e) gesichert", { n: eligible.length, b: backedUp.length });
    }
  }

  function setBatchProgress(visible, current, total, label) {
    const wrap = document.getElementById("batch-recolor-progress-wrap");
    const fill = document.getElementById("batch-recolor-progress-fill");
    const text = document.getElementById("batch-recolor-progress-text");
    if (!wrap) return;
    wrap.classList.toggle("hidden", !visible);
    if (!visible) return;
    const pct = total > 0 ? Math.round((current / total) * 100) : 0;
    if (fill) fill.style.width = `${pct}%`;
    if (text) text.textContent = label;
  }

  async function runBatchRecolor() {
    if (state.batchRecolorRunning || typeof IconThemeConverter === "undefined") return;
    const targets = state.links
      .map((link) => ({ link, orig: getLinkSourceIcon(link) }))
      .filter((entry) => Boolean(entry.orig));

    if (targets.length === 0) {
      showToast(t("Keine konvertierbaren Bild-Icons vorhanden"), "error");
      return;
    }

    state.batchRecolorRunning = true;
    syncBatchRecolorUI();
    setBatchProgress(true, 0, targets.length, t("Starte Konvertierung (0 / {total})…", { total: targets.length }));

    let convertedCount = 0;
    let failedCount = 0;
    // Cache gleicher Original-Icons, damit identische Icons nur 1x hochgeladen werden
    const cache = new Map();

    try {
      for (let i = 0; i < targets.length; i++) {
        const { link, orig } = targets[i];
        setBatchProgress(
          true,
          i,
          targets.length,
          t("Konvertiere „{title}“ ({i} / {total})…", { title: link.title, i: i + 1, total: targets.length })
        );

        const src = iconRefToSrc(orig);
        const cacheKey = `${orig.type}::${orig.value}`;
        try {
          let filename = cache.get(cacheKey);
          if (!filename) {
            const converted = await IconThemeConverter.convertIconUrl(src, state.batchRecolorMode);
            try {
              const file = new File([converted.blob], `themed-batch.${converted.ext}`, {
                type: converted.mime,
              });
              const uploaded = await API.uploadIcon(file);
              filename = uploaded.filename;
              cache.set(cacheKey, filename);
            } finally {
              if (converted.previewUrl) URL.revokeObjectURL(converted.previewUrl);
            }
          }

          await API.updateLink(link.id, {
            icon_type: "upload",
            icon_value: filename,
            icon_original_type: orig.type,
            icon_original_value: orig.value,
          });
          convertedCount++;
        } catch {
          failedCount++;
        }
      }

      setBatchProgress(
        true,
        targets.length,
        targets.length,
        t("Fertig: {n} konvertiert", { n: convertedCount }) +
          (failedCount ? t(", {n} übersprungen (z. B. externe CORS-URL)", { n: failedCount }) : "")
      );
      await reloadDashboard();
      await refreshIconsGallery();
      showToast(
        failedCount
          ? t("{n} Icons angepasst ({f} übersprungen)", { n: convertedCount, f: failedCount })
          : t("{n} Icons ans Theme angepasst", { n: convertedCount })
      );
    } finally {
      state.batchRecolorRunning = false;
      syncBatchRecolorUI();
    }
  }

  async function restoreAllOriginalIcons() {
    if (state.batchRecolorRunning) return;
    const targets = state.links.filter((l) => Boolean(l.icon_original_type && l.icon_original_value));
    if (targets.length === 0) return;
    if (!confirm(t("Originale für alle {n} umgefärbten Icons wiederherstellen?", { n: targets.length }))) return;

    state.batchRecolorRunning = true;
    syncBatchRecolorUI();
    setBatchProgress(true, 0, targets.length, t("Stelle Originale wieder her (0 / {total})…", { total: targets.length }));

    let restored = 0;
    try {
      for (let i = 0; i < targets.length; i++) {
        const link = targets[i];
        setBatchProgress(
          true,
          i,
          targets.length,
          t("Stelle „{title}“ wieder her ({i} / {total})…", { title: link.title, i: i + 1, total: targets.length })
        );
        await API.updateLink(link.id, {
          icon_type: link.icon_original_type,
          icon_value: link.icon_original_value,
          clear_icon_original: true,
        });
        restored++;
      }
      setBatchProgress(true, targets.length, targets.length, t("{n} Original-Icon(s) wiederhergestellt", { n: restored }));
      await reloadDashboard();
      showToast(t("{n} Original-Icon(s) wiederhergestellt", { n: restored }));
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      state.batchRecolorRunning = false;
      syncBatchRecolorUI();
    }
  }

  function bindDesignControls() {
    document.querySelectorAll("#layout-segmented button").forEach((b) => {
      b.addEventListener("click", () => {
        designDraft.layout = b.dataset.layoutOpt;
        syncDesignControlsUI();
      });
    });

    document.querySelectorAll("#theme-segmented button").forEach((b) => {
      b.addEventListener("click", () => {
        designDraft.theme = b.dataset.themeOpt;
        const suggestedAccent = ThemeHelper.THEME_DEFAULT_ACCENTS?.[designDraft.theme];
        if (suggestedAccent) {
          designDraft.accent_color = suggestedAccent;
          document.getElementById("set-accent").value = suggestedAccent;
        }
        syncDesignControlsUI();
      });
    });

    document.querySelectorAll("#tile-size-segmented button").forEach((b) => {
      b.addEventListener("click", () => {
        designDraft.tile_size = b.dataset.sizeOpt;
        syncDesignControlsUI();
      });
    });

    document.querySelectorAll("#bg-type-segmented button").forEach((b) => {
      b.addEventListener("click", () => {
        designDraft.background_type = b.dataset.bgOpt;
        if (designDraft.background_type === "gradient" && !["aurora", "midnight", "ocean", "emerald", "sunset", "carbon"].includes(designDraft.background_value)) {
          designDraft.background_value = "aurora";
        }
        syncDesignControlsUI();
      });
    });

    document.getElementById("set-accent").addEventListener("input", (e) => {
      designDraft.accent_color = e.target.value;
      syncDesignControlsUI();
    });

    document.querySelectorAll("#color-swatches .swatch").forEach((s) => {
      s.addEventListener("click", () => {
        designDraft.accent_color = s.dataset.color;
        document.getElementById("set-accent").value = s.dataset.color;
        syncDesignControlsUI();
      });
    });

    document.querySelectorAll("#gradient-grid .gradient-chip").forEach((g) => {
      g.addEventListener("click", () => {
        designDraft.background_type = "gradient";
        designDraft.background_value = g.dataset.gradient;
        syncDesignControlsUI();
      });
    });

    const bgInput = document.getElementById("bg-upload-input");
    document.getElementById("bg-upload-btn").addEventListener("click", () => bgInput.click());
    bgInput.addEventListener("change", async () => {
      if (!bgInput.files[0]) return;
      try {
        const res = await API.uploadBackground(bgInput.files[0]);
        designDraft.background_type = "image";
        designDraft.background_value = res.url;
        syncDesignControlsUI();
        showToast(t("Hintergrundbild hochgeladen – bitte noch speichern"));
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        bgInput.value = "";
      }
    });

    document.getElementById("set-custom-css").addEventListener("input", updateCustomCssSize);
    document.getElementById("set-custom-css").addEventListener("keydown", (e) => {
      // Tab im CSS-Editor als Einrückung statt Fokuswechsel
      if (e.key !== "Tab" || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      const ta = e.target;
      const start = ta.selectionStart;
      ta.setRangeText("  ", start, ta.selectionEnd, "end");
      updateCustomCssSize();
    });

    document.getElementById("set-bg-blur").addEventListener("input", (e) => {
      designDraft.background_blur = Number(e.target.value);
      document.getElementById("bg-blur-val").textContent = e.target.value;
      ThemeHelper.applySettings(designDraft);
    });

    document.getElementById("set-bg-opacity").addEventListener("input", (e) => {
      designDraft.background_opacity = Number(e.target.value) / 100;
      document.getElementById("bg-opacity-val").textContent = e.target.value;
      ThemeHelper.applySettings(designDraft);
    });

    document.getElementById("design-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        site_title: document.getElementById("set-title").value.trim() || "KubStart",
        site_subtitle: document.getElementById("set-subtitle").value.trim(),
        show_clock: document.getElementById("set-show-clock").checked,
        open_links_in_new_tab: document.getElementById("set-new-tab").checked,
        layout: designDraft.layout || "terminal",
        theme: designDraft.theme,
        accent_color: designDraft.accent_color,
        tile_size: designDraft.tile_size,
        columns: document.getElementById("set-columns").value,
        background_type: designDraft.background_type,
        background_value: designDraft.background_value,
        background_blur: Number(document.getElementById("set-bg-blur").value),
        background_opacity: Number(document.getElementById("set-bg-opacity").value) / 100,
        language: document.getElementById("set-language").value,
        custom_css: document.getElementById("set-custom-css").value,
      };
      try {
        state.settings = await API.updateSettings(payload);
        if (I18N.syncSetting(state.settings.language)) return;
        ThemeHelper.applySettings(state.settings);
        showToast(t("Design-Einstellungen gespeichert"));
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  }

  // ==================== WIDGETS SETTINGS ====================

  function updateFreshRssSelectionSummary() {
    const el = document.getElementById("freshrss-selection-summary");
    if (!el) return;
    const count = state.freshrssSelectedIds.size;
    if (count === 0) {
      el.textContent = t("Alle abonnierten Feeds aktiv (keine Filterung)");
    } else if (state.freshrssFeeds.length > 0) {
      el.textContent = t("{n} von {total} Feeds ausgewählt", { n: count, total: state.freshrssFeeds.length });
    } else {
      el.textContent = t("{n} Feed(s) ausgewählt", { n: count });
    }
  }

  function renderFreshRssFeedsList() {
    const wrap = document.getElementById("freshrss-feeds-wrap");
    const list = document.getElementById("freshrss-feeds-list");
    if (!wrap || !list) return;

    updateFreshRssSelectionSummary();

    if (state.freshrssFeeds.length === 0) {
      wrap.classList.add("hidden");
      list.innerHTML = "";
      return;
    }

    wrap.classList.remove("hidden");
    list.innerHTML = "";

    const q = state.freshrssFilter;
    const filtered = state.freshrssFeeds.filter(
      (f) =>
        !q ||
        f.title.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        (f.url || "").toLowerCase().includes(q)
    );

    if (filtered.length === 0) {
      list.innerHTML = `<div class="muted small" style="padding:0.5rem;">${escapeHtml(t("Keine Feeds passen zum Filter."))}</div>`;
      return;
    }

    // Nach Kategorie gruppieren
    const groups = new Map();
    for (const feed of filtered) {
      const cat = feed.category || t("Allgemein");
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat).push(feed);
    }

    for (const [catName, feeds] of groups.entries()) {
      const groupEl = document.createElement("div");
      groupEl.className = "freshrss-cat-group";

      const head = document.createElement("div");
      head.className = "freshrss-cat-head";
      head.textContent = `${catName} (${feeds.length})`;
      groupEl.appendChild(head);

      for (const feed of feeds) {
        const row = document.createElement("label");
        row.className = "freshrss-feed-item";

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = state.freshrssSelectedIds.has(feed.id);
        cb.addEventListener("change", () => {
          if (cb.checked) state.freshrssSelectedIds.add(feed.id);
          else state.freshrssSelectedIds.delete(feed.id);
          updateFreshRssSelectionSummary();
        });
        row.appendChild(cb);

        const titleSpan = document.createElement("span");
        titleSpan.className = "freshrss-feed-title";
        titleSpan.textContent = feed.title;
        titleSpan.title = feed.url || feed.id;
        row.appendChild(titleSpan);

        groupEl.appendChild(row);
      }

      list.appendChild(groupEl);
    }
  }

  async function onLoadFreshRssFeeds() {
    const btn = document.getElementById("freshrss-load-feeds-btn");
    const oldText = btn.textContent;
    btn.disabled = true;
    btn.textContent = t("Verbinde…");
    try {
      const url = document.getElementById("set-freshrss-url").value.trim();
      const username = document.getElementById("set-freshrss-user").value.trim();
      const password = document.getElementById("set-freshrss-pass").value.trim();
      const res = await API.listFreshRssFeeds({
        url: url || undefined,
        username: username || undefined,
        password: password || undefined,
      });
      state.freshrssFeeds = res.feeds || [];
      renderFreshRssFeedsList();
      showToast(t("{n} Feeds von FreshRSS geladen", { n: state.freshrssFeeds.length }));
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = oldText;
    }
  }

  function populateWidgetsForm() {
    const s = state.settings;
    document.getElementById("set-weather-enabled").checked = Boolean(s.weather_enabled);
    document.getElementById("set-weather-location").value = s.weather_location || "";
    document.getElementById("set-weather-unit").value = s.weather_unit || "celsius";
    document.getElementById("set-weather-position").value = s.weather_position || "below_search";
    document.getElementById("set-rss-enabled").checked = Boolean(s.rss_enabled);
    document.getElementById("set-rss-feeds").value = s.rss_feeds || "";
    document.getElementById("set-rss-max").value = String(s.rss_max_items || 6);

    const frEnabled = Boolean(s.freshrss_enabled);
    document.getElementById("set-freshrss-enabled").checked = frEnabled;
    document.getElementById("freshrss-config-box").classList.toggle("hidden", !frEnabled);
    document.getElementById("set-freshrss-url").value = s.freshrss_url || "";
    document.getElementById("set-freshrss-user").value = s.freshrss_username || "";
    const passInput = document.getElementById("set-freshrss-pass");
    passInput.value = "";
    passInput.placeholder = s.freshrss_has_password
      ? t("Gespeichert (leer lassen zum Beibehalten)")
      : t("API-Passwort (Profil → API-Verwaltung)");
    document.getElementById("set-freshrss-unread").checked = Boolean(s.freshrss_unread_only);
    state.freshrssSelectedIds = new Set(Array.isArray(s.freshrss_feed_ids) ? s.freshrss_feed_ids : []);
    renderFreshRssFeedsList();

    document.getElementById("set-cal-enabled").checked = Boolean(s.calendar_enabled);
    document.getElementById("set-cal-urls").value = s.calendar_ics_urls || "";
    document.getElementById("set-cal-max").value = String(s.calendar_max_events || 3);
  }

  async function onSaveWidgetsSettings(e) {
    e.preventDefault();
    const passVal = document.getElementById("set-freshrss-pass").value.trim();
    const payload = {
      weather_enabled: document.getElementById("set-weather-enabled").checked,
      weather_location: document.getElementById("set-weather-location").value.trim(),
      weather_unit: document.getElementById("set-weather-unit").value,
      weather_position: document.getElementById("set-weather-position").value,
      rss_enabled: document.getElementById("set-rss-enabled").checked,
      rss_feeds: document.getElementById("set-rss-feeds").value.trim(),
      rss_max_items: Number(document.getElementById("set-rss-max").value) || 6,
      freshrss_enabled: document.getElementById("set-freshrss-enabled").checked,
      freshrss_url: document.getElementById("set-freshrss-url").value.trim(),
      freshrss_username: document.getElementById("set-freshrss-user").value.trim(),
      freshrss_feed_ids: Array.from(state.freshrssSelectedIds),
      freshrss_unread_only: document.getElementById("set-freshrss-unread").checked,
      calendar_enabled: document.getElementById("set-cal-enabled").checked,
      calendar_ics_urls: document.getElementById("set-cal-urls").value.trim(),
      calendar_max_events: Number(document.getElementById("set-cal-max").value) || 3,
    };
    if (passVal) {
      payload.freshrss_password = passVal;
    }
    try {
      state.settings = await API.updateSettings(payload);
      populateWidgetsForm();
      showToast(t("Widget-Einstellungen gespeichert"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // ==================== SEARCH SETTINGS ====================

  function populateSearchForm() {
    const s = state.settings;
    document.getElementById("set-search-enabled").checked = Boolean(s.search_enabled);
    document.getElementById("set-search-engine").value = s.search_engine || "duckduckgo";
    document.getElementById("set-search-custom").value = s.search_custom_url || "";
    document
      .getElementById("custom-search-url-wrap")
      .classList.toggle("hidden", s.search_engine !== "custom");
  }

  async function onSaveSearchSettings(e) {
    e.preventDefault();
    const payload = {
      search_enabled: document.getElementById("set-search-enabled").checked,
      search_engine: document.getElementById("set-search-engine").value,
      search_custom_url: document.getElementById("set-search-custom").value.trim(),
    };
    try {
      state.settings = await API.updateSettings(payload);
      showToast(t("Sucheinstellungen gespeichert"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // ==================== CUSTOM BANGS ====================

  function renderBangsList() {
    const list = document.getElementById("bangs-list");
    if (!list) return;
    list.innerHTML = "";

    if (!state.customBangs || state.customBangs.length === 0) {
      list.innerHTML = `<div class="muted small">${escapeHtml(t("Noch keine eigenen !-Befehle angelegt."))}</div>`;
      return;
    }

    for (const bang of state.customBangs) {
      const row = document.createElement("div");
      row.className = "bang-row";

      const chip = document.createElement("span");
      chip.className = "bang-trigger-chip";
      chip.textContent = bang.trigger;
      row.appendChild(chip);

      const info = document.createElement("div");
      info.className = "bang-row-info";
      info.innerHTML = `
        <div class="bang-row-title">${escapeHtml(bang.label)}${
        bang.description ? ` <span class="muted small">· ${escapeHtml(bang.description)}</span>` : ""
      }</div>
        <div class="bang-row-url">${escapeHtml(bang.url_template)}</div>
      `;
      row.appendChild(info);

      const actions = document.createElement("div");
      actions.className = "bang-row-actions";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-ghost btn-sm";
      editBtn.textContent = t("Bearbeiten");
      editBtn.addEventListener("click", () => startEditBang(bang));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger btn-sm";
      delBtn.textContent = t("Löschen");
      delBtn.addEventListener("click", () => deleteBang(bang));

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      row.appendChild(actions);
      list.appendChild(row);
    }
  }

  function startEditBang(bang) {
    document.getElementById("bang-id").value = bang.id;
    document.getElementById("bang-trigger").value = bang.trigger;
    document.getElementById("bang-label").value = bang.label;
    document.getElementById("bang-url").value = bang.url_template;
    document.getElementById("bang-desc").value = bang.description || "";
    document.getElementById("bang-save-btn").textContent = t("Änderungen speichern");
    document.getElementById("bang-cancel-btn").classList.remove("hidden");
    document.getElementById("bang-trigger").focus();
  }

  function resetBangForm() {
    document.getElementById("bang-id").value = "";
    document.getElementById("bang-form").reset();
    document.getElementById("bang-save-btn").textContent = t("Befehl hinzufügen");
    document.getElementById("bang-cancel-btn").classList.add("hidden");
  }

  async function onSaveBang(e) {
    e.preventDefault();
    const id = document.getElementById("bang-id").value;
    const payload = {
      trigger: document.getElementById("bang-trigger").value.trim(),
      label: document.getElementById("bang-label").value.trim(),
      url_template: document.getElementById("bang-url").value.trim(),
      description: document.getElementById("bang-desc").value.trim(),
    };
    try {
      if (id) {
        await API.updateBang(id, payload);
        showToast(t("Befehl aktualisiert"));
      } else {
        await API.createBang(payload);
        showToast(t("Eigener !-Befehl hinzugefügt"));
      }
      resetBangForm();
      await reloadDashboard();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function deleteBang(bang) {
    if (!confirm(t("Befehl „{trigger}“ ({label}) wirklich löschen?", { trigger: bang.trigger, label: bang.label }))) return;
    try {
      await API.deleteBang(bang.id);
      if (document.getElementById("bang-id").value === String(bang.id)) {
        resetBangForm();
      }
      await reloadDashboard();
      showToast(t("Befehl gelöscht"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // ==================== BOOKMARKLET & QUICK-ADD ====================

  function buildBookmarkletCode() {
    const origin = window.location.origin;
    return `javascript:(()=>{const u=encodeURIComponent(location.href),t=encodeURIComponent(document.title||'');window.open(${JSON.stringify(
      origin + "/settings?quick_add=1&url="
    )}+u+'&title='+t,'_blank');})();`;
  }

  function initBookmarkletUI() {
    const link = document.getElementById("bookmarklet-link");
    if (!link) return;
    link.href = buildBookmarkletCode();
    link.addEventListener("click", (e) => {
      e.preventDefault();
      showToast(t("Ziehe diesen Button in deine Browser-Lesezeichenleiste oder nutze „Code kopieren“."));
    });
  }

  async function onCopyBookmarklet() {
    const code = buildBookmarkletCode();
    try {
      await navigator.clipboard.writeText(code);
      showToast(t("Bookmarklet-Code in Zwischenablage kopiert"));
    } catch {
      prompt(t("Bookmarklet-Code kopieren:"), code);
    }
  }

  async function handleQuickAddFromQuery() {
    const params = new URLSearchParams(window.location.search);

    // Direkt-Sprung aus dem Dashboard (Kontextmenü / Bearbeitungsmodus): ?edit_link=ID
    const editId = Number(params.get("edit_link"));
    if (editId) {
      history.replaceState({}, "", window.location.pathname);
      const link = state.links.find((l) => l.id === editId);
      if (!link) {
        showToast(t("Link nicht gefunden"), "error");
        return;
      }
      const cat = state.categories.find((c) => c.id === link.category_id);
      if (cat && cat.workspace_id && cat.workspace_id !== state.activeWorkspaceId) {
        state.activeWorkspaceId = cat.workspace_id;
        renderWorkspacesBar();
        renderCategoriesManager();
      }
      openLinkModal(link, link.category_id);
      return;
    }

    if (!params.get("quick_add")) return;

    const url = (params.get("url") || "").trim();
    const title = (params.get("title") || "").trim();
    history.replaceState({}, "", window.location.pathname);

    if (state.categories.length === 0) {
      try {
        await API.createCategory({ name: t("Lesezeichen"), icon: "🔖" });
        await reloadDashboard();
      } catch (err) {
        showToast(err.message, "error");
        return;
      }
    }

    openLinkModal(null, state.categories[0].id, {
      title: title || ThemeHelper.extractHost(url),
      url,
    });
  }

  // ==================== BROWSER BOOKMARKS HTML IMPORTER ====================

  function parseNetscapeBookmarksHtml(htmlText) {
    const doc = new DOMParser().parseFromString(htmlText, "text/html");
    const foldersMap = new Map();

    function ensureFolder(name) {
      const clean = (name || t("Importiert")).trim() || t("Importiert");
      if (!foldersMap.has(clean)) {
        foldersMap.set(clean, []);
      }
      return foldersMap.get(clean);
    }

    function walkDl(dl, currentFolder) {
      if (!dl) return;
      const children = Array.from(dl.children);
      for (let i = 0; i < children.length; i++) {
        const el = children[i];
        const tag = el.tagName;
        if (tag === "DT") {
          const h3 = el.querySelector(":scope > h3, :scope > H3");
          const a = el.querySelector(":scope > a, :scope > A");
          const nestedDl = el.querySelector(":scope > dl, :scope > DL");

          if (h3) {
            const folderName = h3.textContent.trim() || currentFolder;
            if (nestedDl) {
              walkDl(nestedDl, folderName);
            } else if (children[i + 1] && children[i + 1].tagName === "DL") {
              walkDl(children[i + 1], folderName);
              i++;
            }
          } else if (a) {
            const href = (a.getAttribute("href") || "").trim();
            if (/^https?:\/\//i.test(href)) {
              const title = a.textContent.trim() || ThemeHelper.extractHost(href);
              ensureFolder(currentFolder).push({
                title: title.slice(0, 80),
                url: href,
                selected: true,
              });
            }
          }
        } else if (tag === "DL") {
          walkDl(el, currentFolder);
        } else if (tag === "P") {
          const innerDl = el.querySelector(":scope > dl, :scope > DL");
          if (innerDl) walkDl(innerDl, currentFolder);
        }
      }
    }

    const rootDl = doc.querySelector("dl");
    if (rootDl) {
      walkDl(rootDl, t("Lesezeichen"));
    } else {
      // Fallback: alle http(s)-Links einsammeln
      doc.querySelectorAll("a[href]").forEach((a) => {
        const href = (a.getAttribute("href") || "").trim();
        if (/^https?:\/\//i.test(href)) {
          ensureFolder(t("Lesezeichen")).push({
            title: (a.textContent.trim() || ThemeHelper.extractHost(href)).slice(0, 80),
            url: href,
            selected: true,
          });
        }
      });
    }

    const result = [];
    for (const [name, links] of foldersMap.entries()) {
      if (links.length > 0) {
        result.push({ name, links });
      }
    }
    return result;
  }

  async function onSelectBookmarksFile(file) {
    try {
      const text = await file.text();
      const parsed = parseNetscapeBookmarksHtml(text);
      if (parsed.length === 0) {
        showToast(t("Keine gültigen http(s)-Lesezeichen in dieser Datei gefunden"), "error");
        return;
      }
      state.parsedBookmarks = parsed;
      renderBookmarksImportTree();
      openModal("bookmarks-modal");
    } catch (err) {
      showToast(t("Datei konnte nicht gelesen werden: {msg}", { msg: err.message }), "error");
    }
  }

  function updateBookmarkSelectionSummary() {
    let count = 0;
    let folders = 0;
    for (const f of state.parsedBookmarks) {
      const sel = f.links.filter((l) => l.selected).length;
      if (sel > 0) folders++;
      count += sel;
    }
    document.getElementById("bm-selection-summary").textContent =
      tn(count, "{n} Link", "{n} Links") + " " + tn(folders, "aus {n} Ordner ausgewählt", "aus {n} Ordnern ausgewählt");
    document.getElementById("bm-confirm-import").disabled = count === 0;
  }

  function setAllBookmarksChecked(checked) {
    for (const f of state.parsedBookmarks) {
      for (const l of f.links) l.selected = checked;
    }
    renderBookmarksImportTree();
  }

  function renderBookmarksImportTree() {
    const container = document.getElementById("bm-import-tree");
    container.innerHTML = "";

    state.parsedBookmarks.forEach((folder, fIdx) => {
      const box = document.createElement("div");
      box.className = "bm-folder";

      const allSelected = folder.links.every((l) => l.selected);
      const someSelected = folder.links.some((l) => l.selected);

      const head = document.createElement("div");
      head.className = "bm-folder-head";
      const headLabel = document.createElement("label");
      const folderCb = document.createElement("input");
      folderCb.type = "checkbox";
      folderCb.checked = allSelected;
      folderCb.indeterminate = !allSelected && someSelected;
      folderCb.addEventListener("change", () => {
        for (const l of folder.links) l.selected = folderCb.checked;
        renderBookmarksImportTree();
      });
      headLabel.appendChild(folderCb);
      const nameSpan = document.createElement("span");
      nameSpan.textContent = `📁 ${folder.name}`;
      headLabel.appendChild(nameSpan);
      head.appendChild(headLabel);

      const countSpan = document.createElement("span");
      countSpan.className = "muted small";
      countSpan.textContent = `${folder.links.filter((l) => l.selected).length}/${folder.links.length}`;
      head.appendChild(countSpan);
      box.appendChild(head);

      const itemsWrap = document.createElement("div");
      itemsWrap.className = "bm-folder-items";

      folder.links.forEach((link, lIdx) => {
        const row = document.createElement("label");
        row.className = "bm-item-row";

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = link.selected;
        cb.addEventListener("change", () => {
          state.parsedBookmarks[fIdx].links[lIdx].selected = cb.checked;
          const allNow = folder.links.every((x) => x.selected);
          const someNow = folder.links.some((x) => x.selected);
          folderCb.checked = allNow;
          folderCb.indeterminate = !allNow && someNow;
          countSpan.textContent = `${folder.links.filter((x) => x.selected).length}/${folder.links.length}`;
          updateBookmarkSelectionSummary();
        });
        row.appendChild(cb);

        const titleSpan = document.createElement("span");
        titleSpan.className = "bm-item-title";
        titleSpan.textContent = link.title;
        row.appendChild(titleSpan);

        const urlSpan = document.createElement("span");
        urlSpan.className = "bm-item-url";
        urlSpan.textContent = link.url;
        row.appendChild(urlSpan);

        itemsWrap.appendChild(row);
      });

      box.appendChild(itemsWrap);
      container.appendChild(box);
    });

    updateBookmarkSelectionSummary();
  }

  async function onConfirmBookmarksImport() {
    const categories = state.parsedBookmarks
      .map((f) => ({
        name: f.name,
        icon: "🔖",
        links: f.links
          .filter((l) => l.selected)
          .map((l) => ({ title: l.title, url: l.url, description: "" })),
      }))
      .filter((c) => c.links.length > 0);

    if (categories.length === 0) return;

    const btn = document.getElementById("bm-confirm-import");
    btn.disabled = true;
    btn.textContent = t("Importiere…");
    try {
      const res = await API.importBookmarks({
        workspace_id: state.activeWorkspaceId || undefined,
        categories,
      });
      closeModal("bookmarks-modal");
      await reloadDashboard();
      showToast(
        t("{n} Lesezeichen importiert ({c} neue Kategorien)", { n: res.imported_links, c: res.imported_categories })
      );
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = t("Ausgewählte importieren");
    }
  }

  // ==================== SECURITY & BACKUP ====================

  function updateSecurityUI() {
    const statusText = document.getElementById("auth-status-text");
    const currentWrap = document.getElementById("current-pw-wrap");
    const saveBtn = document.getElementById("pw-save-btn");
    const disableBtn = document.getElementById("pw-disable-btn");
    const logoutBtn = document.getElementById("logout-btn");

    if (state.authEnabled) {
      statusText.textContent = t("Passwortschutz ist aktiv. Die Einstellungsseite ist geschützt.");
      currentWrap.classList.remove("hidden");
      saveBtn.textContent = t("Passwort ändern");
      disableBtn.classList.remove("hidden");
      logoutBtn.classList.remove("hidden");
    } else {
      statusText.textContent = t(
        "Passwortschutz ist derzeit deaktiviert. Jeder im Netzwerk kann Einstellungen ändern."
      );
      currentWrap.classList.add("hidden");
      saveBtn.textContent = t("Passwortschutz aktivieren");
      disableBtn.classList.add("hidden");
      logoutBtn.classList.add("hidden");
    }
  }

  async function onSavePassword(e) {
    e.preventDefault();
    const current = document.getElementById("pw-current").value;
    const next = document.getElementById("pw-new").value;
    const confirmPw = document.getElementById("pw-confirm").value;

    if (next.length < 4) {
      showToast(t("Passwort muss mindestens 4 Zeichen lang sein"), "error");
      return;
    }
    if (next !== confirmPw) {
      showToast(t("Passwörter stimmen nicht überein"), "error");
      return;
    }

    try {
      await API.updatePassword({
        enabled: true,
        current_password: state.authEnabled ? current : null,
        new_password: next,
      });
      state.authEnabled = true;
      state.authenticated = true;
      document.getElementById("password-form").reset();
      updateSecurityUI();
      showToast(t("Passwort gespeichert"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function onDisablePassword() {
    const current = document.getElementById("pw-current").value;
    if (!current) {
      showToast(t("Bitte zuerst das aktuelle Passwort eingeben"), "error");
      document.getElementById("pw-current").focus();
      return;
    }
    if (!confirm(t("Passwortschutz für die Einstellungsseite wirklich deaktivieren?"))) return;
    try {
      await API.updatePassword({ enabled: false, current_password: current });
      state.authEnabled = false;
      document.getElementById("password-form").reset();
      updateSecurityUI();
      showToast(t("Passwortschutz deaktiviert"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function onExportBackup() {
    try {
      const data = await API.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const date = new Date().toISOString().slice(0, 10);
      a.download = `kubstart-backup-${date}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(t("Backup heruntergeladen"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function onExportBookmarks() {
    try {
      const res = await fetch(API.bookmarksExportUrl(), { credentials: "same-origin" });
      if (!res.ok) {
        let msg = t("HTTP-Fehler {status}", { status: res.status });
        try {
          const data = await res.json();
          if (data?.error) msg = I18N.tServer(data.error);
        } catch {
          // keine JSON-Fehlermeldung
        }
        throw new Error(msg);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `kubstart-bookmarks-${new Date().toISOString().slice(0, 10)}.html`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(t("Lesezeichen-Datei heruntergeladen"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function onImportBackup(file) {
    if (!confirm(t("Alle aktuellen Kategorien und Links werden durch das Backup ersetzt. Fortfahren?"))) {
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await API.importData(parsed);
      await reloadDashboard();
      if (I18N.syncSetting(state.settings.language)) return;
      populateDesignForm();
      populateSearchForm();
      showToast(t("Backup erfolgreich importiert"));
    } catch (err) {
      showToast(t("Import fehlgeschlagen: {msg}", { msg: err.message }), "error");
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  init();
})();
