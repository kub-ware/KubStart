const ThemeHelper = (() => {
  const GRADIENT_CLASSES = [
    "bg-gradient-aurora",
    "bg-gradient-midnight",
    "bg-gradient-ocean",
    "bg-gradient-emerald",
    "bg-gradient-sunset",
    "bg-gradient-carbon",
  ];

  const VALID_THEMES = new Set([
    "ukiyo",
    "amber",
    "mint",
    "ice",
    "paper",
    "dark",
    "light",
    "system",
  ]);

  const THEME_DEFAULT_ACCENTS = {
    ukiyo: "#c84b6b",
    amber: "#f59e0b",
    mint: "#10b981",
    ice: "#38bdf8",
    paper: "#c84b6b",
    dark: "#3b82f6",
    light: "#3b82f6",
    system: "#3b82f6",
  };

  function hexToRgb(hex) {
    const clean = (hex || "#c84b6b").replace("#", "");
    const full =
      clean.length === 3
        ? clean
            .split("")
            .map((c) => c + c)
            .join("")
        : clean.padEnd(6, "0");
    const num = parseInt(full, 16);
    return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
  }

  function resolveTheme(theme) {
    if (theme === "system") {
      return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    }
    if (VALID_THEMES.has(theme)) return theme;
    return "ukiyo";
  }

  function isLightTheme(resolvedTheme) {
    return resolvedTheme === "light" || resolvedTheme === "paper";
  }

  function applySettings(settings) {
    const resolvedTheme = resolveTheme(settings.theme);
    const layout = settings.layout === "classic" ? "classic" : "terminal";
    const accent = settings.accent_color || THEME_DEFAULT_ACCENTS[resolvedTheme] || "#c84b6b";

    document.documentElement.setAttribute("data-theme", resolvedTheme);
    document.documentElement.style.setProperty("--accent", accent);
    document.documentElement.style.setProperty("--accent-rgb", hexToRgb(accent));

    // PWA theme-color Meta-Tag dynamisch an aktives Theme anpassen
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const bgColor = getComputedStyle(document.documentElement).getPropertyValue("--bg-base").trim();
      if (bgColor) metaTheme.setAttribute("content", bgColor);
    }

    document.body.dataset.layout = layout;
    document.body.dataset.tileSize = settings.tile_size || "medium";
    document.body.dataset.columns = settings.columns || "auto";
    syncGlobalBlockCaret(false);

    const bgLayer = document.getElementById("bg-layer");
    const bgOverlay = document.getElementById("bg-overlay");
    if (!bgLayer || !bgOverlay) return;

    bgLayer.classList.remove(...GRADIENT_CLASSES);
    bgLayer.style.backgroundImage = "";
    bgLayer.style.filter = "";
    bgOverlay.style.background = "";

    if (settings.background_type === "gradient") {
      const preset = settings.background_value || "aurora";
      bgLayer.classList.add(`bg-gradient-${preset}`);
    } else if (settings.background_type === "image" && settings.background_value) {
      const url = settings.background_value.startsWith("/")
        ? settings.background_value
        : `/uploads/backgrounds/${settings.background_value}`;
      bgLayer.style.backgroundImage = `url("${url}")`;
      const blur = Number(settings.background_blur) || 0;
      bgLayer.style.filter = blur > 0 ? `blur(${blur}px)` : "";
      const opacity = Number(settings.background_opacity ?? 0.45);
      const rgb = isLightTheme(resolvedTheme) ? "243, 239, 230" : "12, 14, 16";
      bgOverlay.style.background = `rgba(${rgb}, ${opacity})`;
    }

    syncGlobalBlockCaret(false);
  }

  // ==================== GLOBAL TERMINAL BLOCK CARET ====================

  const BLOCK_CARET_TYPES = new Set(["text", "url", "search", "password", "email", "tel"]);
  let caretOverlay = null;
  let caretBefore = null;
  let caretBlock = null;
  let caretBlinkTimer = null;
  let caretInitialized = false;

  function isEligibleBlockCaretInput(el) {
    if (!el || el.tagName !== "INPUT") return false;
    if (el.id === "search-input") return false;
    if (el.disabled || el.readOnly) return false;
    const type = (el.getAttribute("type") || "text").toLowerCase();
    return BLOCK_CARET_TYPES.has(type);
  }

  function ensureCaretOverlay() {
    if (caretOverlay) return;
    caretOverlay = document.createElement("div");
    caretOverlay.className = "hud-global-caret hidden";
    caretOverlay.setAttribute("aria-hidden", "true");

    caretBefore = document.createElement("span");
    caretBefore.className = "hud-caret-before";

    caretBlock = document.createElement("span");
    caretBlock.className = "hud-caret-block";

    caretOverlay.appendChild(caretBefore);
    caretOverlay.appendChild(caretBlock);
    document.body.appendChild(caretOverlay);
  }

  function hideGlobalBlockCaret() {
    if (caretOverlay) caretOverlay.classList.add("hidden");
  }

  function syncGlobalBlockCaret(keepSolid = false) {
    if (!document.body || document.body.dataset.layout !== "terminal") {
      hideGlobalBlockCaret();
      return;
    }

    const input = document.activeElement;
    if (!isEligibleBlockCaretInput(input)) {
      hideGlobalBlockCaret();
      return;
    }

    const rect = input.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      hideGlobalBlockCaret();
      return;
    }

    let start;
    let end;
    try {
      start = input.selectionStart ?? input.value.length;
      end = input.selectionEnd ?? start;
    } catch {
      hideGlobalBlockCaret();
      return;
    }

    if (start !== end) {
      hideGlobalBlockCaret();
      return;
    }

    ensureCaretOverlay();

    const cs = getComputedStyle(input);
    const borderL = parseFloat(cs.borderLeftWidth) || 0;
    const borderR = parseFloat(cs.borderRightWidth) || 0;
    const borderT = parseFloat(cs.borderTopWidth) || 0;
    const borderB = parseFloat(cs.borderBottomWidth) || 0;
    const padL = parseFloat(cs.paddingLeft) || 0;
    const padR = parseFloat(cs.paddingRight) || 0;
    const padT = parseFloat(cs.paddingTop) || 0;
    const padB = parseFloat(cs.paddingBottom) || 0;

    const innerLeft = rect.left + borderL + padL;
    const innerTop = rect.top + borderT + padT;
    const innerWidth = Math.max(0, rect.width - borderL - borderR - padL - padR);
    const innerHeight = Math.max(0, rect.height - borderT - borderB - padT - padB);

    caretOverlay.style.left = `${innerLeft}px`;
    caretOverlay.style.top = `${innerTop}px`;
    caretOverlay.style.width = `${innerWidth}px`;
    caretOverlay.style.height = `${innerHeight}px`;
    caretOverlay.style.fontFamily = cs.fontFamily;
    caretOverlay.style.fontSize = cs.fontSize;
    caretOverlay.style.fontWeight = cs.fontWeight;
    caretOverlay.style.lineHeight = cs.lineHeight;

    const rawVal = input.value;
    const isPassword = (input.getAttribute("type") || "").toLowerCase() === "password";
    const displayVal = isPassword ? "•".repeat(rawVal.length) : rawVal;
    const atEnd = start >= displayVal.length;

    caretBefore.textContent = displayVal.slice(0, start);
    caretBlock.textContent = atEnd ? " " : displayVal[start];
    caretBlock.classList.toggle("at-end", atEnd && displayVal.length > 0);
    caretOverlay.classList.remove("hidden");
    caretOverlay.scrollLeft = input.scrollLeft;

    if (keepSolid) {
      caretBlock.classList.add("solid");
      clearTimeout(caretBlinkTimer);
      caretBlinkTimer = setTimeout(() => {
        if (caretBlock) caretBlock.classList.remove("solid");
      }, 450);
    }
  }

  function initGlobalBlockCaret() {
    if (caretInitialized) return;
    caretInitialized = true;

    document.addEventListener("focusin", () => {
      syncGlobalBlockCaret(false);
      requestAnimationFrame(() => syncGlobalBlockCaret(false));
    });
    document.addEventListener("focusout", () => {
      hideGlobalBlockCaret();
    });
    document.addEventListener("input", () => {
      syncGlobalBlockCaret(true);
    });
    document.addEventListener("keydown", (e) => {
      if (["ArrowLeft", "ArrowRight", "Home", "End", "Backspace", "Delete"].includes(e.key)) {
        requestAnimationFrame(() => syncGlobalBlockCaret(true));
      }
    });
    document.addEventListener("keyup", () => {
      syncGlobalBlockCaret(false);
    });
    document.addEventListener("mouseup", () => {
      requestAnimationFrame(() => syncGlobalBlockCaret(false));
    });
    document.addEventListener("selectionchange", () => {
      syncGlobalBlockCaret(false);
    });
    document.addEventListener(
      "scroll",
      () => {
        syncGlobalBlockCaret(false);
      },
      { capture: true, passive: true }
    );
    window.addEventListener("resize", () => {
      syncGlobalBlockCaret(false);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGlobalBlockCaret);
  } else {
    initGlobalBlockCaret();
  }

  // PWA Service Worker registrieren
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignorieren, falls Browser/HTTP-Umgebung keinen SW zulässt
      });
    });
  }

  function stringToHue(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return Math.abs(hash) % 360;
  }

  function computeInitials(title, customValue) {
    if (customValue && customValue.trim()) {
      return customValue.trim().slice(0, 4);
    }
    const words = (title || "?").trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return (words[0] || "?").slice(0, 2).toUpperCase();
  }

  function createIconElement(link) {
    const wrap = document.createElement("div");
    wrap.className = "link-icon-wrap";

    const renderFallback = () => {
      wrap.innerHTML = "";
      const badge = document.createElement("div");
      badge.className = "link-icon-initials";
      const hue = stringToHue(link.title || "App");
      badge.style.background = `linear-gradient(135deg, hsl(${hue}, 68%, 48%), hsl(${(hue + 35) % 360}, 65%, 38%))`;
      badge.textContent = computeInitials(link.title, link.icon_type === "initials" ? link.icon_value : "");
      wrap.appendChild(badge);
    };

    let imgSrc = "";
    if (link.icon_type === "upload" && link.icon_value) {
      imgSrc = `/uploads/icons/${encodeURIComponent(link.icon_value)}`;
    } else if (link.icon_type === "url" && link.icon_value) {
      imgSrc = link.icon_value;
    }

    if (imgSrc) {
      const img = document.createElement("img");
      img.className = "link-icon-img";
      img.src = imgSrc;
      img.alt = "";
      img.loading = "lazy";
      img.onerror = renderFallback;
      wrap.appendChild(img);
    } else {
      renderFallback();
    }

    return wrap;
  }

  function extractHost(url) {
    try {
      return new URL(url).host;
    } catch {
      return url;
    }
  }

  return { applySettings, createIconElement, extractHost, syncGlobalBlockCaret, THEME_DEFAULT_ACCENTS };
})();
