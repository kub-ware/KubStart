(() => {
  const state = {
    settings: null,
    categories: [],
    links: [],
    icons: [],
    authEnabled: false,
    authenticated: false,
    // Link modal working icon state
    modalIconMode: "selfhst", // selfhst | upload | gallery | url | initials
    modalIconType: "initials", // upload | url | initials
    modalIconValue: "",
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
      state.categories = dashboard.categories;
      state.links = dashboard.links;
      state.authEnabled = auth.auth_enabled;
      state.authenticated = auth.authenticated;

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

  async function enterSettings() {
    document.getElementById("login-screen").classList.add("hidden");
    document.getElementById("settings-shell").classList.remove("hidden");
    document.getElementById("logout-btn").classList.toggle("hidden", !state.authEnabled);
    populateDesignForm();
    populateSearchForm();
    updateSecurityUI();
    renderCategoriesManager();
    await refreshIconsGallery();
  }

  async function reloadDashboard() {
    const data = await API.getDashboard();
    state.settings = data.settings;
    state.categories = data.categories;
    state.links = data.links;
    ThemeHelper.applySettings(state.settings);
    renderCategoriesManager();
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
    document.getElementById(id).classList.add("hidden");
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
      showToast("Abgemeldet");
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
        if (e.target === backdrop) backdrop.classList.add("hidden");
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop").forEach((m) => m.classList.add("hidden"));
      }
    });

    // Category buttons & form
    document.getElementById("add-category-btn").addEventListener("click", () => openCategoryModal(null));
    document.getElementById("category-form").addEventListener("submit", onSaveCategory);

    // Link buttons & form
    document.getElementById("add-link-btn").addEventListener("click", () => {
      if (state.categories.length === 0) {
        showToast("Bitte lege zuerst eine Kategorie an", "error");
        openCategoryModal(null);
        return;
      }
      openLinkModal(null, state.categories[0].id);
    });
    document.getElementById("link-form").addEventListener("submit", onSaveLink);

    // Live preview updates inside link modal
    ["link-title", "link-description", "link-url"].forEach((id) => {
      document.getElementById(id).addEventListener("input", updateLinkPreview);
    });
    document.getElementById("link-icon-url").addEventListener("input", (e) => {
      state.modalIconType = "url";
      state.modalIconValue = e.target.value.trim();
      updateLinkPreview();
    });
    document.getElementById("link-icon-initials").addEventListener("input", (e) => {
      state.modalIconType = "initials";
      state.modalIconValue = e.target.value.trim();
      updateLinkPreview();
    });

    // Icon mode switcher
    document.querySelectorAll("#icon-type-segmented button").forEach((btn) => {
      btn.addEventListener("click", () => setIconMode(btn.dataset.iconOpt));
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

    // Search form
    document.getElementById("set-search-engine").addEventListener("change", (e) => {
      document
        .getElementById("custom-search-url-wrap")
        .classList.toggle("hidden", e.target.value !== "custom");
    });
    document.getElementById("search-settings-form").addEventListener("submit", onSaveSearchSettings);

    // Security & Backup
    document.getElementById("password-form").addEventListener("submit", onSavePassword);
    document.getElementById("pw-disable-btn").addEventListener("click", onDisablePassword);
    document.getElementById("export-btn").addEventListener("click", onExportBackup);
    const importInput = document.getElementById("import-input");
    document.getElementById("import-btn").addEventListener("click", () => importInput.click());
    importInput.addEventListener("change", () => {
      if (importInput.files[0]) onImportBackup(importInput.files[0]);
      importInput.value = "";
    });
  }

  // ==================== CATEGORIES & LINKS MANAGER ====================

  function renderCategoriesManager() {
    const container = document.getElementById("categories-manager");
    container.innerHTML = "";

    if (state.categories.length === 0) {
      container.innerHTML = `<div class="empty-state">Noch keine Kategorien vorhanden. Klicke oben auf „+ Kategorie“.</div>`;
      return;
    }

    for (const cat of state.categories) {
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
          <span class="drag-handle" title="Kategorie verschieben">⠿</span>
          <span>${cat.icon ? escapeHtml(cat.icon) + " " : ""}${escapeHtml(cat.name)}</span>
          <span class="category-count">${catLinks.length}</span>
        </div>
        <div class="cat-block-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-act="add-link">+ Link</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="edit-cat">Bearbeiten</button>
          <button type="button" class="btn btn-danger btn-sm" data-act="del-cat">Löschen</button>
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
        list.innerHTML = `<div class="empty-cat-hint">Keine Links in dieser Kategorie – ziehe einen Link hierher oder klicke auf „+ Link“.</div>`;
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
    handle.title = "Link verschieben";
    handle.textContent = "⠿";
    row.appendChild(handle);

    row.appendChild(ThemeHelper.createIconElement(link));

    const info = document.createElement("div");
    info.className = "link-row-info";
    info.innerHTML = `
      <div class="link-row-title">${escapeHtml(link.title)}</div>
      <div class="link-row-url">${escapeHtml(link.url)}${link.description ? " · " + escapeHtml(link.description) : ""}</div>
    `;
    row.appendChild(info);

    const actions = document.createElement("div");
    actions.className = "link-row-actions";
    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn btn-ghost btn-sm";
    editBtn.textContent = "Bearbeiten";
    editBtn.addEventListener("click", () => openLinkModal(link, catId));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-danger btn-sm";
    delBtn.textContent = "Löschen";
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
      showToast("Kategorienreihenfolge gespeichert");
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
      showToast("Reihenfolge gespeichert");
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // ==================== CATEGORY CRUD ====================

  function openCategoryModal(cat) {
    document.getElementById("cat-modal-title").textContent = cat
      ? "Kategorie bearbeiten"
      : "Neue Kategorie";
    document.getElementById("cat-id").value = cat ? cat.id : "";
    document.getElementById("cat-name").value = cat ? cat.name : "";
    document.getElementById("cat-icon").value = cat ? cat.icon : "";
    openModal("category-modal");
    document.getElementById("cat-name").focus();
  }

  async function onSaveCategory(e) {
    e.preventDefault();
    const id = document.getElementById("cat-id").value;
    const payload = {
      name: document.getElementById("cat-name").value.trim(),
      icon: document.getElementById("cat-icon").value.trim(),
    };
    try {
      if (id) {
        await API.updateCategory(id, payload);
        showToast("Kategorie aktualisiert");
      } else {
        await API.createCategory(payload);
        showToast("Kategorie erstellt");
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
        ? `Kategorie „${cat.name}“ und alle ${count} enthaltenen Links wirklich löschen?`
        : `Kategorie „${cat.name}“ wirklich löschen?`;
    if (!confirm(msg)) return;
    try {
      await API.deleteCategory(cat.id);
      await reloadDashboard();
      showToast("Kategorie gelöscht");
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // ==================== LINK CRUD & ICON PICKER ====================

  function openLinkModal(link, defaultCatId) {
    document.getElementById("link-modal-title").textContent = link
      ? "Link bearbeiten"
      : "Neuer Link";
    document.getElementById("link-id").value = link ? link.id : "";
    document.getElementById("link-title").value = link ? link.title : "";
    document.getElementById("link-url").value = link ? link.url : "";
    document.getElementById("link-description").value = link ? link.description : "";

    const select = document.getElementById("link-category");
    select.innerHTML = "";
    for (const cat of state.categories) {
      const opt = document.createElement("option");
      opt.value = cat.id;
      opt.textContent = `${cat.icon ? cat.icon + " " : ""}${cat.name}`;
      select.appendChild(opt);
    }
    select.value = link ? link.category_id : defaultCatId;

    const newTabSelect = document.getElementById("link-new-tab");
    if (!link || link.open_in_new_tab === null || link.open_in_new_tab === undefined) {
      newTabSelect.value = "inherit";
    } else {
      newTabSelect.value = link.open_in_new_tab ? "true" : "false";
    }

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

  function setIconMode(mode) {
    state.modalIconMode = mode;
    document.querySelectorAll("#icon-type-segmented button").forEach((b) => {
      b.classList.toggle("active", b.dataset.iconOpt === mode);
    });
    ["selfhst", "upload", "gallery", "url", "initials"].forEach((p) => {
      document.getElementById(`icon-panel-${p}`).classList.toggle("hidden", p !== mode);
    });

    if (mode === "initials") {
      state.modalIconType = "initials";
      state.modalIconValue = document.getElementById("link-icon-initials").value.trim();
    } else if (mode === "url") {
      state.modalIconType = "url";
      state.modalIconValue = document.getElementById("link-icon-url").value.trim();
    } else if (mode === "selfhst") {
      onEnterSelfhstTab();
    }
    updateLinkPreview();
  }

  function updateLinkPreview() {
    const preview = document.getElementById("link-live-preview");
    preview.innerHTML = "";
    const draft = {
      title: document.getElementById("link-title").value.trim() || "Beispiel-App",
      description: document.getElementById("link-description").value.trim() || "Beschreibung",
      icon_type: state.modalIconType,
      icon_value: state.modalIconValue,
    };
    preview.appendChild(ThemeHelper.createIconElement(draft));
    const meta = document.createElement("div");
    meta.className = "link-meta";
    meta.innerHTML = `
      <div class="link-title">${escapeHtml(draft.title)}</div>
      <div class="link-desc">${escapeHtml(draft.description)}</div>
    `;
    preview.appendChild(meta);
  }

  async function handleIconUpload(file) {
    try {
      const res = await API.uploadIcon(file);
      state.modalIconType = "upload";
      state.modalIconValue = res.filename;
      updateLinkPreview();
      await refreshIconsGallery();
      showToast("Icon hochgeladen");
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function handleFetchFavicon() {
    const url = document.getElementById("link-url").value.trim();
    if (!url) {
      showToast("Bitte zuerst eine URL eingeben", "error");
      return;
    }
    const btn = document.getElementById("fetch-favicon-btn");
    const oldText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Lädt…";
    try {
      const res = await API.fetchFavicon(url);
      state.modalIconType = "upload";
      state.modalIconValue = res.filename;
      setIconMode("upload");
      updateLinkPreview();
      await refreshIconsGallery();
      showToast("Favicon erfolgreich abgerufen");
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
      grid.innerHTML = `<div class="muted small">Noch keine Icons hochgeladen.</div>`;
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
      delBtn.title = "Icon löschen";
      delBtn.textContent = "×";
      delBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (!confirm("Dieses hochgeladene Icon dauerhaft löschen?")) return;
        try {
          await API.deleteIcon(icon.filename);
          if (state.modalIconType === "upload" && state.modalIconValue === icon.filename) {
            state.modalIconType = "initials";
            state.modalIconValue = "";
            updateLinkPreview();
          }
          await refreshIconsGallery();
          showToast("Icon entfernt");
        } catch (err) {
          showToast(err.message, "error");
        }
      });
      item.appendChild(delBtn);

      item.addEventListener("click", () => {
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
      loadMoreBtn.textContent = "Lädt…";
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
      s.error = err.message || "Fehler beim Laden des selfh.st/icons-Katalogs";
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
      select.innerHTML = `<option value="">Alle Kategorien</option>`;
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
      statusEl.textContent = "Lade Katalog von selfh.st/icons…";
      return;
    }
    if (s.error) {
      statusEl.textContent = "Katalog nicht erreichbar";
      return;
    }
    if (s.query || s.category) {
      statusEl.textContent = `${s.total.toLocaleString("de-DE")} Treffer (von ${s.catalogTotal.toLocaleString("de-DE")} Icons)`;
    } else {
      statusEl.textContent = `${s.catalogTotal.toLocaleString("de-DE")} Icons verfügbar`;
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
      grid.innerHTML = `<div class="selfhst-state">Lade Icons von selfh.st/icons…</div>`;
      return;
    }

    if (s.error) {
      const box = document.createElement("div");
      box.className = "selfhst-state";
      box.innerHTML = `<span>${escapeHtml(s.error)}</span>`;
      const retryBtn = document.createElement("button");
      retryBtn.type = "button";
      retryBtn.className = "btn btn-ghost btn-sm";
      retryBtn.textContent = "Erneut versuchen";
      retryBtn.addEventListener("click", () => loadSelfhstIcons({ reset: true, refresh: true }));
      box.appendChild(retryBtn);
      grid.appendChild(box);
      return;
    }

    if (s.items.length === 0) {
      grid.innerHTML = `<div class="selfhst-state">Keine passenden Icons für „${escapeHtml(s.query || s.category)}“ gefunden.</div>`;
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

      const variantsList = ["Standard"];
      if (icon.light) variantsList.push("Hell");
      if (icon.dark) variantsList.push("Dunkel");
      const metaParts = [icon.name, `Ref: ${icon.reference}`, `Varianten: ${variantsList.join(", ")}`];
      if (icon.category) metaParts.push(`Kategorie: ${icon.category}`);
      if (icon.tags && icon.tags.length > 0) metaParts.push(`Tags: ${icon.tags.join(", ")}`);
      btn.title = metaParts.join("\n");

      if (icon.light || icon.dark) {
        const dots = document.createElement("span");
        dots.className = "selfhst-variant-dots";
        if (icon.light) {
          const d = document.createElement("span");
          d.className = "selfhst-dot selfhst-dot-light";
          d.title = "Helle Variante verfügbar";
          dots.appendChild(d);
        }
        if (icon.dark) {
          const d = document.createElement("span");
          d.className = "selfhst-dot selfhst-dot-dark";
          d.title = "Dunkle Variante verfügbar";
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
      label.textContent = s.importingSlug === resolved.slug ? "Lädt…" : icon.name;
      btn.appendChild(label);

      btn.addEventListener("click", () => handleSelectSelfhstIcon(icon, resolved));
      grid.appendChild(btn);
    }

    const remaining = s.total - s.items.length;
    if (remaining > 0) {
      moreWrap.classList.remove("hidden");
      loadMoreBtn.disabled = false;
      loadMoreBtn.textContent = `Mehr laden (${remaining.toLocaleString("de-DE")} weitere)`;
    }
  }

  async function handleSelectSelfhstIcon(icon, resolved) {
    const saveLocal = document.getElementById("selfhst-save-local").checked;

    if (!saveLocal) {
      state.modalIconType = "url";
      state.modalIconValue = resolved.url;
      state.selfhst.selectedSlug = resolved.slug;
      document.getElementById("link-icon-url").value = resolved.url;
      updateLinkPreview();
      renderSelfhstGrid();
      showToast(`Icon „${icon.name}“ ausgewählt`);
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
      state.modalIconType = "upload";
      state.modalIconValue = res.filename;
      state.selfhst.selectedSlug = resolved.slug;
      updateLinkPreview();
      await refreshIconsGallery();
      showToast(`Icon „${icon.name}“ lokal gespeichert`);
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

    const payload = {
      category_id: Number(document.getElementById("link-category").value),
      title: document.getElementById("link-title").value.trim(),
      url: document.getElementById("link-url").value.trim(),
      description: document.getElementById("link-description").value.trim(),
      icon_type: state.modalIconType,
      icon_value: state.modalIconValue,
      open_in_new_tab: openInNewTab,
    };

    try {
      if (id) {
        await API.updateLink(id, payload);
        showToast("Link aktualisiert");
      } else {
        await API.createLink(payload);
        showToast("Link erstellt");
      }
      closeModal("link-modal");
      await reloadDashboard();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function deleteLink(link) {
    if (!confirm(`Link „${link.title}“ wirklich löschen?`)) return;
    try {
      await API.deleteLink(link.id);
      await reloadDashboard();
      showToast("Link gelöscht");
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
    document.getElementById("set-bg-blur").value = s.background_blur ?? 0;
    document.getElementById("bg-blur-val").textContent = s.background_blur ?? 0;
    const opPct = Math.round((s.background_opacity ?? 0.45) * 100);
    document.getElementById("set-bg-opacity").value = opPct;
    document.getElementById("bg-opacity-val").textContent = opPct;

    syncDesignControlsUI();
  }

  function syncDesignControlsUI() {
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
        ? "Bild aktiv"
        : "Kein Bild ausgewählt";

    ThemeHelper.applySettings(designDraft);
  }

  function bindDesignControls() {
    document.querySelectorAll("#theme-segmented button").forEach((b) => {
      b.addEventListener("click", () => {
        designDraft.theme = b.dataset.themeOpt;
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
        showToast("Hintergrundbild hochgeladen – bitte noch speichern");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        bgInput.value = "";
      }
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
        theme: designDraft.theme,
        accent_color: designDraft.accent_color,
        tile_size: designDraft.tile_size,
        columns: document.getElementById("set-columns").value,
        background_type: designDraft.background_type,
        background_value: designDraft.background_value,
        background_blur: Number(document.getElementById("set-bg-blur").value),
        background_opacity: Number(document.getElementById("set-bg-opacity").value) / 100,
      };
      try {
        state.settings = await API.updateSettings(payload);
        ThemeHelper.applySettings(state.settings);
        showToast("Design-Einstellungen gespeichert");
      } catch (err) {
        showToast(err.message, "error");
      }
    });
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
      showToast("Sucheinstellungen gespeichert");
    } catch (err) {
      showToast(err.message, "error");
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
      statusText.textContent = "Passwortschutz ist aktiv. Die Einstellungsseite ist geschützt.";
      currentWrap.classList.remove("hidden");
      saveBtn.textContent = "Passwort ändern";
      disableBtn.classList.remove("hidden");
      logoutBtn.classList.remove("hidden");
    } else {
      statusText.textContent =
        "Passwortschutz ist derzeit deaktiviert. Jeder im Netzwerk kann Einstellungen ändern.";
      currentWrap.classList.add("hidden");
      saveBtn.textContent = "Passwortschutz aktivieren";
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
      showToast("Passwort muss mindestens 4 Zeichen lang sein", "error");
      return;
    }
    if (next !== confirmPw) {
      showToast("Passwörter stimmen nicht überein", "error");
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
      showToast("Passwort gespeichert");
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function onDisablePassword() {
    const current = document.getElementById("pw-current").value;
    if (!current) {
      showToast("Bitte zuerst das aktuelle Passwort eingeben", "error");
      document.getElementById("pw-current").focus();
      return;
    }
    if (!confirm("Passwortschutz für die Einstellungsseite wirklich deaktivieren?")) return;
    try {
      await API.updatePassword({ enabled: false, current_password: current });
      state.authEnabled = false;
      document.getElementById("password-form").reset();
      updateSecurityUI();
      showToast("Passwortschutz deaktiviert");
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
      showToast("Backup heruntergeladen");
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function onImportBackup(file) {
    if (!confirm("Alle aktuellen Kategorien und Links werden durch das Backup ersetzt. Fortfahren?")) {
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await API.importData(parsed);
      await reloadDashboard();
      populateDesignForm();
      populateSearchForm();
      showToast("Backup erfolgreich importiert");
    } catch (err) {
      showToast(`Import fehlgeschlagen: ${err.message}`, "error");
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
