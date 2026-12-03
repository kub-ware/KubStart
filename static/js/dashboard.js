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
      label: "ChatGPT",
      desc: "Prompt direkt an ChatGPT senden",
      category: "KI",
      color: "#10a37f",
      engine: "chatgpt",
    },
    {
      cmd: "!claude",
      aliases: ["!c", "@claude"],
      label: "Claude",
      desc: "Prompt direkt an Claude senden",
      category: "KI",
      color: "#d97757",
      engine: "claude",
    },
    {
      cmd: "!gemini",
      aliases: ["!g", "@gemini"],
      label: "Gemini",
      desc: "Prompt an Gemini senden (+ Zwischenablage)",
      category: "KI",
      color: "#4e8df5",
      engine: "gemini",
    },
    {
      cmd: "!agy",
      aliases: ["!ag", "!antigravity", "@agy", "@antigravity"],
      label: "Antigravity",
      desc: "Antigravity Web-App öffnen (+ Zwischenablage)",
      category: "KI",
      color: "#6366f1",
      engine: "antigravity",
    },
    // Websuche
    {
      cmd: "!w",
      aliases: ["!web"],
      label: "Websuche",
      desc: "Mit deiner Standard-Suchmaschine suchen",
      category: "Suche",
      color: "#3b82f6",
      engine: "default_web",
    },
    {
      cmd: "!ddg",
      aliases: ["!duckduckgo"],
      label: "DuckDuckGo",
      desc: "Mit DuckDuckGo suchen",
      category: "Suche",
      color: "#de5833",
      engine: "duckduckgo",
    },
    {
      cmd: "!google",
      aliases: ["!gg"],
      label: "Google",
      desc: "Mit Google suchen",
      category: "Suche",
      color: "#4285f4",
      engine: "google",
    },
    {
      cmd: "!sp",
      aliases: ["!startpage"],
      label: "Startpage",
      desc: "Mit Startpage suchen",
      category: "Suche",
      color: "#6573ff",
      engine: "startpage",
    },
    {
      cmd: "!brave",
      aliases: [],
      label: "Brave Search",
      desc: "Mit Brave Search suchen",
      category: "Suche",
      color: "#fb542b",
      engine: "brave",
    },
    {
      cmd: "!kagi",
      aliases: [],
      label: "Kagi",
      desc: "Mit Kagi suchen",
      category: "Suche",
      color: "#ffb319",
      engine: "kagi",
    },
    // Dev, Wissen & Medien
    {
      cmd: "!gh",
      aliases: ["!github"],
      label: "GitHub",
      desc: "Repositories & Code auf GitHub suchen",
      category: "Dev",
      color: "#94a3b8",
      url: "https://github.com/search?q={query}",
      homeUrl: "https://github.com/",
    },
    {
      cmd: "!docker",
      aliases: ["!dh"],
      label: "Docker Hub",
      desc: "Container-Images auf Docker Hub suchen",
      category: "Dev",
      color: "#0db7ed",
      url: "https://hub.docker.com/search?q={query}",
      homeUrl: "https://hub.docker.com/",
    },
    {
      cmd: "!mdn",
      aliases: [],
      label: "MDN Web Docs",
      desc: "Web-Dokumentation auf MDN suchen",
      category: "Dev",
      color: "#83d0f2",
      url: "https://developer.mozilla.org/en-US/search?q={query}",
      homeUrl: "https://developer.mozilla.org/",
    },
    {
      cmd: "!yt",
      aliases: ["!youtube"],
      label: "YouTube",
      desc: "Videos auf YouTube suchen",
      category: "Medien",
      color: "#ff0000",
      url: "https://www.youtube.com/results?search_query={query}",
      homeUrl: "https://www.youtube.com/",
    },
    {
      cmd: "!wiki",
      aliases: ["!wde"],
      label: "Wikipedia",
      desc: "Artikel in der deutschen Wikipedia suchen",
      category: "Wissen",
      color: "#cbd5e1",
      url: "https://de.wikipedia.org/w/index.php?search={query}",
      homeUrl: "https://de.wikipedia.org/",
    },
    {
      cmd: "!reddit",
      aliases: ["!r"],
      label: "Reddit",
      desc: "Beiträge auf Reddit durchsuchen",
      category: "Wissen",
      color: "#ff4500",
      url: "https://www.reddit.com/search/?q={query}",
      homeUrl: "https://www.reddit.com/",
    },
    {
      cmd: "!maps",
      aliases: [],
      label: "Google Maps",
      desc: "Orte & Routen auf Google Maps suchen",
      category: "Suche",
      color: "#34a853",
      url: "https://www.google.com/maps/search/{query}",
      homeUrl: "https://www.google.com/maps",
    },
    {
      cmd: "!icons",
      aliases: ["!selfhst"],
      label: "selfh.st Icons",
      desc: "selfh.st/icons Übersicht im Browser öffnen",
      category: "Homelab",
      color: "#ec4899",
      url: "https://selfh.st/icons/",
      homeUrl: "https://selfh.st/icons/",
    },
    // Interne KubStart-Aktionen
    {
      cmd: "!settings",
      aliases: ["!config", "!einstellungen"],
      label: "Einstellungen",
      desc: "KubStart-Einstellungen öffnen",
      category: "Aktion",
      color: "#38bdf8",
      action: "settings",
    },
    {
      cmd: "!expand",
      aliases: ["!aufklappen"],
      label: "Alle aufklappen",
      desc: "Alle Kategorien im Dashboard aufklappen",
      category: "Aktion",
      color: "#10b981",
      action: "expand_all",
    },
    {
      cmd: "!collapse",
      aliases: ["!zuklappen"],
      label: "Alle einklappen",
      desc: "Alle Kategorien im Dashboard einklappen",
      category: "Aktion",
      color: "#f59e0b",
      action: "collapse_all",
    },
  ];

  let state = {
    settings: null,
    categories: [],
    links: [],
    customBangs: [],
    healthchecks: {},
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
    content: document.getElementById("dashboard-content"),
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
        desc: b.description || `Eigener Befehl (${b.label})`,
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

  function getOrderedLinks() {
    const ordered = [];
    for (const cat of state.categories) {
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
    if (id === "custom") return "Websuche";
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
      showToast(`Prompt in Zwischenablage kopiert – in ${meta.name} ggf. mit Strg+V einfügen`);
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
      showToast("Alle Kategorien aufgeklappt");
      return;
    }
    if (action === "collapse_all") {
      for (const cat of state.categories) {
        state.collapsedMap[cat.id] = true;
      }
      saveLocalCollapsed();
      render();
      showToast("Alle Kategorien eingeklappt");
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
      <span>${ac.items.length} ${ac.items.length === 1 ? "Befehl" : "Befehle"}</span>
      <span>↑↓ Auswählen · Tab / Enter Übernehmen · Esc Schließen</span>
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
        ? `${label} fragen (Kürzel: ${shortcut})`
        : `Anwendungen filtern & mit ${label} suchen`;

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
    dom.clockTime.textContent = now.toLocaleTimeString("de-DE", {
      hour: "2-digit",
      minute: "2-digit",
    });
    dom.clockDate.textContent = now.toLocaleDateString("de-DE", {
      weekday: "short",
      day: "2-digit",
      month: "long",
    });
  }

  function getFilteredLinks(filterQuery) {
    const q = (filterQuery ?? state.query).trim().toLowerCase();
    if (!q) return state.links;

    const catById = new Map(state.categories.map((c) => [c.id, c.name.toLowerCase()]));
    return state.links.filter((link) => {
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
    dom.hudBootPlaceholder.innerHTML = `<span class="hud-boot-prefix">sys.ready //</span> lade prompt…`;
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

  function applyHealthBadgeState(el, linkId) {
    const statusObj = state.healthchecks[String(linkId)];
    el.classList.remove("hc-up", "hc-down", "hc-pending");
    const dot = el.querySelector(".hc-dot");
    const text = el.querySelector(".hc-text");

    if (!statusObj) {
      el.classList.add("hc-pending");
      if (text) text.textContent = "…";
      el.title = "Healthcheck läuft…";
      return;
    }

    const timeStr = statusObj.checked_at
      ? new Date(statusObj.checked_at).toLocaleTimeString("de-DE", {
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
      const parts = ["Online"];
      if (statusObj.latency_ms != null) parts.push(`${statusObj.latency_ms} ms`);
      if (statusObj.status_code != null) parts.push(`HTTP ${statusObj.status_code}`);
      if (timeStr) parts.push(`Geprüft ${timeStr}`);
      el.title = parts.join(" · ");
    } else {
      el.classList.add("hc-down");
      if (text) text.textContent = "DOWN";
      const parts = ["Nicht erreichbar"];
      if (statusObj.status_code != null) parts.push(`HTTP ${statusObj.status_code}`);
      if (timeStr) parts.push(`Geprüft ${timeStr}`);
      el.title = parts.join(" · ");
    }
    if (dot) dot.setAttribute("aria-hidden", "true");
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
    const msg = label ? `${label} kopiert: ${preview}` : `Kopiert: ${preview}`;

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
      showToast("Kopieren fehlgeschlagen", "error");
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
        <span>100 % lokal im Browser · Klick übernimmt Beispiel</span>
        <span>Enter Kopieren · Esc Schließen</span>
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
    badge.textContent = calcRes.category || "RECHNER";
    head.appendChild(badge);

    if (calcRes.mode === "result") {
      const actions = document.createElement("div");
      actions.className = "calc-head-actions";
      if (calcRes.regenerable) {
        const regenBtn = document.createElement("button");
        regenBtn.type = "button";
        regenBtn.className = "btn btn-ghost btn-sm";
        regenBtn.textContent = "↻ Neu";
        regenBtn.title = "Neuen Wert generieren (Tab)";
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
      copyBtn.textContent = "Kopieren";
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
    primaryBtn.title = "Klicken zum Kopieren";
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
        chip.title = `${d.label} kopieren`;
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
      <span>${calcRes.regenerable ? "Tab / ↻ Neu generieren · Enter kopiert" : "Enter kopiert Hauptergebnis · Klick auf Chips kopiert Einzelwert"}</span>
      <span>Esc Schließen</span>
    `;
    panel.appendChild(footer);
  }

  function render() {
    const { settings, categories } = state;
    if (!settings) return;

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
      dom.hudActiveCount.textContent = `${state.links.length} ACTIVE`;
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
      } else {
        dom.hudStatusRight.textContent = `READY`;
      }
    }

    const hasLocalMatches = Boolean(filterQ) && filtered.length > 0;
    const displayLinks = hasLocalMatches ? filtered : state.links;

    renderSearchProviders(parsed.engine);
    updateAutocomplete();
    renderCalcPanel(calcRes);
    updateHudCaret(false);

    const placeholderText = aiMode
      ? `${engineLabel} fragen… (Taste /)`
      : "Anwendungen filtern, #01 direkt öffnen, = rechnen oder ! für Befehle…";
    if (!bootAnimActive) {
      dom.searchInput.placeholder = placeholderText;
    }

    dom.searchClear.classList.toggle("hidden", !rawQ);
    const showActionBtn = isCalcMode ? calcRes.mode === "result" : Boolean(rawQ);
    dom.webSearchBtn.classList.toggle("hidden", !showActionBtn);
    if (isCalcMode) {
      dom.webSearchBtn.textContent = terminal ? "COPY ↵" : "Kopieren";
    } else if (indexShortcut) {
      dom.webSearchBtn.textContent = indexShortcut.link
        ? terminal
          ? `OPEN #${String(indexShortcut.index).padStart(2, "0")} ↵`
          : `${indexShortcut.link.title} öffnen`
        : "Unbekannt";
    } else if (parsed.command?.action) {
      dom.webSearchBtn.textContent = parsed.command.label;
    } else if (parsed.command && parsed.command.url && !parsed.command.url.includes("{query}")) {
      dom.webSearchBtn.textContent = `${parsed.command.label} öffnen`;
    } else if (aiMode) {
      dom.webSearchBtn.textContent = terminal ? `${engineLabel.toUpperCase()} ↵` : `${engineLabel} fragen`;
    } else {
      dom.webSearchBtn.textContent = terminal ? `RUN ↵` : `Mit ${engineLabel} suchen`;
    }

    if (rawQ) {
      dom.searchHint.classList.remove("hidden");
      if (isCalcMode) {
        dom.searchHint.textContent =
          calcRes.mode === "result"
            ? `Enter kopiert „${calcRes.copyValue}“${calcRes.regenerable ? " · Tab generiert neu" : ""}`
            : calcRes.mode === "help"
            ? "Ausdruck eingeben oder Beispiel anklicken (100 % lokal)"
            : "Inline-Rechner & Dev-Utilities aktiv";
      } else if (indexShortcut) {
        dom.searchHint.textContent = indexShortcut.link
          ? `Enter öffnet #${String(indexShortcut.index).padStart(2, "0")} „${indexShortcut.link.title}“`
          : `Kein Dienst unter Index #${String(indexShortcut.index).padStart(2, "0")}`;
      } else if (state.autocomplete.open) {
        dom.searchHint.textContent = "Befehl mit Tab oder Enter übernehmen · ↑↓ zum Auswählen";
      } else if (parsed.command?.action) {
        dom.searchHint.textContent = `Enter führt Aktion „${parsed.command.label}“ aus`;
      } else if (parsed.command && !parsed.command.engine) {
        dom.searchHint.textContent =
          parsed.query && parsed.command.url?.includes("{query}")
            ? `Enter sucht direkt auf ${parsed.command.label}`
            : `Enter öffnet ${parsed.command.label}`;
      } else if (aiMode) {
        dom.searchHint.textContent =
          SEARCH_ENGINES[parsed.engine]?.copyToClipboard && parsed.query
            ? `Enter öffnet ${engineLabel} & kopiert deinen Prompt in die Zwischenablage`
            : parsed.query
            ? `Enter fragt direkt ${engineLabel}`
            : `Enter öffnet ${engineLabel}`;
      } else if (filtered.length > 0) {
        dom.searchHint.textContent = `${filtered.length} Treffer im Dashboard · Enter öffnet ersten Treffer · Shift+Enter sucht mit ${engineLabel}`;
      } else {
        dom.searchHint.textContent = `Kein lokaler Treffer · Enter sucht direkt mit ${engineLabel}`;
      }
    } else {
      dom.searchHint.classList.add("hidden");
    }

    dom.content.innerHTML = "";

    if (categories.length === 0) {
      dom.content.innerHTML = `
        <div class="empty-state">
          <h3>Noch keine Links angelegt</h3>
          <p>Öffne die <a href="/settings" class="link-btn">Einstellungen</a>, um deine ersten Kategorien und Anwendungen hinzuzufügen.</p>
        </div>
      `;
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
      header.addEventListener("click", () => {
        state.collapsedMap[cat.id] = !state.collapsedMap[cat.id];
        section.classList.toggle("collapsed", state.collapsedMap[cat.id]);
        const glyph = header.querySelector(".tui-toggle-glyph");
        if (glyph) glyph.textContent = state.collapsedMap[cat.id] ? "+" : "−";
        saveLocalCollapsed();
      });

      const grid = document.createElement("div");
      grid.className = "links-grid";

      for (const link of catLinks) {
        globalIndex++;
        const card = document.createElement("a");
        card.className = "link-card";
        if (indexShortcut?.link && indexShortcut.link.id === link.id) {
          card.classList.add("index-target");
        }
        card.href = link.url;
        const openNew =
          link.open_in_new_tab !== null && link.open_in_new_tab !== undefined
            ? link.open_in_new_tab
            : settings.open_links_in_new_tab;
        if (openNew) {
          card.target = "_blank";
          card.rel = "noopener noreferrer";
        }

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
          const hc = document.createElement("span");
          hc.className = "hc-badge hc-pending";
          hc.dataset.hcLinkId = String(link.id);
          hc.innerHTML = `<span class="hc-dot" aria-hidden="true"></span><span class="hc-text">…</span>`;
          applyHealthBadgeState(hc, link.id);
          card.appendChild(hc);
        }

        grid.appendChild(card);
      }

      section.appendChild(header);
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
          showToast(`Kein Dienst unter Index #${String(idxMatch.index).padStart(2, "0")}`, "error");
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

    // Globaler Tastatur-Shortcut "/" oder Ctrl+K für die Suche + Alt+1..9 Direktstart
    document.addEventListener("keydown", (e) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && /^Digit[1-9]$/.test(e.code)) {
        const idx = parseInt(e.code.slice(5), 10);
        const target = getOrderedLinks()[idx - 1];
        if (target) {
          e.preventDefault();
          openLinkItem(target);
          showToast(`Öffne [${String(idx).padStart(2, "0")}] ${target.title}`);
        }
        return;
      }

      if (!state.settings?.search_enabled) return;
      const tag = document.activeElement?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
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
      state.settings = data.settings;
      state.activeEngine = data.settings.search_engine || "duckduckgo";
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
        setInterval(pollHealthchecks, 30000);
      }
    } catch (err) {
      dom.content.innerHTML = `<div class="empty-state">Fehler beim Laden: ${escapeHtml(err.message)}</div>`;
    }
  }

  init();
})();
