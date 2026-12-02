const ThemeHelper = (() => {
  const GRADIENT_CLASSES = [
    "bg-gradient-aurora",
    "bg-gradient-midnight",
    "bg-gradient-ocean",
    "bg-gradient-emerald",
    "bg-gradient-sunset",
    "bg-gradient-carbon",
  ];

  function hexToRgb(hex) {
    const clean = (hex || "#3b82f6").replace("#", "");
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
    return theme === "light" ? "light" : "dark";
  }

  function applySettings(settings) {
    const resolvedTheme = resolveTheme(settings.theme);
    document.documentElement.setAttribute("data-theme", resolvedTheme);
    document.documentElement.style.setProperty("--accent", settings.accent_color || "#3b82f6");
    document.documentElement.style.setProperty("--accent-rgb", hexToRgb(settings.accent_color));

    document.body.dataset.tileSize = settings.tile_size || "medium";
    document.body.dataset.columns = settings.columns || "auto";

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
      const rgb = resolvedTheme === "light" ? "241, 245, 249" : "8, 12, 24";
      bgOverlay.style.background = `rgba(${rgb}, ${opacity})`;
    }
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

  return { applySettings, createIconElement, extractHost };
})();
