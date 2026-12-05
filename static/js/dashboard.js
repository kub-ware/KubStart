(() => {
  const SEARCH_ENGINES = {
    duckduckgo: { name: "DuckDuckGo", url: "https://duckduckgo.com/?q={query}", kind: "web", color: "#de5833" },
    google: { name: "Google", url: "https://www.google.com/search?q={query}", kind: "web", color: "#4285f4" },
    startpage: { name: "Startpage", url: "https://www.startpage.com/do/search?q={query}", kind: "web", color: "#6573ff" },
    brave: { name: "Brave Search", url: "https://search.brave.com/search?q={query}", kind: "web", color: "#fb542b" },
    kagi: { name: "Kagi", url: "https://kagi.com/search?q={query}", kind: "web", color: "#ffb319" },
    chatgpt: {
      name: "ChatGPT",
      url: "https://chatgpt.com/?q={query}",
      homeUrl: "https://chatgpt.com/",
      kind: "ai",
      color: "#10a37f",
      shortcut: "!gpt",
    },
    claude: {
      name: "Claude",
      url: "https://claude.ai/new?q={query}",
      homeUrl: "https://claude.ai/new",
      kind: "ai",
      color: "#d97757",
      shortcut: "!claude",
    },
    gemini: {
      name: "Gemini",
      url: "https://gemini.google.com/app?q={query}",
      homeUrl: "https://gemini.google.com/app",
      kind: "ai",
      color: "#4e8df5",
      shortcut: "!gemini",
      copyToClipboard: true,
    },
    antigravity: {
      name: "Antigravity",
      url: "https://antigravity.google.com/?q={query}",
      homeUrl: "https://antigravity.google.com/",
      kind: "ai",
      color: "#6366f1",
      shortcut: "!agy",
      copyToClipboard: true,
    },
  };

  const AI_ENGINE_IDS = ["chatgpt", "claude", "gemini", "antigravity"];

  const BANG_COMMANDS = [
    // KI-Assistenten
    {
      cmd: "!gpt",
      aliases: ["!chatgpt", "@gpt", "@chatgpt"],
      label: t("ChatGPT"),
      desc: t("Prompt direkt an ChatGPT senden"),
      category: t("KI"),
      color: "#10a37f",
      engine: "chatgpt",
    },
    {
      cmd: "!claude",
      aliases: ["!c", "@claude"],
      label: t("Claude"),
      desc: t("Prompt direkt an Claude senden"),
      category: t("KI"),
      color: "#d97757",
      engine: "claude",
    },
    {
      cmd: "!gemini",
      aliases: ["!g", "@gemini"],
      label: t("Gemini"),
      desc: t("Prompt an Gemini senden (+ Zwischenablage)"),
      category: t("KI"),
      color: "#4e8df5",
      engine: "gemini",
    },
    {
      cmd: "!agy",
      aliases: ["!ag", "!antigravity", "@agy", "@antigravity"],
      label: t("Antigravity"),
      desc: t("Antigravity Web-App öffnen (+ Zwischenablage)"),
      category: t("KI"),
      color: "#6366f1",
      engine: "antigravity",
    },
    // Websuche
    {
      cmd: "!w",
      aliases: ["!web"],
      label: t("Websuche"),
      desc: t("Mit deiner Standard-Suchmaschine suchen"),
      category: t("Suche"),
      color: "#3b82f6",
      engine: "default_web",
    },
    {
      cmd: "!ddg",
      aliases: ["!duckduckgo"],
      label: t("DuckDuckGo"),
      desc: t("Mit DuckDuckGo suchen"),
      category: t("Suche"),
      color: "#de5833",
      engine: "duckduckgo",
    },
    {
      cmd: "!google",
      aliases: ["!gg"],
      label: t("Google"),
      desc: t("Mit Google suchen"),
      category: t("Suche"),
      color: "#4285f4",
      engine: "google",
    },
    {
      cmd: "!sp",
      aliases: ["!startpage"],
      label: t("Startpage"),
      desc: t("Mit Startpage suchen"),
      category: t("Suche"),
      color: "#6573ff",
      engine: "startpage",
    },
    {
      cmd: "!brave",
      aliases: [],
      label: t("Brave Search"),
      desc: t("Mit Brave Search suchen"),
      category: t("Suche"),
      color: "#fb542b",
      engine: "brave",
    },
    {
      cmd: "!kagi",
      aliases: [],
      label: t("Kagi"),
      desc: t("Mit Kagi suchen"),
      category: t("Suche"),
      color: "#ffb319",
      engine: "kagi",
    },
    // Dev, Wissen & Medien
    {
      cmd: "!gh",
      aliases: ["!github"],
      label: t("GitHub"),
      desc: t("Repositories & Code auf GitHub suchen"),
      category: t("Dev"),
      color: "#94a3b8",
      url: "https://github.com/search?q={query}",
      homeUrl: "https://github.com/",
    },
    {
      cmd: "!docker",
      aliases: ["!dh"],
      label: t("Docker Hub"),
      desc: t("Container-Images auf Docker Hub suchen"),
      category: t("Dev"),
      color: "#0db7ed",
      url: "https://hub.docker.com/search?q={query}",
      homeUrl: "https://hub.docker.com/",
    },
    {
      cmd: "!mdn",
      aliases: [],
      label: t("MDN Web Docs"),
      desc: t("Web-Dokumentation auf MDN suchen"),
      category: t("Dev"),
      color: "#83d0f2",
      url: "https://developer.mozilla.org/en-US/search?q={query}",
      homeUrl: "https://developer.mozilla.org/",
    },
    {
      cmd: "!yt",
      aliases: ["!youtube"],
      label: t("YouTube"),
      desc: t("Videos auf YouTube suchen"),
      category: t("Medien"),
      color: "#ff0000",
      url: "https://www.youtube.com/results?search_query={query}",
      homeUrl: "https://www.youtube.com/",
    },
    {
      cmd: "!wiki",
      aliases: ["!wde"],
      label: t("Wikipedia"),
      desc: t("Artikel in der deutschen Wikipedia suchen"),
      category: t("Wissen"),
      color: "#cbd5e1",
      url: "https://de.wikipedia.org/w/index.php?search={query}",
      homeUrl: "https://de.wikipedia.org/",
    },
    {
      cmd: "!reddit",
      aliases: ["!r"],
      label: t("Reddit"),
      desc: t("Beiträge auf Reddit durchsuchen"),
      category: t("Wissen"),
      color: "#ff4500",
      url: "https://www.reddit.com/search/?q={query}",
      homeUrl: "https://www.reddit.com/",
    },
    {
      cmd: "!maps",
      aliases: [],
      label: t("Google Maps"),
      desc: t("Orte & Routen auf Google Maps suchen"),
      category: t("Suche"),
      color: "#34a853",
      url: "https://www.google.com/maps/search/{query}",
      homeUrl: "https://www.google.com/maps",
    },
    {
      cmd: "!icons",
      aliases: ["!selfhst"],
      label: t("selfh.st Icons"),
      desc: t("selfh.st/icons Übersicht im Browser öffnen"),
      category: t("Homelab"),
      color: "#ec4899",
      url: "https://selfh.st/icons/",
      homeUrl: "https://selfh.st/icons/",
    },
    // Interne KubStart-Aktionen
    {
      cmd: "!settings",
      aliases: ["!config", "!einstellungen"],
      label: t("Einstellungen"),
      desc: t("KubStart-Einstellungen öffnen"),
      category: t("Aktion"),
      color: "#38bdf8",
      action: "settings",
    },
    {
      cmd: "!expand",
      aliases: ["!aufklappen"],
      label: t("Alle aufklappen"),
      desc: t("Alle Kategorien im Dashboard aufklappen"),
      category: t("Aktion"),
      color: "#10b981",
      action: "expand_all",
    },
    {
      cmd: "!collapse",
      aliases: ["!zuklappen"],
      label: t("Alle einklappen"),
      desc: t("Alle Kategorien im Dashboard einklappen"),
      category: t("Aktion"),
      color: "#f59e0b",
      action: "collapse_all",
    },
    {
      cmd: "!notes",
      aliases: ["!scratchpad", "!notizen"],
      label: t("TUI-Scratchpad"),
      desc: t("Schnelles Notiz-Overlay öffnen (Taste n)"),
      category: t("Aktion"),
      color: "#7cbaa4",
      action: "scratchpad",
    },
    {
      cmd: "!edit",
      aliases: ["!bearbeiten"],
      label: t("Bearbeitungsmodus"),
      desc: t("Kacheln direkt auf dem Dashboard verschieben, umbenennen & löschen (Taste e)"),
      category: t("Aktion"),
      color: "#c084fc",
      action: "edit_mode",
    },
  ];

  let state = {
    settings: null,
    workspaces: [],
    activeWorkspaceId: null,
    categories: [],
    links: [],
    customBangs: [],
    healthchecks: {},
    widgets: null,
    widgetsLoading: false,
    query: "",
    activeEngine: "duckduckgo",
    collapsedMap: {},
    autocomplete: {
      open: false,
      items: [],
      selectedIndex: 0,
      dismissedFor: null,
    },
    calc: {
      lastRaw: null,
      result: null,
    },
    scratchpad: {
      open: false,
      loaded: false,
      dirty: false,
      saving: false,
      timer: null,
    },
    auth: { auth_enabled: false, authenticated: false },
    editMode: false,
    drag: { type: null, id: null },
    ctxMenu: { linkId: null, openedAt: 0, anchor: null },
    loginResolver: null,
  };

  const dom = {
    title: document.getElementById("site-title"),
    subtitle: document.getElementById("site-subtitle"),
    hudEyebrowSub: document.getElementById("hud-eyebrow-sub"),
    hudActiveCount: document.getElementById("hud-active-count"),
    hudCommandLegend: document.getElementById("hud-command-legend"),
    hudStatusRight: document.getElementById("hud-status-right"),
    clockWidget: document.getElementById("clock-widget"),
    clockTime: document.getElementById("clock-time"),
    clockDate: document.getElementById("clock-date"),
    searchSection: document.getElementById("search-section"),
    searchForm: document.getElementById("search-form"),
    searchInput: document.getElementById("search-input"),
    hudCaretMirror: document.getElementById("hud-caret-mirror"),
    hudCaretBefore: document.getElementById("hud-caret-before"),
    hudCaretBlock: document.getElementById("hud-caret-block"),
    hudBootPlaceholder: document.getElementById("hud-boot-placeholder"),
    searchClear: document.getElementById("search-clear"),
    webSearchBtn: document.getElementById("web-search-btn"),
    searchAutocomplete: document.getElementById("search-autocomplete"),
    searchCalcPanel: document.getElementById("search-calc-panel"),
    searchProviders: document.getElementById("search-providers"),
    searchHint: document.getElementById("search-hint"),
    workspaceBar: document.getElementById("workspace-bar"),
    weatherTopSlot: document.getElementById("weather-top-slot"),
    widgetsGrid: document.getElementById("widgets-grid"),
    content: document.getElementById("dashboard-content"),
    hcPopover: document.getElementById("hc-popover"),
    scratchpadModal: document.getElementById("scratchpad-modal"),
    scratchpadTextarea: document.getElementById("scratchpad-textarea"),
    scratchpadStatus: document.getElementById("scratchpad-status"),
    editModeBtn: document.getElementById("edit-mode-btn"),
    editModeBar: document.getElementById("edit-mode-bar"),
    ctxMenu: document.getElementById("ctx-menu"),
  };

  function isAiEngine(engineId) {
    return SEARCH_ENGINES[engineId]?.kind === "ai";
  }

  function getConfiguredWebEngine() {
    const configured = state.settings?.search_engine || "duckduckgo";
    return isAiEngine(configured) ? "duckduckgo" : configured;
  }

  function isInstantCommand(cmdObj) {
    return Boolean(cmdObj.action || (cmdObj.url && !cmdObj.url.includes("{query}")));
  }

  function getAllBangCommands() {
    const customList = (state.customBangs || []).map((b) => {
      let homeUrl = b.url_template;
      try {
        const u = new URL(b.url_template.replace("{query}", "test"));
        homeUrl = u.origin;
      } catch {
        // fallback to template
      }
      return {
        cmd: b.trigger.toLowerCase(),
        aliases: [],
        label: b.label,
        desc: b.description || t("Eigener Befehl ({label})", { label: b.label }),
        category: "Custom",
        color: "var(--accent-2)",
        url: b.url_template,
        homeUrl,
        isCustom: true,
      };
    });
    const customCmds = new Set(customList.map((c) => c.cmd));
    const filteredBuiltins = BANG_COMMANDS.filter((c) => !customCmds.has(c.cmd));
    return [...customList, ...filteredBuiltins];
  }

  function resolveBangCommand(token) {
    const lower = token.toLowerCase();
    return (
      getAllBangCommands().find(
        (c) => c.cmd === lower || (c.aliases && c.aliases.includes(lower))
      ) || null
    );
  }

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

  function getActiveWorkspaceLinks() {
    const catIds = new Set(getActiveWorkspaceCategories().map((c) => c.id));
    return state.links.filter((l) => catIds.has(l.category_id));
  }

  function switchWorkspace(wsId, announce = false) {
    const target = state.workspaces.find((w) => w.id === wsId);
    if (!target) return;
    state.activeWorkspaceId = target.id;
    try {
      localStorage.setItem("kubstart_active_workspace", String(target.id));
    } catch {
      // ignore storage errors
    }
    hideHealthPopover();
    render();
    if (announce) {
      const idx = state.workspaces.findIndex((w) => w.id === target.id) + 1;
      showToast(t("Workspace [{idx}] {name}", { idx, name: target.name }));
    }
  }

  function renderWorkspaceBar() {
    const bar = dom.workspaceBar;
    if (!bar) return;
    if (!state.workspaces || state.workspaces.length <= 1) {
      bar.classList.add("hidden");
      bar.innerHTML = "";
      return;
    }

    bar.classList.remove("hidden");
    bar.innerHTML = "";
    const activeWs = getActiveWorkspace();

    state.workspaces.forEach((ws, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "workspace-tab";
      btn.setAttribute("role", "tab");
      const isActive = activeWs && activeWs.id === ws.id;
      btn.setAttribute("aria-selected", String(isActive));
      if (isActive) btn.classList.add("active");
      const shortcut = idx < 9 ? `Shift+${idx + 1}` : "";
      btn.title = shortcut ? `${ws.name} (${shortcut})` : ws.name;

      const wsCatIds = new Set(
        state.categories.filter((c) => (c.workspace_id || 1) === ws.id).map((c) => c.id)
      );
      const linkCount = state.links.filter((l) => wsCatIds.has(l.category_id)).length;

      btn.innerHTML = `
        <span class="workspace-tab-idx">[${idx + 1}]</span>
        ${ws.icon ? `<span class="workspace-tab-icon">${escapeHtml(ws.icon)}</span>` : ""}
        <span class="workspace-tab-name">${escapeHtml(ws.name)}</span>
        <span class="workspace-tab-count">${linkCount}</span>
      `;
      btn.addEventListener("click", () => switchWorkspace(ws.id, false));
      bar.appendChild(btn);
    });
  }

  function getOrderedLinks() {
    const ordered = [];
    for (const cat of getActiveWorkspaceCategories()) {
      for (const link of state.links) {
        if (link.category_id === cat.id) ordered.push(link);
      }
    }
    return ordered;
  }

  function parseIndexShortcut(raw) {
    const m = raw.trim().match(/^#(\d{1,2})$/);
    if (!m) return null;
    const index = parseInt(m[1], 10);
    if (index < 1) return null;
    const ordered = getOrderedLinks();
    return {
      index,
      link: ordered[index - 1] || null,
    };
  }

  function openLinkItem(link) {
    if (!link) return;
    const openNew =
      link.open_in_new_tab !== null && link.open_in_new_tab !== undefined
        ? link.open_in_new_tab
        : state.settings?.open_links_in_new_tab;
    if (openNew) {
      window.open(link.url, "_blank", "noopener,noreferrer");
    } else {
      window.location.href = link.url;
    }
  }

  function resolveCommandEngine(cmdObj) {
    if (!cmdObj || !cmdObj.engine) return null;
    return cmdObj.engine === "default_web" ? getConfiguredWebEngine() : cmdObj.engine;
  }

  function parseSearchInput(raw) {
    const trimmed = raw.trim();
    const match = trimmed.match(/^([!@][a-z0-9_-]+)(?:\s+([\s\S]*))?$/i);
    if (match) {
      const cmdObj = resolveBangCommand(match[1]);
      if (cmdObj) {
        return {
          engine: resolveCommandEngine(cmdObj) || state.activeEngine || "duckduckgo",
          command: cmdObj,
          query: (match[2] || "").trim(),
          viaBang: true,
        };
      }
    }
    return {
      engine: state.activeEngine || state.settings?.search_engine || "duckduckgo",
      command: null,
      query: trimmed,
      viaBang: false,
    };
  }

  function getEngineLabel(engineId) {
    const id = engineId || state.activeEngine || state.settings?.search_engine || "duckduckgo";
    if (id === "custom") return t("Websuche");
    return (SEARCH_ENGINES[id] || SEARCH_ENGINES.duckduckgo).name;
  }

  function getSearchUrl(engineId, query) {
    const id = engineId || state.activeEngine || state.settings?.search_engine || "duckduckgo";
    const meta = SEARCH_ENGINES[id];
    if (!query && meta?.homeUrl) {
      return meta.homeUrl;
    }
    const template =
      id === "custom"
        ? state.settings?.search_custom_url || "https://duckduckgo.com/?q={query}"
        : (meta || SEARCH_ENGINES.duckduckgo).url;
    const encoded = encodeURIComponent(query);
    return template.includes("{query}") ? template.replace("{query}", encoded) : `${template}${encoded}`;
  }

  function openSearchProvider(engineId, query) {
    const meta = SEARCH_ENGINES[engineId];
    if (meta?.copyToClipboard && query) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard.writeText(query).catch(() => {});
      }
      showToast(t("Prompt in Zwischenablage kopiert – in {name} ggf. mit Strg+V einfügen", { name: meta.name }));
    }
    window.open(getSearchUrl(engineId, query), "_blank", "noopener,noreferrer");
  }

  function executeInternalAction(action) {
    state.query = "";
    dom.searchInput.value = "";
    closeAutocomplete();

    if (action === "settings") {
      window.location.href = "/settings";
      return;
    }
    if (action === "expand_all") {
      for (const cat of state.categories) {
        state.collapsedMap[cat.id] = false;
      }
      saveLocalCollapsed();
      render();
      showToast(t("Alle Kategorien aufgeklappt"));
      return;
    }
    if (action === "collapse_all") {
      for (const cat of state.categories) {
        state.collapsedMap[cat.id] = true;
      }
      saveLocalCollapsed();
      render();
      showToast(t("Alle Kategorien eingeklappt"));
      return;
    }
    if (action === "scratchpad") {
      openScratchpad();
      return;
    }
    if (action === "edit_mode") {
      dom.searchInput.blur();
      toggleEditMode(true);
    }
  }

  function executeBangCommand(cmdObj, query) {
    if (!cmdObj) return;
    if (cmdObj.action) {
      executeInternalAction(cmdObj.action);
      return;
    }
    const engineId = resolveCommandEngine(cmdObj);
    if (engineId) {
      openSearchProvider(engineId, query);
      return;
    }
    if (cmdObj.url) {
      const targetUrl =
        !query && cmdObj.homeUrl
          ? cmdObj.homeUrl
          : cmdObj.url.includes("{query}")
          ? cmdObj.url.replace("{query}", encodeURIComponent(query))
          : cmdObj.url;
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    }
  }

  // ==================== BANG AUTOCOMPLETE ====================

  function filterBangCommands(rawToken) {
    const token = rawToken.toLowerCase();
    const bare = token.slice(1); // ohne führendes ! oder @
    const scored = [];

    for (const cmdObj of getAllBangCommands()) {
      const allTriggers = [cmdObj.cmd, ...(cmdObj.aliases || [])];
      if (!bare) {
        scored.push({ score: 0, item: cmdObj });
        continue;
      }

      const labelLower = cmdObj.label.toLowerCase();
      const descLower = cmdObj.desc.toLowerCase();
      const catLower = cmdObj.category.toLowerCase();

      if (allTriggers.includes(token)) {
        scored.push({ score: 0, item: cmdObj });
      } else if (cmdObj.cmd.startsWith(token)) {
        scored.push({ score: 1, item: cmdObj });
      } else if (allTriggers.some((t) => t.startsWith(token))) {
        scored.push({ score: 2, item: cmdObj });
      } else if (allTriggers.some((t) => t.slice(1).startsWith(bare)) || labelLower.startsWith(bare)) {
        scored.push({ score: 3, item: cmdObj });
      } else if (labelLower.includes(bare) || descLower.includes(bare) || catLower.includes(bare)) {
        scored.push({ score: 4, item: cmdObj });
      }
    }

    scored.sort((a, b) => a.score - b.score);
    return scored.map((entry) => entry.item);
  }

  function closeAutocomplete(dismissCurrent = false) {
    state.autocomplete.open = false;
    state.autocomplete.items = [];
    state.autocomplete.selectedIndex = 0;
    if (dismissCurrent) {
      state.autocomplete.dismissedFor = state.query;
    }
    if (dom.searchAutocomplete) {
      dom.searchAutocomplete.classList.add("hidden");
      dom.searchAutocomplete.innerHTML = "";
    }
    dom.searchInput.setAttribute("aria-expanded", "false");
  }

  function updateAutocomplete() {
    if (!dom.searchAutocomplete) return;
    const raw = state.query;

    // Nur öffnen, wenn die Eingabe mit ! oder @ beginnt und noch kein Leerzeichen enthält
    if (
      !raw ||
      !/^[!@][^\s]*$/.test(raw) ||
      raw === state.autocomplete.dismissedFor
    ) {
      closeAutocomplete(false);
      return;
    }

    const matches = filterBangCommands(raw);
    if (matches.length === 0) {
      closeAutocomplete(false);
      return;
    }

    const prevSelected = state.autocomplete.items[state.autocomplete.selectedIndex]?.cmd;
    const preservedIdx = prevSelected ? matches.findIndex((m) => m.cmd === prevSelected) : -1;

    state.autocomplete.open = true;
    state.autocomplete.items = matches;
    state.autocomplete.selectedIndex = preservedIdx >= 0 ? preservedIdx : 0;
    renderAutocomplete();
  }

  function renderAutocomplete() {
    const ac = state.autocomplete;
    if (!ac.open || ac.items.length === 0) {
      closeAutocomplete(false);
      return;
    }

    dom.searchAutocomplete.classList.remove("hidden");
    dom.searchInput.setAttribute("aria-expanded", "true");
    dom.searchAutocomplete.innerHTML = "";

    const list = document.createElement("div");
    list.className = "search-ac-list";

    ac.items.forEach((cmdObj, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "search-ac-item";
      btn.setAttribute("role", "option");
      const isSelected = idx === ac.selectedIndex;
      btn.setAttribute("aria-selected", String(isSelected));
      if (isSelected) btn.classList.add("active");
      if (cmdObj.color) {
        btn.style.setProperty("--ac-color", cmdObj.color);
      }

      const displayLabel =
        cmdObj.engine === "default_web" ? getEngineLabel(getConfiguredWebEngine()) : cmdObj.label;

      const dot = document.createElement("span");
      dot.className = "search-ac-dot";
      btn.appendChild(dot);

      const cmdEl = document.createElement("span");
      cmdEl.className = "search-ac-cmd";
      cmdEl.textContent = cmdObj.cmd;
      btn.appendChild(cmdEl);

      const main = document.createElement("span");
      main.className = "search-ac-main";
      main.innerHTML = `
        <span class="search-ac-label">${escapeHtml(displayLabel)}</span>
        <span class="search-ac-desc">${escapeHtml(cmdObj.desc)}</span>
      `;
      btn.appendChild(main);

      const visibleAliases = (cmdObj.aliases || []).filter((a) => a.startsWith("!")).slice(0, 2);
      if (visibleAliases.length > 0) {
        const aliasEl = document.createElement("span");
        aliasEl.className = "search-ac-aliases";
        aliasEl.textContent = visibleAliases.join(", ");
        btn.appendChild(aliasEl);
      }

      const badge = document.createElement("span");
      badge.className = "search-ac-badge";
      badge.textContent = cmdObj.category;
      btn.appendChild(badge);

      btn.addEventListener("mouseenter", () => {
        if (state.autocomplete.selectedIndex !== idx) {
          state.autocomplete.selectedIndex = idx;
          syncAutocompleteHighlight();
        }
      });

      btn.addEventListener("mousedown", (e) => {
        e.preventDefault();
        applyAutocompleteItem(cmdObj, { allowExecuteInstant: true });
      });

      list.appendChild(btn);
    });

    const footer = document.createElement("div");
    footer.className = "search-ac-footer";
    footer.innerHTML = `
      <span>${escapeHtml(tn(ac.items.length, "{n} Befehl", "{n} Befehle"))}</span>
      <span>${escapeHtml(t("↑↓ Auswählen · Tab / Enter Übernehmen · Esc Schließen"))}</span>
    `;

    dom.searchAutocomplete.appendChild(list);
    dom.searchAutocomplete.appendChild(footer);
    scrollActiveAutocompleteIntoView();
  }

  function syncAutocompleteHighlight() {
    const items = dom.searchAutocomplete.querySelectorAll(".search-ac-item");
    items.forEach((el, idx) => {
      const active = idx === state.autocomplete.selectedIndex;
      el.classList.toggle("active", active);
      el.setAttribute("aria-selected", String(active));
    });
    scrollActiveAutocompleteIntoView();
  }

  function scrollActiveAutocompleteIntoView() {
    const activeEl = dom.searchAutocomplete.querySelector(".search-ac-item.active");
    if (activeEl && typeof activeEl.scrollIntoView === "function") {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }

  function applyAutocompleteItem(cmdObj, { allowExecuteInstant = true } = {}) {
    if (!cmdObj) return;
    if (allowExecuteInstant && isInstantCommand(cmdObj)) {
      executeBangCommand(cmdObj, "");
      return;
    }

    const suffix = isInstantCommand(cmdObj) ? "" : " ";
    const nextVal = `${cmdObj.cmd}${suffix}`;
    state.query = nextVal;
    state.autocomplete.dismissedFor = null;
    dom.searchInput.value = nextVal;
    closeAutocomplete(false);
    dom.searchInput.focus();
    dom.searchInput.setSelectionRange(nextVal.length, nextVal.length);
    render();
  }

  function getProviderList() {
    const configured = state.settings?.search_engine || "duckduckgo";
    if (isAiEngine(configured)) {
      return [
        configured,
        ...AI_ENGINE_IDS.filter((id) => id !== configured),
        "duckduckgo",
      ];
    }
    return [configured, ...AI_ENGINE_IDS];
  }

  function renderSearchProviders(effectiveEngine) {
    if (!dom.searchProviders) return;
    dom.searchProviders.innerHTML = "";
    const providers = getProviderList();

    for (const id of providers) {
      const meta = SEARCH_ENGINES[id];
      const label = getEngineLabel(id);
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "search-provider-pill";
      pill.setAttribute("role", "radio");
      const isActive = effectiveEngine === id;
      pill.setAttribute("aria-checked", String(isActive));
      if (isActive) pill.classList.add("active");
      if (meta?.color) {
        pill.style.setProperty("--provider-color", meta.color);
      }

      const shortcut = meta?.shortcut || (id === getConfiguredWebEngine() ? "!w" : "");
      pill.title = isAiEngine(id)
        ? t("{label} fragen (Kürzel: {shortcut})", { label, shortcut })
        : t("Anwendungen filtern & mit {label} suchen", { label });

      const dot = document.createElement("span");
      dot.className = "search-provider-dot";
      pill.appendChild(dot);

      const text = document.createElement("span");
      text.textContent = label;
      pill.appendChild(text);

      if (meta?.shortcut) {
        const sc = document.createElement("span");
        sc.className = "search-provider-shortcut";
        sc.textContent = meta.shortcut;
        pill.appendChild(sc);
      }

      pill.addEventListener("click", () => {
        cancelBootPlaceholder();
        const parsed = parseSearchInput(state.query);
        state.activeEngine = id;
        if (parsed.viaBang || /^[!@][^\s]*$/.test(state.query)) {
          state.query = parsed.viaBang ? parsed.query : "";
          dom.searchInput.value = state.query;
        }
        state.autocomplete.dismissedFor = null;
        closeAutocomplete(false);
        dom.searchInput.focus();
        render();
      });

      dom.searchProviders.appendChild(pill);
    }
  }

  function updateClock() {
    if (!state.settings?.show_clock) return;
    const now = new Date();
    dom.clockTime.textContent = now.toLocaleTimeString(I18N.locale(), {
      hour: "2-digit",
      minute: "2-digit",
    });
    dom.clockDate.textContent = now.toLocaleDateString(I18N.locale(), {
      weekday: "short",
      day: "2-digit",
      month: "long",
    });
  }

  function getFilteredLinks(filterQuery) {
    const q = (filterQuery ?? state.query).trim().toLowerCase();
    const wsLinks = getActiveWorkspaceLinks();
    if (!q) return wsLinks;

    const catById = new Map(getActiveWorkspaceCategories().map((c) => [c.id, c.name.toLowerCase()]));
    return wsLinks.filter((link) => {
      const catName = catById.get(link.category_id) || "";
      return (
        link.title.toLowerCase().includes(q) ||
        link.description.toLowerCase().includes(q) ||
        link.url.toLowerCase().includes(q) ||
        catName.includes(q)
      );
    });
  }

  function isTerminalLayout() {
    return (state.settings?.layout || "terminal") === "terminal";
  }

  let caretBlinkTimer = null;
  let bootAnimActive = false;
  let bootAnimTimers = [];

  function cancelBootPlaceholder(restorePlaceholderText) {
    if (!bootAnimActive) return;
    bootAnimActive = false;
    for (const t of bootAnimTimers) clearTimeout(t);
    bootAnimTimers = [];
    if (dom.hudBootPlaceholder) {
      dom.hudBootPlaceholder.classList.add("hidden");
      dom.hudBootPlaceholder.innerHTML = "";
    }
    if (typeof restorePlaceholderText === "string") {
      dom.searchInput.placeholder = restorePlaceholderText;
    }
  }

  function startBootPlaceholderAnimation(finalText) {
    if (
      !dom.hudBootPlaceholder ||
      !isTerminalLayout() ||
      state.query.length > 0 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    cancelBootPlaceholder();
    bootAnimActive = true;
    dom.searchInput.placeholder = "";
    dom.hudBootPlaceholder.innerHTML = `<span class="hud-boot-prefix">sys.ready //</span> ${escapeHtml(t("lade prompt…"))}`;
    dom.hudBootPlaceholder.classList.remove("hidden");

    const t1 = setTimeout(() => {
      if (!bootAnimActive) return;
      let idx = 0;
      const typeNext = () => {
        if (!bootAnimActive) return;
        idx++;
        dom.hudBootPlaceholder.textContent = finalText.slice(0, idx);
        if (idx < finalText.length) {
          bootAnimTimers.push(setTimeout(typeNext, 20));
        } else {
          cancelBootPlaceholder(finalText);
        }
      };
      typeNext();
    }, 1520);
    bootAnimTimers.push(t1);
  }

  function updateHudCaret(keepSolid = false) {
    if (!dom.hudCaretMirror || !dom.hudCaretBefore || !dom.hudCaretBlock) return;
    if (!isTerminalLayout() || document.activeElement !== dom.searchInput) {
      dom.hudCaretMirror.classList.add("hidden");
      return;
    }

    const input = dom.searchInput;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    if (start !== end) {
      dom.hudCaretMirror.classList.add("hidden");
      return;
    }

    const val = input.value;
    const atEnd = start >= val.length;
    dom.hudCaretBefore.textContent = val.slice(0, start);
    dom.hudCaretBlock.textContent = atEnd ? " " : val[start];
    dom.hudCaretBlock.classList.toggle("at-end", atEnd && val.length > 0);
    dom.hudCaretMirror.scrollLeft = input.scrollLeft;
    dom.hudCaretMirror.classList.remove("hidden");

    if (keepSolid) {
      dom.hudCaretBlock.classList.add("solid");
      clearTimeout(caretBlinkTimer);
      caretBlinkTimer = setTimeout(() => {
        dom.hudCaretBlock.classList.remove("solid");
      }, 450);
    }
  }

  const SPARK_BLOCKS = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];

  function renderMiniSparkline(sparkEl, samples) {
    if (!sparkEl) return;
    if (!samples || samples.length < 2) {
      sparkEl.classList.add("hidden");
      sparkEl.innerHTML = "";
      return;
    }

    const tail = samples.slice(-8);
    const upVals = tail.filter((v) => v !== null && v !== undefined);
    const minV = upVals.length ? Math.min(...upVals) : 0;
    const maxV = upVals.length ? Math.max(...upVals) : 1;
    const span = Math.max(1, maxV - minV);

    sparkEl.innerHTML = "";
    for (const v of tail) {
      const ch = document.createElement("span");
      if (v === null || v === undefined) {
        ch.className = "hc-spark-bar hc-spark-down";
        ch.textContent = "▁";
      } else {
        const norm = upVals.length <= 1 || maxV === minV ? 0.35 : (v - minV) / span;
        const idx = Math.max(0, Math.min(SPARK_BLOCKS.length - 1, Math.round(norm * (SPARK_BLOCKS.length - 1))));
        ch.className = "hc-spark-bar hc-spark-up";
        ch.textContent = SPARK_BLOCKS[idx];
      }
      sparkEl.appendChild(ch);
    }
    sparkEl.classList.remove("hidden");
  }

  function showHealthPopover(anchorEl, linkId) {
    const pop = dom.hcPopover;
    if (!pop) return;
    const statusObj = state.healthchecks[String(linkId)];
    if (!statusObj) return;
    const link = state.links.find((l) => String(l.id) === String(linkId));
    const title = link ? link.title : t("Dienst");
    const isUp = statusObj.status === "up";
    const uptimeStr =
      statusObj.uptime_pct !== null && statusObj.uptime_pct !== undefined
        ? `${Number(statusObj.uptime_pct).toLocaleString(I18N.locale(), { maximumFractionDigits: 1 })}%`
        : "—";
    const timeStr = statusObj.checked_at
      ? new Date(statusObj.checked_at).toLocaleTimeString(I18N.locale(), {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      : "";

    const samples = Array.isArray(statusObj.sparkline) ? statusObj.sparkline : [];
    const upVals = samples.filter((v) => v !== null && v !== undefined);
    const minV = upVals.length ? Math.min(...upVals) : 0;
    const maxV = upVals.length ? Math.max(...upVals) : 1;
    const span = Math.max(1, maxV - minV);

    const barsHtml = samples
      .map((v) => {
        if (v === null || v === undefined) {
          return `<span class="hc-pop-bar hc-pop-down" style="height:100%" title="DOWN"></span>`;
        }
        const pct = upVals.length <= 1 || maxV === minV ? 42 : 20 + Math.round(((v - minV) / span) * 80);
        return `<span class="hc-pop-bar hc-pop-up" style="height:${pct}%" title="${v} ms"></span>`;
      })
      .join("");

    const statItems = [];
    if (statusObj.latency_ms != null) statItems.push(`<span>${escapeHtml(t("Aktuell"))} <strong>${statusObj.latency_ms}ms</strong></span>`);
    if (statusObj.avg_latency_ms != null) statItems.push(`<span>Ø 24h <strong>${statusObj.avg_latency_ms}ms</strong></span>`);
    if (statusObj.min_latency_ms != null && statusObj.max_latency_ms != null) {
      statItems.push(`<span>Min/Max <strong>${statusObj.min_latency_ms}–${statusObj.max_latency_ms}ms</strong></span>`);
    }
    if (statusObj.status_code != null) statItems.push(`<span>HTTP <strong>${statusObj.status_code}</strong></span>`);
    if (statusObj.ssl_days_left != null) {
      const sslLabel = statusObj.ssl_days_left <= 0 ? t("ABGELAUFEN") : `${statusObj.ssl_days_left}d`;
      statItems.push(`<span>SSL <strong>${sslLabel}</strong></span>`);
    }

    pop.innerHTML = `
      <div class="hc-pop-head">
        <span class="hc-pop-title">${escapeHtml(title)}</span>
        <span class="hc-pop-uptime ${isUp ? "is-up" : "is-down"}">${isUp ? "UP" : "DOWN"} · ${uptimeStr}</span>
      </div>
      ${statItems.length ? `<div class="hc-pop-stats">${statItems.join("")}</div>` : ""}
      ${samples.length ? `<div class="hc-pop-chart" aria-hidden="true">${barsHtml}</div>` : ""}
      <div class="hc-pop-foot">
        <span>${escapeHtml(t("{n} Checks (24h)", { n: statusObj.sample_count || samples.length }))}</span>
        <span>${timeStr ? escapeHtml(t("Zuletzt {time}", { time: timeStr })) : ""}</span>
      </div>
    `;

    pop.classList.remove("hidden");
    const rect = anchorEl.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    let left = rect.right - popRect.width;
    if (left < 10) left = 10;
    if (left + popRect.width > window.innerWidth - 10) {
      left = window.innerWidth - popRect.width - 10;
    }
    let top = rect.top - popRect.height - 8;
    if (top < 10) {
      top = rect.bottom + 8;
    }
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  function hideHealthPopover() {
    if (dom.hcPopover) dom.hcPopover.classList.add("hidden");
  }

  function applyHealthBadgeState(el, linkId) {
    const statusObj = state.healthchecks[String(linkId)];
    el.classList.remove("hc-up", "hc-down", "hc-pending");
    const dot = el.querySelector(".hc-dot");
    const text = el.querySelector(".hc-text");
    const wrap = el.closest(".hc-wrap");
    const sparkEl = wrap ? wrap.querySelector(".hc-spark") : null;
    const sslEl = wrap ? wrap.querySelector(".hc-ssl") : null;

    if (!statusObj) {
      el.classList.add("hc-pending");
      if (text) text.textContent = "…";
      if (sparkEl) {
        sparkEl.classList.add("hidden");
        sparkEl.innerHTML = "";
      }
      if (sslEl) {
        sslEl.classList.add("hidden");
        sslEl.textContent = "";
      }
      el.title = t("Healthcheck läuft…");
      return;
    }

    renderMiniSparkline(sparkEl, statusObj.sparkline);

    if (sslEl) {
      if (statusObj.ssl_days_left != null && statusObj.ssl_days_left <= 14) {
        sslEl.classList.remove("hidden", "hc-ssl-warn", "hc-ssl-crit");
        if (statusObj.ssl_days_left <= 0) {
          sslEl.classList.add("hc-ssl-crit");
          sslEl.textContent = t("SSL EXP");
          sslEl.title = t("SSL-Zertifikat abgelaufen!");
        } else {
          sslEl.classList.add("hc-ssl-warn");
          sslEl.textContent = `SSL ${statusObj.ssl_days_left}d`;
          sslEl.title = tn(statusObj.ssl_days_left, "SSL-Zertifikat läuft in {n} Tag ab", "SSL-Zertifikat läuft in {n} Tagen ab");
        }
      } else {
        sslEl.classList.add("hidden");
        sslEl.textContent = "";
      }
    }

    const timeStr = statusObj.checked_at
      ? new Date(statusObj.checked_at).toLocaleTimeString(I18N.locale(), {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      : "";

    if (statusObj.status === "up") {
      el.classList.add("hc-up");
      if (text) {
        text.textContent =
          statusObj.latency_ms !== null && statusObj.latency_ms !== undefined
            ? `${statusObj.latency_ms}ms`
            : "UP";
      }
      const parts = [t("Online")];
      if (statusObj.latency_ms != null) parts.push(`${statusObj.latency_ms} ms`);
      if (statusObj.uptime_pct != null) parts.push(`24h: ${statusObj.uptime_pct}%`);
      if (statusObj.status_code != null) parts.push(`HTTP ${statusObj.status_code}`);
      if (timeStr) parts.push(t("Geprüft {time}", { time: timeStr }));
      el.title = parts.join(" · ");
    } else {
      el.classList.add("hc-down");
      if (text) text.textContent = t("DOWN");
      const parts = [t("Nicht erreichbar")];
      if (statusObj.uptime_pct != null) parts.push(`24h: ${statusObj.uptime_pct}%`);
      if (statusObj.status_code != null) parts.push(`HTTP ${statusObj.status_code}`);
      if (timeStr) parts.push(t("Geprüft {time}", { time: timeStr }));
      el.title = parts.join(" · ");
    }
    if (dot) dot.setAttribute("aria-hidden", "true");
  }

  // ==================== TUI INFO WIDGETS (WEATHER, RSS, CALENDAR) ====================

  function hasAnyWidgetEnabled() {
    const s = state.settings;
    return Boolean(s && (s.weather_enabled || s.rss_enabled || s.calendar_enabled));
  }

  function weatherGlyph(code) {
    if (code === 0) return "☀";
    if (code <= 2) return "⛅";
    if (code === 3) return "☁";
    if (code === 45 || code === 48) return "🌫";
    if (code >= 51 && code <= 67) return "🌧";
    if (code >= 71 && code <= 77) return "❄";
    if (code >= 80 && code <= 86) return "🌦";
    if (code >= 95) return "⚡";
    return "◈";
  }

  // Wetterbezeichnungen kommen vom Server auf Deutsch und werden hier übersetzt
  function weatherCondition(_code, condition) {
    return t(condition || "");
  }

  function formatShortRelative(isoStr) {
    if (!isoStr) return "";
    const dt = new Date(isoStr);
    if (Number.isNaN(dt.getTime())) return "";
    const diffMin = Math.round((Date.now() - dt.getTime()) / 60000);
    if (diffMin < 1) return t("gerade");
    if (diffMin < 60) return t("vor {n}m", { n: diffMin });
    const diffH = Math.round(diffMin / 60);
    if (diffH < 24) return t("vor {n}h", { n: diffH });
    return dt.toLocaleDateString(I18N.locale(), { day: "2-digit", month: "2-digit" });
  }

  function formatEventWhen(ev) {
    const dt = new Date(ev.start);
    if (Number.isNaN(dt.getTime())) return ev.start;
    const now = new Date();
    const sameDay = (a, b) =>
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

    let dayPart;
    if (sameDay(dt, now)) dayPart = t("Heute");
    else if (sameDay(dt, tomorrow)) dayPart = t("Morgen");
    else {
      dayPart = dt.toLocaleDateString(I18N.locale(), {
        weekday: "short",
        day: "2-digit",
        month: "2-digit",
      });
    }

    if (ev.all_day) return `${dayPart} · ${t("Ganztägig")}`;
    const timePart = dt.toLocaleTimeString(I18N.locale(), { hour: "2-digit", minute: "2-digit" });
    return `${dayPart} ${timePart}`;
  }

  async function loadWidgets(forceRefresh = false) {
    if (!hasAnyWidgetEnabled()) {
      state.widgets = null;
      renderWidgetsGrid();
      return;
    }
    state.widgetsLoading = true;
    renderWidgetsGrid();
    try {
      state.widgets = await API.getWidgets(forceRefresh);
    } catch {
      // ignore transient widget fetch error
    } finally {
      state.widgetsLoading = false;
      renderWidgetsGrid();
    }
  }

  function renderWidgetsGrid() {
    const grid = dom.widgetsGrid;
    const topSlot = dom.weatherTopSlot;
    if (!grid) return;

    if (topSlot) {
      topSlot.classList.add("hidden");
      topSlot.innerHTML = "";
    }

    if (!hasAnyWidgetEnabled()) {
      grid.classList.add("hidden");
      grid.innerHTML = "";
      return;
    }

    grid.innerHTML = "";

    const s = state.settings;
    const data = state.widgets;
    const weatherAbove = s.weather_enabled && s.weather_position === "above_search";
    const hasGridWidgets = (s.weather_enabled && !weatherAbove) || s.rss_enabled || s.calendar_enabled;
    grid.classList.toggle("hidden", !hasGridWidgets);

    const makePane = (widgetKey, legendText, rightText) => {
      let collapsedMap = {};
      try {
        collapsedMap = JSON.parse(localStorage.getItem("kubstart_widgets_collapsed") || "{}");
      } catch {
        collapsedMap = {};
      }
      const isCollapsed = Boolean(collapsedMap[widgetKey]);

      const pane = document.createElement("article");
      pane.className = `widget-pane${isCollapsed ? " collapsed" : ""}`;
      const head = document.createElement("div");
      head.className = "widget-pane-head";
      head.title = isCollapsed ? t("Aufklappen") : t("Einklappen");
      head.innerHTML = `
        <span class="widget-pane-head-left">
          <span class="widget-pane-toggle" aria-hidden="true">${isCollapsed ? "+" : "−"}</span>
          <span class="widget-pane-legend">${escapeHtml(legendText)}</span>
        </span>
      `;
      const right = document.createElement("div");
      right.className = "widget-pane-right";
      if (rightText) {
        const meta = document.createElement("span");
        meta.className = "widget-pane-meta";
        meta.textContent = rightText;
        right.appendChild(meta);
      }
      const refBtn = document.createElement("button");
      refBtn.type = "button";
      refBtn.className = "widget-refresh-btn";
      refBtn.title = t("Widgets jetzt aktualisieren");
      refBtn.textContent = state.widgetsLoading ? "…" : "↻";
      refBtn.disabled = state.widgetsLoading;
      refBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        loadWidgets(true);
      });
      right.appendChild(refBtn);
      head.appendChild(right);

      head.addEventListener("click", () => {
        const next = !pane.classList.contains("collapsed");
        pane.classList.toggle("collapsed", next);
        head.title = next ? t("Aufklappen") : t("Einklappen");
        const glyph = head.querySelector(".widget-pane-toggle");
        if (glyph) glyph.textContent = next ? "+" : "−";
        try {
          const cur = JSON.parse(localStorage.getItem("kubstart_widgets_collapsed") || "{}");
          cur[widgetKey] = next;
          localStorage.setItem("kubstart_widgets_collapsed", JSON.stringify(cur));
        } catch {
          // ignore
        }
      });

      pane.appendChild(head);
      return pane;
    };

    // 1. Weather Slim 1-Line Telemetry Bar
    if (s.weather_enabled) {
      const w = data?.weather;
      const locTitle = w?.location_name ? `WEATHER // ${w.location_name.toUpperCase()}` : "WEATHER // OPEN-METEO";
      const bar = document.createElement("article");
      bar.className = "weather-slim-bar";

      const refBtn = document.createElement("button");
      refBtn.type = "button";
      refBtn.className = "widget-refresh-btn";
      refBtn.title = t("Wetter aktualisieren");
      refBtn.textContent = state.widgetsLoading ? "…" : "↻";
      refBtn.disabled = state.widgetsLoading;
      refBtn.addEventListener("click", () => loadWidgets(true));

      if (!w) {
        bar.innerHTML = `<div class="weather-slim-left"><span class="widget-pane-legend">${escapeHtml(locTitle)}</span><span class="weather-slim-muted">${escapeHtml(t("Lade Wetterdaten…"))}</span></div>`;
        bar.appendChild(refBtn);
      } else if (w.error) {
        bar.innerHTML = `<div class="weather-slim-left"><span class="widget-pane-legend">${escapeHtml(locTitle)}</span><span class="weather-slim-error">${escapeHtml(I18N.tServer(w.error))}</span></div>`;
        bar.appendChild(refBtn);
      } else {
        const daysHtml = (w.daily || [])
          .slice(0, 4)
          .map((d, idx) => {
            const dt = new Date(`${d.date}T12:00:00`);
            const label =
              idx === 0
                ? t("Heute")
                : Number.isNaN(dt.getTime())
                ? d.date.slice(5)
                : dt.toLocaleDateString(I18N.locale(), { weekday: "short" });
            const tip =
              idx === 0
                ? t("Heute: {cond} · Aktuell {temp}{unit} (gefühlt {feels}°)", {
                    cond: weatherCondition(w.weather_code, w.condition),
                    temp: Math.round(w.temperature),
                    unit: w.unit,
                    feels: Math.round(w.apparent_temperature),
                  })
                : `${label}: ${weatherCondition(d.weather_code, d.condition)}`;
            return `<span class="weather-slim-day${idx === 0 ? " is-today" : ""}" title="${escapeHtml(tip)}"><span class="weather-slim-day-name">${escapeHtml(label)}</span> <span class="weather-slim-day-glyph">${weatherGlyph(idx === 0 ? w.weather_code : d.weather_code)}</span> <span class="weather-slim-day-temp">${Math.round(d.temp_min)}°/<strong>${Math.round(d.temp_max)}°</strong></span></span>`;
          })
          .join("");

        const left = document.createElement("div");
        left.className = "weather-slim-left";
        left.title = t("{cond} · Gefühlt {feels}{unit} · Wind {wind} km/h · Feuchte {hum}%", {
          cond: weatherCondition(w.weather_code, w.condition),
          feels: Math.round(w.apparent_temperature),
          unit: w.unit,
          wind: Math.round(w.wind_kmh),
          hum: w.humidity,
        });
        left.innerHTML = `
          <span class="widget-pane-legend">${escapeHtml(locTitle)}</span>
          <span class="weather-slim-now">${Math.round(w.temperature)}${escapeHtml(w.unit)}</span>
          <span class="weather-slim-muted">${escapeHtml(weatherCondition(w.weather_code, w.condition))} · ${Math.round(w.wind_kmh)} km/h · ${w.humidity}%</span>
        `;

        const right = document.createElement("div");
        right.className = "weather-slim-right";
        right.innerHTML = daysHtml;
        right.appendChild(refBtn);

        bar.appendChild(left);
        bar.appendChild(right);
      }
      if (weatherAbove && topSlot) {
        topSlot.classList.remove("hidden");
        topSlot.appendChild(bar);
      } else {
        grid.appendChild(bar);
      }
    }

    // 2. RSS / Atom Feed Pane
    if (s.rss_enabled) {
      const r = data?.rss;
      const pane = makePane("rss", "FEEDS // LATEST", r?.items ? `${r.items.length}` : "");
      const body = document.createElement("div");
      body.className = "widget-body widget-list-body";

      if (!r) {
        body.innerHTML = `<div class="widget-empty">${escapeHtml(t("Lade Feeds…"))}</div>`;
      } else if (r.error) {
        body.innerHTML = `<div class="widget-error">${escapeHtml(I18N.tServer(r.error))}</div>`;
      } else if (!r.items || r.items.length === 0) {
        body.innerHTML = `<div class="widget-empty">${escapeHtml(t("Keine Einträge gefunden"))}</div>`;
      } else {
        for (const item of r.items) {
          const a = document.createElement("a");
          a.className = "widget-feed-row";
          const safeHref = /^https?:\/\//i.test(item.link || "") ? item.link : "#";
          a.href = safeHref;
          if (safeHref !== "#") {
            a.target = "_blank";
            a.rel = "noopener noreferrer";
          }
          a.innerHTML = `
            <span class="widget-feed-title">${escapeHtml(item.title)}</span>
            <span class="widget-feed-meta">
              <span class="widget-source-tag">${escapeHtml(item.source)}</span>
              ${item.published_at ? `<span class="widget-time-tag">${escapeHtml(formatShortRelative(item.published_at))}</span>` : ""}
            </span>
          `;
          body.appendChild(a);
        }
      }
      pane.appendChild(body);
      grid.appendChild(pane);
    }

    // 3. ICS Calendar Pane
    if (s.calendar_enabled) {
      const c = data?.calendar;
      const pane = makePane("calendar", "CALENDAR // UPCOMING", c?.events ? `${c.events.length}` : "");
      const body = document.createElement("div");
      body.className = "widget-body widget-list-body";

      if (!c) {
        body.innerHTML = `<div class="widget-empty">${escapeHtml(t("Lade Termine…"))}</div>`;
      } else if (c.error) {
        body.innerHTML = `<div class="widget-error">${escapeHtml(I18N.tServer(c.error))}</div>`;
      } else if (!c.events || c.events.length === 0) {
        body.innerHTML = `<div class="widget-empty">${escapeHtml(t("Keine anstehenden Termine"))}</div>`;
      } else {
        for (const ev of c.events) {
          const row = document.createElement("div");
          row.className = "widget-cal-row";
          row.innerHTML = `
            <div class="widget-cal-top">
              <span class="widget-cal-when">${escapeHtml(formatEventWhen(ev))}</span>
              <span class="widget-source-tag">${escapeHtml(ev.source)}</span>
            </div>
            <div class="widget-cal-summary">${escapeHtml(ev.summary)}</div>
            ${ev.location ? `<div class="widget-cal-loc">${escapeHtml(ev.location)}</div>` : ""}
          `;
          body.appendChild(row);
        }
      }
      pane.appendChild(body);
      grid.appendChild(pane);
    }
  }

  // ==================== TUI SCRATCHPAD ====================

  function setScratchpadStatus(text, tone = "") {
    if (!dom.scratchpadStatus) return;
    dom.scratchpadStatus.textContent = text;
    dom.scratchpadStatus.className = `scratchpad-status${tone ? ` is-${tone}` : ""}`;
  }

  async function openScratchpad() {
    if (!dom.scratchpadModal) return;
    hideHealthPopover();
    state.scratchpad.open = true;
    dom.scratchpadModal.classList.remove("hidden");
    setScratchpadStatus(t("Lädt…"));
    try {
      const data = await API.getScratchpad();
      if (!state.scratchpad.dirty) {
        dom.scratchpadTextarea.value = data.content || "";
      }
      state.scratchpad.loaded = true;
      if (data.updated_at) {
        const savedAt = new Date(data.updated_at).toLocaleTimeString(I18N.locale(), {
          hour: "2-digit",
          minute: "2-digit",
        });
        setScratchpadStatus(t("Gespeichert {time}", { time: savedAt }), "ok");
      } else {
        setScratchpadStatus(t("Bereit"));
      }
    } catch (err) {
      if (err.status === 401) {
        setScratchpadStatus(t("Anmeldung nötig"), "err");
        dom.scratchpadTextarea.value = "";
        dom.scratchpadTextarea.disabled = true;
        showToast(t("Scratchpad ist passwortgeschützt – bitte in den Einstellungen anmelden"), "error");
      } else {
        setScratchpadStatus(t("Offline / Fehler"), "err");
        showToast(err.message, "error");
      }
      return;
    }
    dom.scratchpadTextarea.disabled = false;
    dom.scratchpadTextarea.focus();
  }

  async function flushScratchpadSave(showSavedToast = false) {
    clearTimeout(state.scratchpad.timer);
    state.scratchpad.timer = null;
    if (!state.scratchpad.dirty && !showSavedToast) return;
    if (state.scratchpad.saving) return;

    state.scratchpad.saving = true;
    setScratchpadStatus(t("Speichert…"));
    try {
      const data = await API.saveScratchpad(dom.scratchpadTextarea.value);
      state.scratchpad.dirty = false;
      const savedAt = data.updated_at
        ? new Date(data.updated_at).toLocaleTimeString(I18N.locale(), {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        : "";
      setScratchpadStatus(savedAt ? t("Gespeichert {time}", { time: savedAt }) : t("Gespeichert"), "ok");
      if (showSavedToast) showToast(t("Scratchpad gespeichert"));
    } catch (err) {
      if (err.status === 401) {
        setScratchpadStatus(t("Anmeldung nötig"), "err");
        showToast(t("Zum Speichern bitte in den Einstellungen anmelden"), "error");
      } else {
        setScratchpadStatus(t("Speicherfehler"), "err");
        showToast(err.message, "error");
      }
    } finally {
      state.scratchpad.saving = false;
    }
  }

  function closeScratchpad() {
    if (!state.scratchpad.open || !dom.scratchpadModal) return;
    if (state.scratchpad.dirty) {
      flushScratchpadSave(false);
    }
    state.scratchpad.open = false;
    dom.scratchpadModal.classList.add("hidden");
    if (dom.scratchpadTextarea) dom.scratchpadTextarea.blur();
  }

  function insertAtScratchpadCursor(snippet) {
    const ta = dom.scratchpadTextarea;
    if (!ta) return;
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? start;
    ta.value = ta.value.slice(0, start) + snippet + ta.value.slice(end);
    const nextPos = start + snippet.length;
    ta.focus();
    ta.setSelectionRange(nextPos, nextPos);
    state.scratchpad.dirty = true;
    scheduleScratchpadSave();
  }

  function scheduleScratchpadSave() {
    setScratchpadStatus(t("Ungespeichert…"));
    clearTimeout(state.scratchpad.timer);
    state.scratchpad.timer = setTimeout(() => {
      flushScratchpadSave(false);
    }, 550);
  }

  function refreshHealthBadgesDOM() {
    document.querySelectorAll("[data-hc-link-id]").forEach((el) => {
      applyHealthBadgeState(el, el.dataset.hcLinkId);
    });
  }

  async function pollHealthchecks() {
    if (!state.links.some((l) => l.healthcheck_enabled)) return;
    try {
      const data = await API.getHealthchecks();
      state.healthchecks = data || {};
      refreshHealthBadgesDOM();
    } catch {
      // ignore transient network errors
    }
  }

  function copyTextToClipboard(text, label = "") {
    const str = String(text ?? "");
    if (!str) return;
    const preview = str.length > 48 ? `${str.slice(0, 45)}…` : str;
    const msg = label ? t("{label} kopiert: {preview}", { label, preview }) : t("Kopiert: {preview}", { preview });

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard
        .writeText(str)
        .then(() => showToast(msg))
        .catch(() => fallbackCopy(str, msg));
    } else {
      fallbackCopy(str, msg);
    }
  }

  function fallbackCopy(str, msg) {
    const ta = document.createElement("textarea");
    ta.value = str;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(msg);
    } catch {
      showToast(t("Kopieren fehlgeschlagen"), "error");
    } finally {
      document.body.removeChild(ta);
    }
  }

  function evaluateCalc(forceRegen = false) {
    if (typeof KubCalc === "undefined" || !state.query.trimStart().startsWith("=")) {
      state.calc.lastRaw = null;
      state.calc.result = null;
      return null;
    }
    if (!forceRegen && state.calc.lastRaw === state.query && state.calc.result) {
      return state.calc.result;
    }
    const result = KubCalc.evaluate(state.query);
    state.calc.lastRaw = state.query;
    state.calc.result = result;
    return result;
  }

  function renderCalcPanel(calcRes) {
    const panel = dom.searchCalcPanel;
    if (!panel) return;

    if (!calcRes) {
      panel.classList.add("hidden");
      panel.innerHTML = "";
      return;
    }

    panel.classList.remove("hidden");
    panel.innerHTML = "";

    if (calcRes.mode === "help") {
      const list = document.createElement("div");
      list.className = "calc-help-list";
      for (const item of calcRes.items) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "calc-help-item";
        btn.innerHTML = `
          <div class="calc-help-top">
            <span class="calc-help-cmd">${escapeHtml(item.example)}</span>
            <span class="calc-help-cat">${escapeHtml(item.category)}</span>
          </div>
          <div class="calc-help-desc">${escapeHtml(item.desc)}</div>
        `;
        btn.addEventListener("mousedown", (e) => {
          e.preventDefault();
          state.query = item.example;
          dom.searchInput.value = item.example;
          dom.searchInput.focus();
          dom.searchInput.setSelectionRange(item.example.length, item.example.length);
          render();
          updateHudCaret(true);
        });
        list.appendChild(btn);
      }
      panel.appendChild(list);

      const footer = document.createElement("div");
      footer.className = "calc-footer";
      footer.innerHTML = `
        <span>${escapeHtml(t("100 % lokal im Browser · Klick übernimmt Beispiel"))}</span>
        <span>${escapeHtml(t("Enter Kopieren · Esc Schließen"))}</span>
      `;
      panel.appendChild(footer);
      return;
    }

    const body = document.createElement("div");
    body.className = "calc-body";

    const head = document.createElement("div");
    head.className = "calc-head";

    const badge = document.createElement("span");
    badge.className = "calc-badge";
    badge.textContent = calcRes.category || t("RECHNER");
    head.appendChild(badge);

    if (calcRes.mode === "result") {
      const actions = document.createElement("div");
      actions.className = "calc-head-actions";
      if (calcRes.regenerable) {
        const regenBtn = document.createElement("button");
        regenBtn.type = "button";
        regenBtn.className = "btn btn-ghost btn-sm";
        regenBtn.textContent = t("↻ Neu");
        regenBtn.title = t("Neuen Wert generieren (Tab)");
        regenBtn.addEventListener("mousedown", (e) => {
          e.preventDefault();
          evaluateCalc(true);
          render();
        });
        actions.appendChild(regenBtn);
      }
      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-ghost btn-sm";
      copyBtn.textContent = t("Kopieren");
      copyBtn.addEventListener("mousedown", (e) => {
        e.preventDefault();
        copyTextToClipboard(calcRes.copyValue);
      });
      actions.appendChild(copyBtn);
      head.appendChild(actions);
    }

    body.appendChild(head);

    if (calcRes.mode === "error") {
      const err = document.createElement("div");
      err.className = "calc-error";
      err.textContent = calcRes.error;
      body.appendChild(err);
      panel.appendChild(body);
      return;
    }

    if (calcRes.mode === "hint") {
      const hint = document.createElement("div");
      hint.className = "calc-hint";
      hint.textContent = calcRes.message;
      body.appendChild(hint);
      panel.appendChild(body);
      return;
    }

    const mainRow = document.createElement("div");
    mainRow.className = "calc-main-row";

    if (calcRes.swatch) {
      const sw = document.createElement("span");
      sw.className = "calc-swatch";
      sw.style.background = calcRes.swatch;
      sw.title = calcRes.swatch;
      mainRow.appendChild(sw);
    }

    const primaryWrap = document.createElement("div");
    primaryWrap.className = "calc-primary-wrap";

    const primaryBtn = document.createElement("button");
    primaryBtn.type = "button";
    primaryBtn.className = "calc-primary";
    primaryBtn.title = t("Klicken zum Kopieren");
    primaryBtn.textContent = calcRes.primary;
    primaryBtn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      copyTextToClipboard(calcRes.copyValue);
    });
    primaryWrap.appendChild(primaryBtn);

    if (calcRes.subtitle) {
      const sub = document.createElement("div");
      sub.className = "calc-subtitle";
      sub.textContent = calcRes.subtitle;
      primaryWrap.appendChild(sub);
    }

    mainRow.appendChild(primaryWrap);
    body.appendChild(mainRow);

    if (calcRes.details && calcRes.details.length > 0) {
      const detailsRow = document.createElement("div");
      detailsRow.className = "calc-details";
      for (const d of calcRes.details) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "calc-chip";
        chip.title = t("{label} kopieren", { label: d.label });
        chip.innerHTML = `<span class="calc-chip-label">${escapeHtml(d.label)}</span><span class="calc-chip-val">${escapeHtml(d.value)}</span>`;
        chip.addEventListener("mousedown", (e) => {
          e.preventDefault();
          copyTextToClipboard(d.copy ?? d.value, d.label);
        });
        detailsRow.appendChild(chip);
      }
      body.appendChild(detailsRow);
    }

    panel.appendChild(body);

    const footer = document.createElement("div");
    footer.className = "calc-footer";
    footer.innerHTML = `
      <span>${escapeHtml(calcRes.regenerable ? t("Tab / ↻ Neu generieren · Enter kopiert") : t("Enter kopiert Hauptergebnis · Klick auf Chips kopiert Einzelwert"))}</span>
      <span>${escapeHtml(t("Esc Schließen"))}</span>
    `;
    panel.appendChild(footer);
  }

  function render() {
    const { settings } = state;
    if (!settings) return;

    const activeWs = getActiveWorkspace();
    const categories = getActiveWorkspaceCategories();
    const wsLinks = getActiveWorkspaceLinks();

    const terminal = isTerminalLayout();
    const rawQ = state.query.trim();
    const calcRes = evaluateCalc(false);
    const isCalcMode = Boolean(calcRes);
    const indexShortcut = isCalcMode ? null : parseIndexShortcut(state.query);
    const parsed = parseSearchInput(state.query);
    const aiMode = !isCalcMode && isAiEngine(parsed.engine);
    const isBangTyping = !isCalcMode && /^[!@][^\s]*$/.test(state.query);
    const filterQ = isCalcMode || indexShortcut || aiMode || parsed.viaBang || isBangTyping ? "" : parsed.query;
    const filtered = getFilteredLinks(filterQ);
    const engineLabel =
      parsed.command && !parsed.command.engine
        ? parsed.command.label
        : getEngineLabel(parsed.engine);

    if (dom.hudActiveCount) {
      dom.hudActiveCount.textContent = `${wsLinks.length} ACTIVE`;
    }
    if (dom.hudCommandLegend) {
      dom.hudCommandLegend.textContent = isCalcMode
        ? `─ CALC // ${calcRes.category || "UTILS"} ─`
        : indexShortcut
        ? `─ JUMP // #${String(indexShortcut.index).padStart(2, "0")} ─`
        : `─ COMMAND // ${engineLabel.toUpperCase()} ─`;
    }
    if (dom.hudStatusRight) {
      if (isCalcMode) {
        dom.hudStatusRight.textContent = `CALC: ${calcRes.category || "UTILS"}`;
      } else if (indexShortcut) {
        dom.hudStatusRight.textContent = indexShortcut.link
          ? `JUMP #${String(indexShortcut.index).padStart(2, "0")}`
          : `NOT FOUND`;
      } else if (state.autocomplete.open) {
        dom.hudStatusRight.textContent = `CMD PALETTE`;
      } else if (parsed.command) {
        dom.hudStatusRight.textContent = `CMD: ${parsed.command.cmd.toUpperCase()}`;
      } else if (aiMode) {
        dom.hudStatusRight.textContent = `MODE: ${engineLabel.toUpperCase()}`;
      } else if (filterQ) {
        dom.hudStatusRight.textContent = `${filtered.length} MATCHES`;
      } else if (state.editMode) {
        dom.hudStatusRight.textContent = `EDIT MODE`;
      } else if (activeWs && state.workspaces.length > 1) {
        dom.hudStatusRight.textContent = `WS: ${activeWs.name.toUpperCase()}`;
      } else {
        dom.hudStatusRight.textContent = `READY`;
      }
    }

    const hasLocalMatches = Boolean(filterQ) && filtered.length > 0;
    const displayLinks = hasLocalMatches ? filtered : wsLinks;

    renderWorkspaceBar();
    renderSearchProviders(parsed.engine);
    updateAutocomplete();
    renderCalcPanel(calcRes);
    updateHudCaret(false);

    const placeholderText = aiMode
      ? t("{engine} fragen… (Taste /)", { engine: engineLabel })
      : t("Anwendungen filtern, #01 direkt öffnen, = rechnen oder ! für Befehle…");
    if (!bootAnimActive) {
      dom.searchInput.placeholder = placeholderText;
    }

    dom.searchClear.classList.toggle("hidden", !rawQ);
    const showActionBtn = isCalcMode ? calcRes.mode === "result" : Boolean(rawQ);
    dom.webSearchBtn.classList.toggle("hidden", !showActionBtn);
    if (isCalcMode) {
      dom.webSearchBtn.textContent = terminal ? "COPY ↵" : t("Kopieren");
    } else if (indexShortcut) {
      dom.webSearchBtn.textContent = indexShortcut.link
        ? terminal
          ? `OPEN #${String(indexShortcut.index).padStart(2, "0")} ↵`
          : t("{title} öffnen", { title: indexShortcut.link.title })
        : t("Unbekannt");
    } else if (parsed.command?.action) {
      dom.webSearchBtn.textContent = parsed.command.label;
    } else if (parsed.command && parsed.command.url && !parsed.command.url.includes("{query}")) {
      dom.webSearchBtn.textContent = t("{title} öffnen", { title: parsed.command.label });
    } else if (aiMode) {
      dom.webSearchBtn.textContent = terminal ? `${engineLabel.toUpperCase()} ↵` : t("{engine} fragen", { engine: engineLabel });
    } else {
      dom.webSearchBtn.textContent = terminal ? `RUN ↵` : t("Mit {engine} suchen", { engine: engineLabel });
    }

    if (rawQ) {
      dom.searchHint.classList.remove("hidden");
      if (isCalcMode) {
        dom.searchHint.textContent =
          calcRes.mode === "result"
            ? t("Enter kopiert „{value}“", { value: calcRes.copyValue }) +
              (calcRes.regenerable ? ` · ${t("Tab generiert neu")}` : "")
            : calcRes.mode === "help"
            ? t("Ausdruck eingeben oder Beispiel anklicken (100 % lokal)")
            : t("Inline-Rechner & Dev-Utilities aktiv");
      } else if (indexShortcut) {
        dom.searchHint.textContent = indexShortcut.link
          ? t("Enter öffnet #{idx} „{title}“", {
              idx: String(indexShortcut.index).padStart(2, "0"),
              title: indexShortcut.link.title,
            })
          : t("Kein Dienst unter Index #{idx}", { idx: String(indexShortcut.index).padStart(2, "0") });
      } else if (state.autocomplete.open) {
        dom.searchHint.textContent = t("Befehl mit Tab oder Enter übernehmen · ↑↓ zum Auswählen");
      } else if (parsed.command?.action) {
        dom.searchHint.textContent = t("Enter führt Aktion „{label}“ aus", { label: parsed.command.label });
      } else if (parsed.command && !parsed.command.engine) {
        dom.searchHint.textContent =
          parsed.query && parsed.command.url?.includes("{query}")
            ? t("Enter sucht direkt auf {label}", { label: parsed.command.label })
            : t("Enter öffnet {label}", { label: parsed.command.label });
      } else if (aiMode) {
        dom.searchHint.textContent =
          SEARCH_ENGINES[parsed.engine]?.copyToClipboard && parsed.query
            ? t("Enter öffnet {label} & kopiert deinen Prompt in die Zwischenablage", { label: engineLabel })
            : parsed.query
            ? t("Enter fragt direkt {label}", { label: engineLabel })
            : t("Enter öffnet {label}", { label: engineLabel });
      } else if (filtered.length > 0) {
        dom.searchHint.textContent = t("{n} Treffer im Dashboard · Enter öffnet ersten Treffer · Shift+Enter sucht mit {label}", {
          n: filtered.length,
          label: engineLabel,
        });
      } else {
        dom.searchHint.textContent = t("Kein lokaler Treffer · Enter sucht direkt mit {label}", { label: engineLabel });
      }
    } else {
      dom.searchHint.classList.add("hidden");
    }

    dom.content.innerHTML = "";

    if (categories.length === 0) {
      const heading =
        activeWs && state.workspaces.length > 1
          ? t("Noch keine Kategorien im Workspace „{name}“", { name: activeWs.name })
          : t("Noch keine Kategorien");
      dom.content.innerHTML = `
        <div class="empty-state">
          <h3>${escapeHtml(heading)}</h3>
          <p>${t("Lege über den Bearbeitungsmodus ({key}) oder die {link} Kategorien und Anwendungen an.", {
            key: "<kbd>e</kbd>",
            link: `<a href="/settings" class="link-btn">${escapeHtml(t("Einstellungen"))}</a>`,
          })}</p>
          <button type="button" class="btn btn-accent btn-sm" data-empty-add-cat>${escapeHtml(t("+ Kategorie"))}</button>
        </div>
      `;
      dom.content.querySelector("[data-empty-add-cat]")?.addEventListener("click", () => {
        withEditAuth(() => openQuickCategoryModal(null));
      });
      return;
    }

    const visibleCategories = categories;

    dom.content.classList.toggle("single-pane", terminal && visibleCategories.length === 1);

    let globalIndex = 0;

    for (let catIdx = 0; catIdx < visibleCategories.length; catIdx++) {
      const cat = visibleCategories[catIdx];
      const allCatLinks = state.links.filter((l) => l.category_id === cat.id);
      const catLinks = displayLinks.filter((l) => l.category_id === cat.id);
      if (hasLocalMatches && catLinks.length === 0) continue;

      const section = document.createElement("section");
      section.className = "category-section";
      const isCollapsed = !hasLocalMatches && Boolean(state.collapsedMap[cat.id]);
      if (isCollapsed) section.classList.add("collapsed");

      const originalCatIdx = categories.findIndex((c) => c.id === cat.id);
      const catCode = String(originalCatIdx + 1).padStart(2, "0");

      const header = document.createElement("div");
      header.className = "category-header";
      header.innerHTML = terminal
        ? `
          <span class="tui-pane-title-btn">
            <span class="tui-toggle-glyph">${isCollapsed ? "+" : "−"}</span>
            <span class="tui-cat-code">[${catCode}]</span>
            <h2 class="category-title">${escapeHtml(cat.name)}</h2>
          </span>
          <span class="tui-pane-count">${catLinks.length}/${allCatLinks.length}</span>
        `
        : `
          ${cat.icon ? `<span class="category-icon">${escapeHtml(cat.icon)}</span>` : ""}
          <h2 class="category-title">${escapeHtml(cat.name)}</h2>
          <span class="category-count">${catLinks.length}</span>
          <svg class="category-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="6 9 12 15 18 9"></polyline>
          </svg>
        `;
      header.addEventListener("click", (e) => {
        if (e.target.closest(".cat-edit-actions")) return;
        state.collapsedMap[cat.id] = !state.collapsedMap[cat.id];
        section.classList.toggle("collapsed", state.collapsedMap[cat.id]);
        const glyph = header.querySelector(".tui-toggle-glyph");
        if (glyph) glyph.textContent = state.collapsedMap[cat.id] ? "+" : "−";
        saveLocalCollapsed();
      });

      const grid = document.createElement("div");
      grid.className = "links-grid";
      grid.dataset.catId = String(cat.id);

      const editMode = state.editMode;
      const dragEnabled = editMode && !filterQ;
      if (editMode) {
        section.appendChild(buildCategoryEditActions(cat, allCatLinks.length, dragEnabled));
        if (dragEnabled) bindCategoryDrop(section, cat);
        bindGridDrop(grid, cat);
      }

      for (const link of catLinks) {
        globalIndex++;
        const card = document.createElement(editMode ? "div" : "a");
        card.className = "link-card";
        card.dataset.linkId = String(link.id);
        if (indexShortcut?.link && indexShortcut.link.id === link.id) {
          card.classList.add("index-target");
        }
        if (editMode) {
          card.classList.add("is-editable");
          card.tabIndex = 0;
          card.setAttribute("role", "button");
          card.title = t("„{title}“ bearbeiten", { title: link.title });
        } else {
          card.href = link.url;
          const openNew =
            link.open_in_new_tab !== null && link.open_in_new_tab !== undefined
              ? link.open_in_new_tab
              : settings.open_links_in_new_tab;
          if (openNew) {
            card.target = "_blank";
            card.rel = "noopener noreferrer";
          }
        }
        bindCardContextMenu(card, link);

        if (terminal) {
          const idxEl = document.createElement("span");
          idxEl.className = "tui-link-idx";
          idxEl.textContent = String(globalIndex).padStart(2, "0");
          card.appendChild(idxEl);
        }

        card.appendChild(ThemeHelper.createIconElement(link));

        const meta = document.createElement("div");
        meta.className = "link-meta";

        const titleEl = document.createElement("div");
        titleEl.className = "link-title";
        titleEl.textContent = link.title;
        meta.appendChild(titleEl);

        if (link.description) {
          const descEl = document.createElement("div");
          descEl.className = "link-desc";
          descEl.textContent = link.description;
          meta.appendChild(descEl);
        }

        const hostEl = document.createElement("div");
        hostEl.className = "link-host";
        hostEl.textContent = ThemeHelper.extractHost(link.url);
        meta.appendChild(hostEl);

        card.appendChild(meta);

        if (link.healthcheck_enabled) {
          const wrap = document.createElement("span");
          wrap.className = "hc-wrap";
          const sslEl = document.createElement("span");
          sslEl.className = "hc-ssl hidden";
          const spark = document.createElement("span");
          spark.className = "hc-spark hidden";
          spark.setAttribute("aria-hidden", "true");
          const hc = document.createElement("span");
          hc.className = "hc-badge hc-pending";
          hc.dataset.hcLinkId = String(link.id);
          hc.innerHTML = `<span class="hc-dot" aria-hidden="true"></span><span class="hc-text">…</span>`;
          wrap.appendChild(sslEl);
          wrap.appendChild(spark);
          wrap.appendChild(hc);
          applyHealthBadgeState(hc, link.id);
          wrap.addEventListener("mouseenter", () => showHealthPopover(wrap, link.id));
          wrap.addEventListener("mouseleave", hideHealthPopover);
          card.appendChild(wrap);
        }

        if (editMode) {
          card.appendChild(buildLinkEditActions(link));
          bindEditableCard(card, link, cat, dragEnabled);
        }

        grid.appendChild(card);
      }

      if (editMode && catLinks.length === 0) {
        const hint = document.createElement("div");
        hint.className = "edit-empty-hint";
        hint.textContent = t("Leer – Link hierher ziehen oder „+ Link“ klicken");
        grid.appendChild(hint);
      }

      section.insertBefore(header, section.firstChild);
      section.appendChild(grid);
      dom.content.appendChild(section);
    }
  }

  function loadLocalCollapsed(categories) {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem("kubstart_collapsed") || "{}");
    } catch {
      saved = {};
    }
    const map = {};
    for (const cat of categories) {
      map[cat.id] = cat.id in saved ? saved[cat.id] : cat.collapsed;
    }
    return map;
  }

  function saveLocalCollapsed() {
    try {
      localStorage.setItem("kubstart_collapsed", JSON.stringify(state.collapsedMap));
    } catch {
      // ignore storage errors
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ==================== EIGENES CSS ====================

  function applyCustomCss(css) {
    const disabled = new URLSearchParams(window.location.search).has("nocss");
    let el = document.getElementById("kubstart-custom-css");
    const hasCss = Boolean(css && css.trim());
    if (disabled || !hasCss) {
      if (el) el.remove();
      if (disabled && hasCss) showToast(t("Eigenes CSS ist für diesen Aufruf deaktiviert (?nocss)"));
      return;
    }
    if (!el) {
      el = document.createElement("style");
      el.id = "kubstart-custom-css";
      document.head.appendChild(el);
    }
    el.textContent = css;
  }

  // ==================== DASHBOARD-MODALS ====================

  function isAnyDashModalOpen() {
    return Boolean(document.querySelector(".modal-backdrop.dash-modal:not(.hidden)"));
  }

  function openDashModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    closeContextMenu();
    hideHealthPopover();
    modal.classList.add("dash-modal");
    modal.classList.remove("hidden");
  }

  function closeDashModal(id) {
    const modal = document.getElementById(id);
    if (!modal || modal.classList.contains("hidden")) return;
    if (document.activeElement && modal.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    modal.classList.add("hidden");
    if (id === "edit-login-modal" && state.loginResolver) {
      const resolve = state.loginResolver;
      state.loginResolver = null;
      resolve(false);
    }
  }

  function closeTopDashModal() {
    const open = Array.from(document.querySelectorAll(".modal-backdrop.dash-modal:not(.hidden)"));
    const top = open[open.length - 1];
    if (top) closeDashModal(top.id);
  }

  // ==================== AUTH FÜR BEARBEITUNG ====================

  async function refreshAuthStatus() {
    try {
      state.auth = await API.getAuthStatus();
    } catch {
      // Offline: Status unverändert lassen
    }
    return state.auth;
  }

  function canEditNow() {
    return !state.auth.auth_enabled || state.auth.authenticated;
  }

  function requestLogin() {
    return new Promise((resolve) => {
      if (state.loginResolver) state.loginResolver(false);
      state.loginResolver = resolve;
      const errEl = document.getElementById("edit-login-error");
      errEl.classList.add("hidden");
      document.getElementById("edit-login-password").value = "";
      openDashModal("edit-login-modal");
      document.getElementById("edit-login-password").focus();
    });
  }

  async function ensureCanEdit() {
    await refreshAuthStatus();
    if (canEditNow()) return true;
    return requestLogin();
  }

  async function withEditAuth(fn) {
    if (await ensureCanEdit()) return fn();
    return undefined;
  }

  async function onEditLoginSubmit(e) {
    e.preventDefault();
    const input = document.getElementById("edit-login-password");
    const errEl = document.getElementById("edit-login-error");
    errEl.classList.add("hidden");
    try {
      await API.login(input.value);
      input.value = "";
      state.auth = { ...state.auth, authenticated: true };
      const resolve = state.loginResolver;
      state.loginResolver = null;
      closeDashModal("edit-login-modal");
      if (resolve) resolve(true);
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
      input.select();
    }
  }

  // ==================== DATEN NEU LADEN ====================

  async function reloadDashboardData() {
    const data = await API.getDashboard();
    state.workspaces = data.workspaces || [];
    if (!state.workspaces.some((w) => w.id === state.activeWorkspaceId)) {
      state.activeWorkspaceId = state.workspaces[0]?.id || null;
    }
    state.categories = data.categories || [];
    state.links = data.links || [];
    state.customBangs = data.custom_bangs || [];
    for (const cat of state.categories) {
      if (!(cat.id in state.collapsedMap)) state.collapsedMap[cat.id] = cat.collapsed;
    }
    render();
    refreshHealthBadgesDOM();
  }

  // ==================== KACHEL-KONTEXTMENÜ ====================

  function bindCardContextMenu(card, link) {
    card.addEventListener("contextmenu", (e) => {
      // Shift+Rechtsklick öffnet weiterhin das normale Browser-Menü
      if (e.shiftKey) return;
      e.preventDefault();
      let x = e.clientX;
      let y = e.clientY;
      if (!x && !y) {
        // Tastatur (Kontextmenü-Taste / Shift+F10): am Element ausrichten
        const rect = card.getBoundingClientRect();
        x = rect.left + 16;
        y = rect.top + rect.height / 2;
      }
      openContextMenu(link, x, y, card);
    });

    // Long-Press auf Touch-Geräten (iOS feuert kein contextmenu-Event)
    let pressTimer = null;
    let startPoint = null;
    let suppressClick = false;
    card.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length !== 1) return;
        const touch = e.touches[0];
        startPoint = { x: touch.clientX, y: touch.clientY };
        clearTimeout(pressTimer);
        pressTimer = setTimeout(() => {
          suppressClick = true;
          openContextMenu(link, startPoint.x, startPoint.y, card);
        }, 550);
      },
      { passive: true }
    );
    card.addEventListener(
      "touchmove",
      (e) => {
        if (!startPoint || !e.touches[0]) return;
        const dx = Math.abs(e.touches[0].clientX - startPoint.x);
        const dy = Math.abs(e.touches[0].clientY - startPoint.y);
        if (dx > 10 || dy > 10) clearTimeout(pressTimer);
      },
      { passive: true }
    );
    card.addEventListener("touchend", () => clearTimeout(pressTimer));
    card.addEventListener("touchcancel", () => clearTimeout(pressTimer));
    card.addEventListener(
      "click",
      (e) => {
        if (suppressClick) {
          suppressClick = false;
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true
    );
  }

  function openContextMenu(link, x, y, anchorEl) {
    const menu = dom.ctxMenu;
    if (!menu) return;
    const now = Date.now();
    // Natives contextmenu + eigener Long-Press dürfen das Menü nicht doppelt öffnen
    if (state.ctxMenu.linkId === link.id && now - state.ctxMenu.openedAt < 450 && !menu.classList.contains("hidden")) {
      return;
    }
    hideHealthPopover();
    state.ctxMenu = { linkId: link.id, openedAt: now, anchor: anchorEl || null };

    const items = [
      { icon: "↗", label: t("Öffnen"), run: () => openLinkItem(link) },
      {
        icon: "⧉",
        label: t("In neuem Tab öffnen"),
        run: () => window.open(link.url, "_blank", "noopener,noreferrer"),
      },
      { icon: "⎘", label: t("URL kopieren"), run: () => copyTextToClipboard(link.url, "URL") },
      { icon: "▦", label: t("QR-Code anzeigen"), run: () => openQrModal(link) },
      { separator: true },
      { icon: "✎", label: t("Bearbeiten…"), run: () => withEditAuth(() => openQuickLinkModal(link)) },
      {
        icon: "⚙",
        label: t("Icon & Healthcheck…"),
        run: () => {
          window.location.href = `/settings?edit_link=${encodeURIComponent(link.id)}`;
        },
      },
      { icon: "✕", label: t("Löschen…"), danger: true, run: () => withEditAuth(() => deleteLinkWithConfirm(link)) },
    ];

    menu.innerHTML = "";
    const head = document.createElement("div");
    head.className = "ctx-menu-head";
    const headTitle = document.createElement("span");
    headTitle.className = "ctx-menu-title";
    headTitle.textContent = link.title;
    const headHost = document.createElement("span");
    headHost.className = "ctx-menu-host";
    headHost.textContent = ThemeHelper.extractHost(link.url);
    head.appendChild(headTitle);
    head.appendChild(headHost);
    menu.appendChild(head);

    for (const item of items) {
      if (item.separator) {
        const sep = document.createElement("div");
        sep.className = "ctx-menu-sep";
        sep.setAttribute("role", "separator");
        menu.appendChild(sep);
        continue;
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `ctx-menu-item${item.danger ? " is-danger" : ""}`;
      btn.setAttribute("role", "menuitem");
      btn.innerHTML = `<span class="ctx-menu-icon" aria-hidden="true">${item.icon}</span><span></span>`;
      btn.lastElementChild.textContent = item.label;
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        closeContextMenu(false);
        item.run();
      });
      menu.appendChild(btn);
    }

    const foot = document.createElement("div");
    foot.className = "ctx-menu-foot";
    foot.textContent = t("Shift+Rechtsklick: Browser-Menü");
    menu.appendChild(foot);

    menu.classList.remove("hidden");
    menu.style.left = "0px";
    menu.style.top = "0px";
    const rect = menu.getBoundingClientRect();
    const margin = 8;
    const left = Math.min(Math.max(margin, x), window.innerWidth - rect.width - margin);
    const top =
      y + rect.height + margin > window.innerHeight ? Math.max(margin, y - rect.height) : y;
    menu.style.left = `${Math.max(margin, left)}px`;
    menu.style.top = `${Math.max(margin, top)}px`;
    menu.querySelector(".ctx-menu-item")?.focus({ preventScroll: true });
  }

  function closeContextMenu(restoreFocus = false) {
    const menu = dom.ctxMenu;
    if (!menu || menu.classList.contains("hidden")) return;
    menu.classList.add("hidden");
    menu.innerHTML = "";
    const anchor = state.ctxMenu.anchor;
    state.ctxMenu.linkId = null;
    state.ctxMenu.anchor = null;
    if (restoreFocus && anchor && document.body.contains(anchor)) anchor.focus({ preventScroll: true });
  }

  function onContextMenuKeydown(e) {
    const items = Array.from(dom.ctxMenu.querySelectorAll(".ctx-menu-item"));
    if (items.length === 0) return;
    const idx = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(idx + 1) % items.length].focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(idx - 1 + items.length) % items.length].focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0].focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1].focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeContextMenu(true);
    } else if (e.key === "Tab") {
      closeContextMenu(false);
    }
  }

  // ==================== QR-CODE ====================

  let qrCurrentUrl = "";

  function openQrModal(link) {
    qrCurrentUrl = link.url;
    const img = document.getElementById("qr-image");
    img.src = API.qrUrl(link.url);
    img.alt = t("QR-Code für {title}", { title: link.title });
    document.getElementById("qr-link-title").textContent = link.title;
    document.getElementById("qr-link-url").textContent = link.url;
    openDashModal("qr-modal");
    document.getElementById("qr-copy-btn").focus();
  }

  // ==================== SCHNELLBEARBEITUNG ====================

  function fillCategorySelect(select, selectedId) {
    select.innerHTML = "";
    const wsById = new Map(state.workspaces.map((w) => [w.id, w]));
    const showWs = state.workspaces.length > 1;
    const orderedWs = showWs ? state.workspaces : [null];
    for (const ws of orderedWs) {
      const cats = ws ? state.categories.filter((c) => c.workspace_id === ws.id) : state.categories;
      if (cats.length === 0) continue;
      const parent = ws ? document.createElement("optgroup") : select;
      if (ws) {
        parent.label = `${ws.icon ? `${ws.icon} ` : ""}${ws.name}`;
        select.appendChild(parent);
      }
      for (const cat of cats) {
        const opt = document.createElement("option");
        opt.value = String(cat.id);
        opt.textContent = `${cat.icon ? `${cat.icon} ` : ""}${cat.name}`;
        parent.appendChild(opt);
      }
    }
    // Kategorien ohne bekannten Workspace nicht verlieren
    if (showWs) {
      for (const cat of state.categories.filter((c) => !wsById.has(c.workspace_id))) {
        const opt = document.createElement("option");
        opt.value = String(cat.id);
        opt.textContent = cat.name;
        select.appendChild(opt);
      }
    }
    if (selectedId != null) select.value = String(selectedId);
  }

  function openQuickLinkModal(link, defaultCatId = null) {
    const isNew = !link;
    document.getElementById("quick-link-title").textContent = isNew ? t("Neuer Link") : t("Link bearbeiten");
    document.getElementById("ql-id").value = isNew ? "" : String(link.id);
    document.getElementById("ql-title").value = isNew ? "" : link.title;
    document.getElementById("ql-url").value = isNew ? "" : link.url;
    document.getElementById("ql-description").value = isNew ? "" : link.description || "";
    fillCategorySelect(
      document.getElementById("ql-category"),
      isNew ? defaultCatId ?? getActiveWorkspaceCategories()[0]?.id : link.category_id
    );
    document.getElementById("ql-favicon-row").classList.toggle("hidden", !isNew);
    const adv = document.getElementById("ql-advanced-link");
    adv.classList.toggle("hidden", isNew);
    adv.href = isNew ? "/settings" : `/settings?edit_link=${encodeURIComponent(link.id)}`;
    openDashModal("quick-link-modal");
    document.getElementById(isNew ? "ql-url" : "ql-title").focus();
  }

  async function onQuickLinkSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const id = document.getElementById("ql-id").value;
    let url = document.getElementById("ql-url").value.trim();
    const title = document.getElementById("ql-title").value.trim();
    const payload = {
      title,
      url,
      description: document.getElementById("ql-description").value.trim(),
      category_id: Number(document.getElementById("ql-category").value),
    };
    if (submitBtn) submitBtn.disabled = true;
    try {
      if (id) {
        await API.updateLink(id, payload);
        showToast(t("Link aktualisiert"));
      } else {
        payload.icon_type = "initials";
        payload.icon_value = "";
        if (document.getElementById("ql-fetch-favicon").checked) {
          try {
            const res = await API.fetchFavicon(url);
            payload.icon_type = "upload";
            payload.icon_value = res.filename;
          } catch {
            // Kein Favicon gefunden: Initialen-Badge verwenden
          }
        }
        await API.createLink(payload);
        showToast(t("Link „{title}“ erstellt", { title }));
      }
      closeDashModal("quick-link-modal");
      await reloadDashboardData();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  function openQuickCategoryModal(cat) {
    document.getElementById("quick-cat-title").textContent = cat ? t("Kategorie bearbeiten") : t("Neue Kategorie");
    document.getElementById("qc-id").value = cat ? String(cat.id) : "";
    document.getElementById("qc-name").value = cat ? cat.name : "";
    document.getElementById("qc-icon").value = cat ? cat.icon || "" : "";
    openDashModal("quick-cat-modal");
    document.getElementById("qc-name").focus();
  }

  async function onQuickCategorySubmit(e) {
    e.preventDefault();
    const id = document.getElementById("qc-id").value;
    const payload = {
      name: document.getElementById("qc-name").value.trim(),
      icon: document.getElementById("qc-icon").value.trim(),
    };
    try {
      if (id) {
        await API.updateCategory(id, payload);
        showToast(t("Kategorie aktualisiert"));
      } else {
        const ws = getActiveWorkspace();
        await API.createCategory({ ...payload, workspace_id: ws ? ws.id : undefined });
        showToast(t("Kategorie erstellt"));
      }
      closeDashModal("quick-cat-modal");
      await reloadDashboardData();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function deleteLinkWithConfirm(link) {
    if (!confirm(t("Link „{title}“ wirklich löschen?", { title: link.title }))) return;
    try {
      await API.deleteLink(link.id);
      showToast(t("Link gelöscht"));
      await reloadDashboardData();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function deleteCategoryWithConfirm(cat) {
    const count = state.links.filter((l) => l.category_id === cat.id).length;
    const msg =
      count > 0
        ? t("Kategorie „{name}“ und alle {count} enthaltenen Links wirklich löschen?", { name: cat.name, count })
        : t("Kategorie „{name}“ wirklich löschen?", { name: cat.name });
    if (!confirm(msg)) return;
    try {
      await API.deleteCategory(cat.id);
      showToast(t("Kategorie gelöscht"));
      await reloadDashboardData();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // ==================== BEARBEITUNGSMODUS ====================

  async function toggleEditMode(force) {
    const next = typeof force === "boolean" ? force : !state.editMode;
    if (next === state.editMode) return;
    if (next && !(await ensureCanEdit())) return;
    state.editMode = next;
    document.body.classList.toggle("edit-mode", next);
    dom.editModeBtn?.setAttribute("aria-pressed", String(next));
    dom.editModeBtn?.classList.toggle("active", next);
    dom.editModeBar?.classList.toggle("hidden", !next);
    closeContextMenu();
    hideHealthPopover();
    render();
    if (next) showToast(t("Bearbeitungsmodus aktiv – Esc oder „Fertig“ beendet ihn"));
  }

  function makeIconButton(glyph, label, onClick, extraClass = "") {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `edit-icon-btn${extraClass ? ` ${extraClass}` : ""}`;
    btn.textContent = glyph;
    btn.title = label;
    btn.setAttribute("aria-label", label);
    btn.draggable = false;
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    });
    return btn;
  }

  function buildLinkEditActions(link) {
    const wrap = document.createElement("span");
    wrap.className = "edit-tile-actions";
    wrap.appendChild(makeIconButton("✎", t("Bearbeiten"), () => openQuickLinkModal(link)));
    wrap.appendChild(makeIconButton("✕", t("Löschen"), () => deleteLinkWithConfirm(link), "is-danger"));
    return wrap;
  }

  function buildCategoryEditActions(cat, linkCount, dragEnabled) {
    const bar = document.createElement("div");
    bar.className = "cat-edit-actions";

    const left = document.createElement("span");
    left.className = "cat-edit-left";
    if (dragEnabled) {
      const handle = document.createElement("span");
      handle.className = "cat-drag-handle";
      handle.textContent = "⠿";
      handle.title = t("Kategorie verschieben");
      left.appendChild(handle);
    }
    const label = document.createElement("span");
    label.className = "cat-edit-label";
    label.textContent = tn(linkCount, "{n} Link", "{n} Links");
    left.appendChild(label);
    bar.appendChild(left);

    const right = document.createElement("span");
    right.className = "cat-edit-buttons";
    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "btn btn-ghost btn-sm";
    addBtn.textContent = t("+ Link");
    addBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openQuickLinkModal(null, cat.id);
    });
    right.appendChild(addBtn);
    right.appendChild(makeIconButton("✎", t("Kategorie bearbeiten"), () => openQuickCategoryModal(cat)));
    right.appendChild(
      makeIconButton("✕", t("Kategorie löschen"), () => deleteCategoryWithConfirm(cat), "is-danger")
    );
    bar.appendChild(right);
    return bar;
  }

  function clearDragMarkers() {
    document
      .querySelectorAll(".drop-before, .drop-target, .dragging")
      .forEach((el) => el.classList.remove("drop-before", "drop-target", "dragging"));
  }

  function bindEditableCard(card, link, cat, dragEnabled) {
    card.addEventListener("click", (e) => {
      e.preventDefault();
      openQuickLinkModal(link);
    });
    card.addEventListener("keydown", (e) => {
      if (e.target !== card) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openQuickLinkModal(link);
      } else if (e.key === "Delete") {
        e.preventDefault();
        deleteLinkWithConfirm(link);
      }
    });
    if (!dragEnabled) return;

    card.draggable = true;
    card.addEventListener("dragstart", (e) => {
      state.drag = { type: "link", id: link.id };
      card.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
      try {
        e.dataTransfer.setData("text/plain", String(link.id));
      } catch {
        // manche Browser erlauben setData nur eingeschränkt
      }
      hideHealthPopover();
    });
    card.addEventListener("dragend", () => {
      state.drag = { type: null, id: null };
      clearDragMarkers();
    });
    card.addEventListener("dragover", (e) => {
      if (state.drag.type !== "link" || state.drag.id === link.id) return;
      e.preventDefault();
      e.stopPropagation();
      card.classList.add("drop-before");
    });
    card.addEventListener("dragleave", () => card.classList.remove("drop-before"));
    card.addEventListener("drop", async (e) => {
      if (state.drag.type !== "link" || state.drag.id === link.id) return;
      e.preventDefault();
      e.stopPropagation();
      const movingId = state.drag.id;
      clearDragMarkers();
      await moveLinkTo(movingId, cat.id, link.id);
    });
  }

  function bindGridDrop(grid, cat) {
    grid.addEventListener("dragover", (e) => {
      if (state.drag.type !== "link") return;
      e.preventDefault();
      grid.classList.add("drop-target");
    });
    grid.addEventListener("dragleave", (e) => {
      if (!grid.contains(e.relatedTarget)) grid.classList.remove("drop-target");
    });
    grid.addEventListener("drop", async (e) => {
      if (state.drag.type !== "link") return;
      e.preventDefault();
      const movingId = state.drag.id;
      clearDragMarkers();
      await moveLinkTo(movingId, cat.id, null);
    });
  }

  function bindCategoryDrop(section, cat) {
    const handleArea = section.querySelector(".cat-edit-actions");
    if (handleArea) {
      handleArea.draggable = true;
      handleArea.addEventListener("dragstart", (e) => {
        if (e.target.closest("button")) {
          e.preventDefault();
          return;
        }
        state.drag = { type: "category", id: cat.id };
        section.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        try {
          e.dataTransfer.setData("text/plain", `category:${cat.id}`);
        } catch {
          // ignore
        }
      });
      handleArea.addEventListener("dragend", () => {
        state.drag = { type: null, id: null };
        clearDragMarkers();
      });
    }
    section.addEventListener("dragover", (e) => {
      if (state.drag.type !== "category" || state.drag.id === cat.id) return;
      e.preventDefault();
      section.classList.add("drop-before");
    });
    section.addEventListener("dragleave", (e) => {
      if (!section.contains(e.relatedTarget)) section.classList.remove("drop-before");
    });
    section.addEventListener("drop", async (e) => {
      if (state.drag.type !== "category" || state.drag.id === cat.id) return;
      e.preventDefault();
      const movingId = state.drag.id;
      clearDragMarkers();
      await moveCategoryBefore(movingId, cat.id);
    });
  }

  async function moveCategoryBefore(sourceId, targetId) {
    const ids = state.categories.map((c) => c.id);
    const fromIdx = ids.indexOf(sourceId);
    if (fromIdx === -1) return;
    ids.splice(fromIdx, 1);
    const toIdx = ids.indexOf(targetId);
    if (toIdx === -1) return;
    ids.splice(toIdx, 0, sourceId);
    try {
      await API.reorderCategories(ids);
      await reloadDashboardData();
      showToast(t("Kategorienreihenfolge gespeichert"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function moveLinkTo(sourceLinkId, targetCatId, beforeLinkId) {
    const moving = state.links.find((l) => l.id === sourceLinkId);
    if (!moving) return;
    const affectedCats = new Set([moving.category_id, targetCatId]);
    const payload = [];
    for (const catId of affectedCats) {
      const list = state.links.filter((l) => l.category_id === catId && l.id !== sourceLinkId);
      if (catId === targetCatId) {
        const idx = beforeLinkId !== null ? list.findIndex((l) => l.id === beforeLinkId) : -1;
        const moved = { ...moving, category_id: targetCatId };
        if (idx >= 0) list.splice(idx, 0, moved);
        else list.push(moved);
      }
      list.forEach((item, pos) => payload.push({ id: item.id, category_id: catId, position: pos }));
    }
    try {
      await API.reorderLinks(payload);
      await reloadDashboardData();
      showToast(t("Reihenfolge gespeichert"));
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function bindDashboardEditEvents() {
    document.querySelectorAll(".modal-backdrop[data-dash-modal], #qr-modal, #quick-link-modal, #quick-cat-modal, #edit-login-modal").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeDashModal(backdrop.id);
      });
    });
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeDashModal(btn.dataset.closeModal));
    });

    dom.editModeBtn?.addEventListener("click", () => toggleEditMode());
    document.getElementById("edit-mode-done-btn")?.addEventListener("click", () => toggleEditMode(false));
    document.getElementById("edit-add-category-btn")?.addEventListener("click", () => openQuickCategoryModal(null));
    document.getElementById("quick-link-form")?.addEventListener("submit", onQuickLinkSubmit);
    document.getElementById("quick-cat-form")?.addEventListener("submit", onQuickCategorySubmit);
    document.getElementById("edit-login-form")?.addEventListener("submit", onEditLoginSubmit);
    document.getElementById("qr-copy-btn")?.addEventListener("click", () => {
      if (qrCurrentUrl) copyTextToClipboard(qrCurrentUrl, "URL");
    });

    dom.ctxMenu?.addEventListener("keydown", onContextMenuKeydown);
    document.addEventListener("mousedown", (e) => {
      if (dom.ctxMenu && !dom.ctxMenu.classList.contains("hidden") && !dom.ctxMenu.contains(e.target)) {
        closeContextMenu(false);
      }
    });
    window.addEventListener("resize", () => closeContextMenu(false));
    window.addEventListener("scroll", () => closeContextMenu(false), { passive: true });
    window.addEventListener("blur", () => closeContextMenu(false));
  }

  function bindEvents() {
    dom.searchInput.addEventListener("input", (e) => {
      cancelBootPlaceholder();
      state.query = e.target.value;
      state.autocomplete.dismissedFor = null;
      render();
      updateHudCaret(true);
    });

    dom.searchInput.addEventListener("focus", () => updateHudCaret(true));
    dom.searchInput.addEventListener("blur", () => updateHudCaret(false));
    dom.searchInput.addEventListener("click", () => updateHudCaret(true));
    dom.searchInput.addEventListener("keyup", () => updateHudCaret(true));
    dom.searchInput.addEventListener("select", () => updateHudCaret(false));
    dom.searchInput.addEventListener("scroll", () => updateHudCaret(false));

    dom.searchClear.addEventListener("click", () => {
      state.query = "";
      state.autocomplete.dismissedFor = null;
      dom.searchInput.value = "";
      closeAutocomplete(false);
      dom.searchInput.focus();
      render();
    });

    dom.searchInput.addEventListener("keydown", (e) => {
      const ac = state.autocomplete;

      if (ac.open && ac.items.length > 0) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          ac.selectedIndex = (ac.selectedIndex + 1) % ac.items.length;
          syncAutocompleteHighlight();
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          ac.selectedIndex = (ac.selectedIndex - 1 + ac.items.length) % ac.items.length;
          syncAutocompleteHighlight();
          return;
        }
        if (e.key === "Tab") {
          e.preventDefault();
          applyAutocompleteItem(ac.items[ac.selectedIndex], { allowExecuteInstant: false });
          return;
        }
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          applyAutocompleteItem(ac.items[ac.selectedIndex], { allowExecuteInstant: true });
          return;
        }
        if (e.key === "Enter" && e.shiftKey) {
          e.preventDefault();
          const chosen = ac.items[ac.selectedIndex];
          closeAutocomplete(false);
          executeBangCommand(chosen, "");
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          closeAutocomplete(true);
          render();
          return;
        }
      }

      if (e.key === "Tab" && state.query.trimStart().startsWith("=")) {
        e.preventDefault();
        if (state.calc.result?.regenerable) {
          evaluateCalc(true);
          render();
        }
        return;
      }

      if (e.key === "Tab" && state.query.trim()) {
        e.preventDefault();
        const providers = getProviderList();
        if (providers.length > 0) {
          const parsed = parseSearchInput(state.query);
          const currentIdx = providers.indexOf(parsed.engine);
          const step = e.shiftKey ? -1 : 1;
          const nextIdx =
            currentIdx >= 0
              ? (currentIdx + step + providers.length) % providers.length
              : 0;
          state.activeEngine = providers[nextIdx];
          if (parsed.viaBang) {
            state.query = parsed.query;
            dom.searchInput.value = parsed.query;
          }
          render();
        }
        return;
      }

      if (e.key === "Escape") {
        state.query = "";
        state.autocomplete.dismissedFor = null;
        dom.searchInput.value = "";
        closeAutocomplete(false);
        dom.searchInput.blur();
        render();
      } else if (e.key === "Enter" && e.shiftKey) {
        e.preventDefault();
        if (state.query.trimStart().startsWith("=")) {
          if (state.calc.result?.mode === "result" && state.calc.result.copyValue) {
            copyTextToClipboard(state.calc.result.copyValue);
          }
          return;
        }
        const parsed = parseSearchInput(state.query);
        if (parsed.command) {
          executeBangCommand(parsed.command, parsed.query);
        } else if (parsed.query) {
          openSearchProvider(parsed.engine, parsed.query);
        }
      } else if (["ArrowLeft", "ArrowRight", "Home", "End", "Backspace", "Delete"].includes(e.key)) {
        requestAnimationFrame(() => updateHudCaret(true));
      }
    });

    document.addEventListener("click", (e) => {
      if (state.autocomplete.open && !dom.searchSection.contains(e.target)) {
        closeAutocomplete(true);
        render();
      }
    });

    dom.searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const raw = state.query.trim();
      if (!raw) return;

      if (raw.startsWith("=")) {
        if (state.calc.result?.mode === "result" && state.calc.result.copyValue) {
          copyTextToClipboard(state.calc.result.copyValue);
        }
        return;
      }

      const idxMatch = parseIndexShortcut(state.query);
      if (idxMatch) {
        if (idxMatch.link) {
          openLinkItem(idxMatch.link);
          state.query = "";
          dom.searchInput.value = "";
          render();
        } else {
          showToast(t("Kein Dienst unter Index #{idx}", { idx: String(idxMatch.index).padStart(2, "0") }), "error");
        }
        return;
      }

      if (state.autocomplete.open && state.autocomplete.items.length > 0) {
        applyAutocompleteItem(state.autocomplete.items[state.autocomplete.selectedIndex], {
          allowExecuteInstant: true,
        });
        return;
      }

      const parsed = parseSearchInput(state.query);
      if (parsed.command) {
        executeBangCommand(parsed.command, parsed.query);
        return;
      }
      if (isAiEngine(parsed.engine)) {
        openSearchProvider(parsed.engine, parsed.query);
        return;
      }

      const matches = getFilteredLinks(parsed.query);
      if (matches.length > 0 && document.activeElement === dom.searchInput) {
        openLinkItem(matches[0]);
      } else {
        openSearchProvider(parsed.engine, parsed.query);
      }
    });

    dom.webSearchBtn.addEventListener("click", (e) => {
      e.preventDefault();
      const raw = state.query.trim();
      if (!raw) return;
      if (raw.startsWith("=")) {
        if (state.calc.result?.mode === "result" && state.calc.result.copyValue) {
          copyTextToClipboard(state.calc.result.copyValue);
        }
        return;
      }
      const idxMatch = parseIndexShortcut(state.query);
      if (idxMatch) {
        if (idxMatch.link) {
          openLinkItem(idxMatch.link);
          state.query = "";
          dom.searchInput.value = "";
          render();
        }
        return;
      }
      const parsed = parseSearchInput(state.query);
      if (parsed.command) {
        executeBangCommand(parsed.command, parsed.query);
      } else {
        openSearchProvider(parsed.engine, parsed.query);
      }
    });

    // Scratchpad-Buttons & Events
    document.getElementById("scratchpad-header-btn")?.addEventListener("click", openScratchpad);
    document.getElementById("hud-scratchpad-btn")?.addEventListener("click", openScratchpad);
    document.getElementById("scratchpad-close-btn")?.addEventListener("click", closeScratchpad);
    dom.scratchpadModal?.addEventListener("click", (e) => {
      if (e.target === dom.scratchpadModal) closeScratchpad();
    });
    dom.scratchpadTextarea?.addEventListener("input", () => {
      state.scratchpad.dirty = true;
      scheduleScratchpadSave();
    });
    dom.scratchpadTextarea?.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeScratchpad();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        flushScratchpadSave(true);
      }
    });
    document.getElementById("scratchpad-save-btn")?.addEventListener("click", () => {
      flushScratchpadSave(true);
    });
    document.getElementById("scratchpad-copy-btn")?.addEventListener("click", () => {
      const val = dom.scratchpadTextarea?.value || "";
      if (!val.trim()) {
        showToast(t("Scratchpad ist leer"), "error");
        return;
      }
      copyTextToClipboard(val, t("Scratchpad"));
    });
    document.getElementById("scratchpad-ts-btn")?.addEventListener("click", () => {
      const d = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      const stamp = `[${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}] `;
      insertAtScratchpadCursor(stamp);
    });
    document.getElementById("scratchpad-check-btn")?.addEventListener("click", () => {
      const ta = dom.scratchpadTextarea;
      const prefix = ta && ta.value.length > 0 && !ta.value.endsWith("\n") ? "\n- [ ] " : "- [ ] ";
      insertAtScratchpadCursor(prefix);
    });
    document.getElementById("scratchpad-clear-btn")?.addEventListener("click", () => {
      if (!dom.scratchpadTextarea || !dom.scratchpadTextarea.value) return;
      if (!confirm(t("Scratchpad-Inhalt wirklich komplett leeren?"))) return;
      dom.scratchpadTextarea.value = "";
      state.scratchpad.dirty = true;
      flushScratchpadSave(true);
      dom.scratchpadTextarea.focus();
    });

    window.addEventListener("scroll", hideHealthPopover, { passive: true });
    bindDashboardEditEvents();

    // Globale Tastatur-Shortcuts: Alt+1..9 Direktstart, Shift+1..9 Workspaces, n Scratchpad, / Suche, = Rechner
    document.addEventListener("keydown", (e) => {
      if (state.scratchpad.open) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeScratchpad();
        }
        return;
      }

      if (isAnyDashModalOpen()) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeTopDashModal();
        }
        return;
      }

      if (dom.ctxMenu && !dom.ctxMenu.classList.contains("hidden")) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeContextMenu(true);
        }
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && /^Digit[1-9]$/.test(e.code)) {
        const idx = parseInt(e.code.slice(5), 10);
        const target = getOrderedLinks()[idx - 1];
        if (target) {
          e.preventDefault();
          openLinkItem(target);
          showToast(t("Öffne [{idx}] {title}", { idx: String(idx).padStart(2, "0"), title: target.title }));
        }
        return;
      }

      const tag = document.activeElement?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !typing && /^Digit[1-9]$/.test(e.code)) {
        const idx = parseInt(e.code.slice(5), 10) - 1;
        const ws = state.workspaces[idx];
        if (ws) {
          e.preventDefault();
          switchWorkspace(ws.id, true);
        }
        return;
      }

      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        openScratchpad();
        return;
      }

      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === "e") {
        e.preventDefault();
        toggleEditMode();
        return;
      }

      if (!typing && e.key === "Escape" && state.editMode) {
        e.preventDefault();
        toggleEditMode(false);
        return;
      }

      if (!state.settings?.search_enabled) return;
      if ((e.key === "/" && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        dom.searchInput.focus();
        dom.searchInput.select();
      } else if (e.key === "=" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        cancelBootPlaceholder();
        state.query = "= ";
        dom.searchInput.value = "= ";
        dom.searchInput.focus();
        dom.searchInput.setSelectionRange(2, 2);
        render();
        updateHudCaret(true);
      }
    });

    // System-Theme live aktualisieren
    window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
      if (state.settings?.theme === "system") {
        ThemeHelper.applySettings(state.settings);
      }
    });
  }

  async function init() {
    bindEvents();
    try {
      const data = await API.getDashboard();
      if (I18N.syncSetting(data.settings.language)) return;
      applyCustomCss(data.settings.custom_css);
      refreshAuthStatus();
      state.settings = data.settings;
      state.activeEngine = data.settings.search_engine || "duckduckgo";
      state.workspaces = data.workspaces || [];
      let savedWsId = null;
      try {
        savedWsId = Number(localStorage.getItem("kubstart_active_workspace"));
      } catch {
        savedWsId = null;
      }
      const validSaved = state.workspaces.find((w) => w.id === savedWsId);
      state.activeWorkspaceId = validSaved
        ? validSaved.id
        : state.workspaces[0]?.id || null;
      state.categories = data.categories;
      state.links = data.links;
      state.customBangs = data.custom_bangs || [];
      state.collapsedMap = loadLocalCollapsed(data.categories);

      const rawTitle = (data.settings.site_title || "").trim();
      const isDefaultBrandTitle =
        !rawTitle || ["kubstart", "kubware", "kub//ware"].includes(rawTitle.toLowerCase());
      document.title = rawTitle || "KubWare";
      dom.title.textContent = rawTitle || "KubStart";
      dom.title.classList.toggle("hidden", isDefaultBrandTitle);
      dom.subtitle.textContent = data.settings.site_subtitle || "";
      dom.subtitle.classList.toggle("hidden", !data.settings.site_subtitle);
      if (dom.hudEyebrowSub) {
        dom.hudEyebrowSub.textContent = (data.settings.site_subtitle || "HOMELAB DECK").toUpperCase();
      }

      ThemeHelper.applySettings(data.settings);

      dom.searchSection.classList.toggle("hidden", !data.settings.search_enabled);
      dom.clockWidget.classList.toggle("hidden", !data.settings.show_clock);
      if (data.settings.show_clock) {
        updateClock();
        setInterval(updateClock, 15000);
      }

      render();
      if (data.settings.search_enabled) {
        const initialPlaceholder = dom.searchInput.placeholder;
        dom.searchInput.focus({ preventScroll: true });
        updateHudCaret(true);
        startBootPlaceholderAnimation(initialPlaceholder);
      }
      if (state.links.some((l) => l.healthcheck_enabled)) {
        pollHealthchecks();
        setInterval(() => {
          if (!document.hidden) pollHealthchecks();
        }, 30000);
      }
      if (hasAnyWidgetEnabled()) {
        loadWidgets(false);
        setInterval(() => {
          if (!document.hidden) loadWidgets(false);
        }, 10 * 60 * 1000);
      }
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
          if (state.links.some((l) => l.healthcheck_enabled)) pollHealthchecks();
          if (hasAnyWidgetEnabled()) loadWidgets(false);
        }
      });
    } catch (err) {
      dom.content.innerHTML = `<div class="empty-state">${escapeHtml(t("Fehler beim Laden: {msg}", { msg: err.message }))}</div>`;
    }
  }

  init();
})();
