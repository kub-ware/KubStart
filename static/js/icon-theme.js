const IconThemeConverter = (() => {
  const NAMED_COLORS = {
    black: "#000000",
    white: "#ffffff",
    red: "#ff0000",
    green: "#008000",
    blue: "#0000ff",
    yellow: "#ffff00",
    cyan: "#00ffff",
    magenta: "#ff00ff",
    gray: "#808080",
    grey: "#808080",
    silver: "#c0c0c0",
    orange: "#ffa500",
    purple: "#800080",
    pink: "#ffc0cb",
    navy: "#000080",
    teal: "#008080",
    lime: "#00ff00",
    maroon: "#800000",
    olive: "#808000",
  };

  function getActiveThemePalette() {
    const cs = getComputedStyle(document.documentElement);
    const read = (prop, fallback) => (cs.getPropertyValue(prop) || "").trim() || fallback;
    const themeName = document.documentElement.getAttribute("data-theme") || "ukiyo";
    const isLight = themeName === "light" || themeName === "paper";

    const accent = normalizeHex(read("--accent", "#c84b6b")) || "#c84b6b";
    const accent2 = normalizeHex(read("--accent-2", "#7cbaa4")) || "#7cbaa4";
    const accent3 = normalizeHex(read("--accent-3", accent2)) || accent2;
    const text = normalizeHex(read("--text-primary", isLight ? "#18181b" : "#ede4cf")) || (isLight ? "#18181b" : "#ede4cf");
    const muted = normalizeHex(read("--text-secondary", isLight ? "#645e56" : "#9b918a")) || (isLight ? "#645e56" : "#9b918a");
    const bg = normalizeHex(read("--bg-base", isLight ? "#f3efe6" : "#17191a")) || (isLight ? "#f3efe6" : "#17191a");
    const onAccent = normalizeHex(read("--on-accent", "#ffffff")) || "#ffffff";

    return { themeName, isLight, accent, accent2, accent3, text, muted, bg, onAccent };
  }

  function normalizeHex(raw) {
    if (!raw) return null;
    const s = raw.trim().toLowerCase();
    if (s === "none" || s === "transparent" || s.startsWith("url(")) return null;
    if (NAMED_COLORS[s]) return NAMED_COLORS[s];

    const hexMatch = s.match(/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
    if (hexMatch) {
      const h = hexMatch[1];
      if (h.length === 3 || h.length === 4) {
        return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
      }
      return `#${h.slice(0, 6)}`;
    }

    const rgbMatch = s.match(/^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)/);
    if (rgbMatch) {
      const r = clamp255(Math.round(Number(rgbMatch[1])));
      const g = clamp255(Math.round(Number(rgbMatch[2])));
      const b = clamp255(Math.round(Number(rgbMatch[3])));
      return rgbToHex(r, g, b);
    }

    return null;
  }

  function clamp255(n) {
    return Math.max(0, Math.min(255, Number.isFinite(n) ? n : 0));
  }

  function hexToRgb(hex) {
    const h = (normalizeHex(hex) || "#000000").slice(1);
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
    };
  }

  function rgbToHex(r, g, b) {
    return (
      "#" +
      [clamp255(r), clamp255(g), clamp255(b)]
        .map((v) => v.toString(16).padStart(2, "0"))
        .join("")
    );
  }

  function rgbToHsl(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case rn:
          h = (gn - bn) / d + (gn < bn ? 6 : 0);
          break;
        case gn:
          h = (bn - rn) / d + 2;
          break;
        default:
          h = (rn - gn) / d + 4;
      }
      h /= 6;
    }
    return { h, s, l };
  }

  function mixHex(hexA, hexB, t) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const k = Math.max(0, Math.min(1, t));
    return rgbToHex(
      Math.round(a.r + (b.r - a.r) * k),
      Math.round(a.g + (b.g - a.g) * k),
      Math.round(a.b + (b.b - a.b) * k)
    );
  }

  function relativeLuminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  function pickContrastCompanion(targetHex, palette) {
    const lum = relativeLuminance(targetHex);
    if (palette.isLight) {
      return lum > 0.55 ? palette.text : palette.bg;
    }
    return lum > 0.62 ? palette.bg : palette.text;
  }

  // ==================== SVG VECTOR CONVERSION ====================

  const SHAPE_TAGS = new Set([
    "path",
    "circle",
    "rect",
    "ellipse",
    "polygon",
    "polyline",
    "line",
    "text",
  ]);

  function getExplicitColorProp(el, prop) {
    const styleVal = el.style?.getPropertyValue(prop)?.trim();
    if (styleVal) return styleVal;
    const attrVal = el.getAttribute(prop)?.trim();
    if (attrVal) return attrVal;
    return null;
  }

  function hasInheritedFill(el) {
    let cur = el.parentElement;
    while (cur && cur.tagName.toLowerCase() !== "svg") {
      const f = getExplicitColorProp(cur, "fill");
      if (f) return true;
      cur = cur.parentElement;
    }
    const svgRoot = el.ownerDocument?.documentElement;
    if (svgRoot && getExplicitColorProp(svgRoot, "fill")) return true;
    return false;
  }

  function buildColorMapping(colorCounts, mode, palette) {
    const unique = Array.from(colorCounts.entries())
      .map(([hex, count]) => {
        const { r, g, b } = hexToRgb(hex);
        const hsl = rgbToHsl(r, g, b);
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return { hex, count, hsl, lum };
      })
      .sort((a, b) => b.count - a.count);

    const map = new Map();

    if (mode !== "palette") {
      const target =
        mode === "secondary"
          ? palette.accent2
          : mode === "text"
          ? palette.text
          : palette.accent;
      const companion = pickContrastCompanion(target, palette);

      if (unique.length <= 1) {
        unique.forEach((c) => map.set(c.hex, target));
        return map;
      }

      // Bei mehrfarbigen Icons: dominante/farbige Elemente -> Ziel-Farbe,
      // helle/kontrastierende Innenteile -> Kontrastfarbe (damit Details erhalten bleiben!)
      const hasChromatic = unique.some((c) => c.hsl.s >= 0.2);
      const sortedByLum = [...unique].sort((a, b) => a.lum - b.lum);
      const minLum = sortedByLum[0].lum;
      const maxLum = sortedByLum[sortedByLum.length - 1].lum;
      const lumSpan = maxLum - minLum;

      for (const c of unique) {
        if (hasChromatic && c.hsl.s < 0.16 && c.lum > 0.78) {
          map.set(c.hex, companion);
        } else if (hasChromatic && c.hsl.s < 0.16 && c.lum < 0.22) {
          map.set(c.hex, mixHex(target, companion, 0.45));
        } else if (!hasChromatic && lumSpan > 0.35) {
          const norm = (c.lum - minLum) / lumSpan;
          map.set(c.hex, norm > 0.65 ? companion : mixHex(target, companion, norm * 0.35));
        } else {
          // Leicht abgestuft je Helligkeit, damit Schattierungen erkennbar bleiben
          const shift = Math.max(-0.2, Math.min(0.25, (c.lum - 0.5) * 0.45));
          map.set(
            c.hex,
            shift >= 0 ? mixHex(target, palette.text, shift) : mixHex(target, palette.bg, -shift)
          );
        }
      }
      return map;
    }

    // Modus: "palette" (Mehrfarbige Theme-Konvertierung)
    const chromatic = unique.filter((c) => c.hsl.s >= 0.18 && c.lum > 0.08 && c.lum < 0.94);
    const themeChromatic = [
      palette.accent,
      palette.accent2,
      palette.accent3,
      mixHex(palette.accent, palette.text, 0.32),
      mixHex(palette.accent2, palette.text, 0.32),
    ];

    chromatic.forEach((c, idx) => {
      if (idx < themeChromatic.length) {
        map.set(c.hex, themeChromatic[idx]);
      } else {
        const base = themeChromatic[idx % 3];
        map.set(c.hex, mixHex(base, palette.text, 0.25));
      }
    });

    const hasChromatic = chromatic.length > 0;
    for (const c of unique) {
      if (map.has(c.hex)) continue;
      if (c.lum > 0.8) {
        // Weiß / sehr helle Flächen -> Theme-Cream / Light
        map.set(c.hex, palette.isLight ? palette.bg : palette.text);
      } else if (c.lum < 0.22) {
        // Schwarz / sehr dunkle Flächen -> auf dunklem Theme als Mint/Cream sichtbar machen!
        if (palette.isLight) {
          map.set(c.hex, palette.text);
        } else {
          map.set(c.hex, hasChromatic ? palette.accent2 : palette.text);
        }
      } else {
        // Mittlere Grautöne -> Muted / Accent-2-Mix
        map.set(c.hex, hasChromatic ? palette.muted : palette.accent2);
      }
    }

    return map;
  }

  function replaceColorsInCssText(cssText, colorMap) {
    return cssText.replace(
      /(#[0-9a-fA-F]{3,8}\b|rgba?\([^)]+\)|\b(?:black|white|red|green|blue|yellow|cyan|magenta|gray|grey|silver|orange|purple|pink|navy|teal|lime|maroon|olive)\b)/gi,
      (token) => {
        const norm = normalizeHex(token);
        if (norm && colorMap.has(norm)) {
          return colorMap.get(norm);
        }
        return token;
      }
    );
  }

  function collectColorsFromCssText(cssText, counts) {
    const matches = cssText.match(
      /(#[0-9a-fA-F]{3,8}\b|rgba?\([^)]+\)|\b(?:black|white|red|green|blue|yellow|cyan|magenta|gray|grey|silver|orange|purple|pink|navy|teal|lime|maroon|olive)\b)/gi
    );
    if (!matches) return;
    for (const m of matches) {
      const norm = normalizeHex(m);
      if (norm) counts.set(norm, (counts.get(norm) || 0) + 1);
    }
  }

  function recolorSvgText(svgText, mode, palette) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, "image/svg+xml");
    const svg = doc.documentElement;
    if (!svg || svg.tagName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) {
      throw new Error(t("SVG konnte nicht gelesen werden"));
    }

    const counts = new Map();
    const implicitBlackEls = [];
    const allEls = [svg, ...svg.querySelectorAll("*")];
    const hasStyleBlocks = svg.querySelectorAll("style").length > 0;

    // 1. Alle Farben einsammeln
    for (const el of allEls) {
      const tag = el.tagName.toLowerCase();
      if (tag === "style") {
        collectColorsFromCssText(el.textContent || "", counts);
        continue;
      }

      for (const prop of ["fill", "stroke", "stop-color"]) {
        const raw = getExplicitColorProp(el, prop);
        if (raw && raw.toLowerCase() === "currentcolor") {
          counts.set("#000000", (counts.get("#000000") || 0) + 1);
        } else {
          const norm = normalizeHex(raw);
          if (norm) counts.set(norm, (counts.get(norm) || 0) + 1);
        }
      }

      // Implizites SVG-Standard-Schwarz (z. B. Proxmox-Chevrons ohne fill-Attribut)
      if (SHAPE_TAGS.has(tag)) {
        const f = getExplicitColorProp(el, "fill");
        const s = getExplicitColorProp(el, "stroke");
        const hasClass = el.hasAttribute("class") && hasStyleBlocks;
        if (!f && !hasClass && !hasInheritedFill(el) && (!s || s.toLowerCase() === "none")) {
          implicitBlackEls.push(el);
          counts.set("#000000", (counts.get("#000000") || 0) + 1);
        }
      }
    }

    if (counts.size === 0) {
      counts.set("#000000", 1);
      implicitBlackEls.push(svg);
    }

    const colorMap = buildColorMapping(counts, mode, palette);

    // 2. Alle Farben ersetzen
    for (const el of allEls) {
      const tag = el.tagName.toLowerCase();
      if (tag === "style") {
        el.textContent = replaceColorsInCssText(el.textContent || "", colorMap);
        continue;
      }

      for (const prop of ["fill", "stroke", "stop-color"]) {
        const styleVal = el.style?.getPropertyValue(prop)?.trim();
        if (styleVal) {
          const norm = styleVal.toLowerCase() === "currentcolor" ? "#000000" : normalizeHex(styleVal);
          if (norm && colorMap.has(norm)) {
            el.style.setProperty(prop, colorMap.get(norm));
          }
        }
        const attrVal = el.getAttribute(prop)?.trim();
        if (attrVal) {
          const norm = attrVal.toLowerCase() === "currentcolor" ? "#000000" : normalizeHex(attrVal);
          if (norm && colorMap.has(norm)) {
            el.setAttribute(prop, colorMap.get(norm));
          }
        }
      }
    }

    const mappedBlack = colorMap.get("#000000") || palette.accent;
    for (const el of implicitBlackEls) {
      el.setAttribute("fill", mappedBlack);
    }

    const serializer = new XMLSerializer();
    return serializer.serializeToString(svg);
  }

  // ==================== RASTER (PNG/WEBP/ICO) CANVAS CONVERSION ====================

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(t("Bild konnte für die Konvertierung nicht geladen werden (ggf. CORS-Sperre bei externer URL).")));
      img.src = src;
    });
  }

  async function recolorRasterToPngBlob(src, mode, palette) {
    const img = await loadImage(src);
    const maxDim = 256;
    const natW = img.naturalWidth || 128;
    const natH = img.naturalHeight || 128;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(16, Math.round(natW * scale));
    const h = Math.max(16, Math.round(natH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);

    let imageData;
    try {
      imageData = ctx.getImageData(0, 0, w, h);
    } catch {
      throw new Error(
        t("Externe Bild-URL erlaubt keinen direkten Pixel-Zugriff (CORS). Bitte lade das Icon zuerst lokal hoch oder nutze selfh.st mit „Lokal speichern“.")
      );
    }

    const data = imageData.data;
    let minL = 1;
    let maxL = 0;
    let satSum = 0;
    let visibleCount = 0;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 20) continue;
      const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
      const { s } = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      if (lum < minL) minL = lum;
      if (lum > maxL) maxL = lum;
      satSum += s;
      visibleCount++;
    }

    const lumRange = maxL - minL;
    const isFlatSilhouette = lumRange < 0.14;

    const cAccent = hexToRgb(palette.accent);
    const cAccent2 = hexToRgb(palette.accent2);
    const cText = hexToRgb(palette.text);
    const cBg = hexToRgb(palette.bg);

    const targetHex =
      mode === "secondary"
        ? palette.accent2
        : mode === "text"
        ? palette.text
        : palette.accent;
    const cTarget = hexToRgb(targetHex);
    const cComp = hexToRgb(pickContrastCompanion(targetHex, palette));

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a === 0) continue;

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const normL = lumRange > 0.05 ? (lum - minL) / lumRange : 0.5;

      if (mode !== "palette") {
        if (isFlatSilhouette) {
          data[i] = cTarget.r;
          data[i + 1] = cTarget.g;
          data[i + 2] = cTarget.b;
        } else {
          // Duoton: Details bleiben klar erkennbar
          const t = Math.pow(normL, 1.15);
          const mixLow = t < 0.5 ? t * 0.2 : (t - 0.5) * 2;
          if (t < 0.5) {
            data[i] = Math.round(cTarget.r * (0.78 + mixLow));
            data[i + 1] = Math.round(cTarget.g * (0.78 + mixLow));
            data[i + 2] = Math.round(cTarget.b * (0.78 + mixLow));
          } else {
            data[i] = Math.round(cTarget.r + (cComp.r - cTarget.r) * mixLow);
            data[i + 1] = Math.round(cTarget.g + (cComp.g - cTarget.g) * mixLow);
            data[i + 2] = Math.round(cTarget.b + (cComp.b - cTarget.b) * mixLow);
          }
        }
      } else {
        // Palette-Duoton/Triton: dunkle -> Mint/Bg, mittlere -> Sakura/Accent, helle -> Cream/Text
        const { s } = rgbToHsl(r, g, b);
        if (isFlatSilhouette) {
          data[i] = cAccent.r;
          data[i + 1] = cAccent.g;
          data[i + 2] = cAccent.b;
        } else if (lum > 0.82 && s < 0.2) {
          const dest = palette.isLight ? cBg : cText;
          data[i] = dest.r;
          data[i + 1] = dest.g;
          data[i + 2] = dest.b;
        } else if (normL < 0.48) {
          const t = normL / 0.48;
          const low = palette.isLight ? cText : cAccent2;
          data[i] = Math.round(low.r + (cAccent.r - low.r) * t);
          data[i + 1] = Math.round(low.g + (cAccent.g - low.g) * t);
          data[i + 2] = Math.round(low.b + (cAccent.b - low.b) * t);
        } else {
          const t = (normL - 0.48) / 0.52;
          const high = palette.isLight ? cBg : cText;
          data[i] = Math.round(cAccent.r + (high.r - cAccent.r) * t);
          data[i + 1] = Math.round(cAccent.g + (high.g - cAccent.g) * t);
          data[i + 2] = Math.round(cAccent.b + (high.b - cAccent.b) * t);
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error(t("Konvertiertes Bild konnte nicht erzeugt werden")));
      }, "image/png");
    });
  }

  // ==================== PUBLIC API ====================

  async function convertIconUrl(src, mode = "palette") {
    const palette = getActiveThemePalette();
    const looksSvg = /\.svg(?:[?#].*)?$/i.test(src);

    if (looksSvg) {
      let resp;
      try {
        resp = await fetch(src);
      } catch {
        throw new Error(
          t("Externe SVG-URL konnte nicht gelesen werden (CORS). Bitte lade das Icon lokal hoch oder nutze selfh.st mit „Lokal speichern“.")
        );
      }
      if (!resp.ok) {
        throw new Error(t("Icon konnte nicht geladen werden (HTTP {status})", { status: resp.status }));
      }
      const text = await resp.text();
      if (text.toLowerCase().includes("<svg")) {
        const recolored = recolorSvgText(text, mode, palette);
        const blob = new Blob([recolored], { type: "image/svg+xml" });
        const previewUrl = URL.createObjectURL(blob);
        return {
          blob,
          ext: "svg",
          mime: "image/svg+xml",
          previewUrl,
          palette,
        };
      }
    }

    const blob = await recolorRasterToPngBlob(src, mode, palette);
    const previewUrl = URL.createObjectURL(blob);
    return {
      blob,
      ext: "png",
      mime: "image/png",
      previewUrl,
      palette,
    };
  }

  return {
    getActiveThemePalette,
    convertIconUrl,
  };
})();
