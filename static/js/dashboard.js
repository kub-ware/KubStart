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
    query: "",
    activeEngine: "duckduckgo",
    collapsedMap: {},
    autocomplete: {
      open: false,
      items: [],
      selectedIndex: 0,
      dismissedFor: null,
    },
  };

  const dom = {
    title: document.getElementById("site-title"),
    subtitle: document.getElementById("site-subtitle"),
    clockWidget: document.getElementById("clock-widget"),
    clockTime: document.getElementById("clock-time"),
    clockDate: document.getElementById("clock-date"),
    searchSection: document.getElementById("search-section"),
    searchForm: document.getElementById("search-form"),
    searchInput: document.getElementById("search-input"),
    searchClear: document.getElementById("search-clear"),
    webSearchBtn: document.getElementById("web-search-btn"),
    searchAutocomplete: document.getElementById("search-autocomplete"),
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

  function resolveBangCommand(token) {
    const lower = token.toLowerCase();
    return (
      BANG_COMMANDS.find(
        (c) => c.cmd === lower || (c.aliases && c.aliases.includes(lower))
      ) || null
    );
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

    for (const cmdObj of BANG_COMMANDS) {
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

  function render() {
    const { settings, categories } = state;
    if (!settings) return;

    const rawQ = state.query.trim();
    const parsed = parseSearchInput(state.query);
    const aiMode = isAiEngine(parsed.engine);
    const isBangTyping = /^[!@][^\s]*$/.test(state.query);
    const filterQ = aiMode || parsed.viaBang || isBangTyping ? "" : parsed.query;
    const filtered = getFilteredLinks(filterQ);
    const engineLabel =
      parsed.command && !parsed.command.engine
        ? parsed.command.label
        : getEngineLabel(parsed.engine);

    renderSearchProviders(parsed.engine);
    updateAutocomplete();

    dom.searchInput.placeholder = aiMode
      ? `${engineLabel} fragen… (Taste /)`
      : "Anwendungen filtern, suchen oder ! für Befehle… (Taste /)";

    dom.searchClear.classList.toggle("hidden", !rawQ);
    dom.webSearchBtn.classList.toggle("hidden", !rawQ);
    if (parsed.command?.action) {
      dom.webSearchBtn.textContent = parsed.command.label;
    } else if (parsed.command && parsed.command.url && !parsed.command.url.includes("{query}")) {
      dom.webSearchBtn.textContent = `${parsed.command.label} öffnen`;
    } else if (aiMode) {
      dom.webSearchBtn.textContent = `${engineLabel} fragen`;
    } else {
      dom.webSearchBtn.textContent = `Mit ${engineLabel} suchen`;
    }

    if (rawQ) {
      dom.searchHint.classList.remove("hidden");
      if (state.autocomplete.open) {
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

    let renderedAny = false;

    for (const cat of categories) {
      const catLinks = filtered.filter((l) => l.category_id === cat.id);
      if (filterQ && catLinks.length === 0) continue;

      renderedAny = true;
      const section = document.createElement("section");
      section.className = "category-section";
      const isCollapsed = !filterQ && Boolean(state.collapsedMap[cat.id]);
      if (isCollapsed) section.classList.add("collapsed");

      const header = document.createElement("div");
      header.className = "category-header";
      header.innerHTML = `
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
        saveLocalCollapsed();
      });

      const grid = document.createElement("div");
      grid.className = "links-grid";

      for (const link of catLinks) {
        const card = document.createElement("a");
        card.className = "link-card";
        card.href = link.url;
        const openNew =
          link.open_in_new_tab !== null && link.open_in_new_tab !== undefined
            ? link.open_in_new_tab
            : settings.open_links_in_new_tab;
        if (openNew) {
          card.target = "_blank";
          card.rel = "noopener noreferrer";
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
        grid.appendChild(card);
      }

      section.appendChild(header);
      section.appendChild(grid);
      dom.content.appendChild(section);
    }

    if (!renderedAny && filterQ) {
      dom.content.innerHTML = `
        <div class="empty-state">
          <p>Keine Anwendung passt zu „<strong>${escapeHtml(filterQ)}</strong>“.</p>
          <div class="btn-row" style="justify-content:center; margin-top: 0.75rem;">
            <button type="button" id="empty-web-search" class="btn btn-accent">
              Mit ${escapeHtml(engineLabel)} suchen
            </button>
            <button type="button" class="btn btn-ghost" data-empty-ai="chatgpt">ChatGPT fragen</button>
            <button type="button" class="btn btn-ghost" data-empty-ai="claude">Claude fragen</button>
            <button type="button" class="btn btn-ghost" data-empty-ai="gemini">Gemini fragen</button>
            <button type="button" class="btn btn-ghost" data-empty-ai="antigravity">Antigravity fragen</button>
          </div>
        </div>
      `;
      document.getElementById("empty-web-search")?.addEventListener("click", () => {
        openSearchProvider(parsed.engine, filterQ);
      });
      dom.content.querySelectorAll("[data-empty-ai]").forEach((btn) => {
        btn.addEventListener("click", () => {
          openSearchProvider(btn.dataset.emptyAi, filterQ);
        });
      });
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
      state.query = e.target.value;
      state.autocomplete.dismissedFor = null;
      render();
    });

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

      if (e.key === "Escape") {
        state.query = "";
        state.autocomplete.dismissedFor = null;
        dom.searchInput.value = "";
        closeAutocomplete(false);
        dom.searchInput.blur();
        render();
      } else if (e.key === "Enter" && e.shiftKey) {
        e.preventDefault();
        const parsed = parseSearchInput(state.query);
        if (parsed.command) {
          executeBangCommand(parsed.command, parsed.query);
        } else if (parsed.query) {
          openSearchProvider(parsed.engine, parsed.query);
        }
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
        const first = matches[0];
        const openNew =
          first.open_in_new_tab !== null && first.open_in_new_tab !== undefined
            ? first.open_in_new_tab
            : state.settings.open_links_in_new_tab;
        if (openNew) {
          window.open(first.url, "_blank", "noopener,noreferrer");
        } else {
          window.location.href = first.url;
        }
      } else {
        openSearchProvider(parsed.engine, parsed.query);
      }
    });

    dom.webSearchBtn.addEventListener("click", (e) => {
      e.preventDefault();
      const raw = state.query.trim();
      if (!raw) return;
      const parsed = parseSearchInput(state.query);
      if (parsed.command) {
        executeBangCommand(parsed.command, parsed.query);
      } else {
        openSearchProvider(parsed.engine, parsed.query);
      }
    });

    // Globaler Tastatur-Shortcut "/" oder Ctrl+K für die Suche
    document.addEventListener("keydown", (e) => {
      if (!state.settings?.search_enabled) return;
      const tag = document.activeElement?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if ((e.key === "/" && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        dom.searchInput.focus();
        dom.searchInput.select();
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
      state.collapsedMap = loadLocalCollapsed(data.categories);

      document.title = data.settings.site_title || "KubStart";
      dom.title.textContent = data.settings.site_title || "KubStart";
      dom.subtitle.textContent = data.settings.site_subtitle || "";
      dom.subtitle.classList.toggle("hidden", !data.settings.site_subtitle);

      ThemeHelper.applySettings(data.settings);

      dom.searchSection.classList.toggle("hidden", !data.settings.search_enabled);
      dom.clockWidget.classList.toggle("hidden", !data.settings.show_clock);
      if (data.settings.show_clock) {
        updateClock();
        setInterval(updateClock, 15000);
      }

      render();
    } catch (err) {
      dom.content.innerHTML = `<div class="empty-state">Fehler beim Laden: ${escapeHtml(err.message)}</div>`;
    }
  }

  init();
})();
