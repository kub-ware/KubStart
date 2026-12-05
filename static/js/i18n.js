// Leichtgewichtige Übersetzungsschicht für KubStart.
// Deutsch ist die Quellsprache: t("Deutscher Text") liefert bei aktivem Englisch die
// Übersetzung aus KUBSTART_I18N_EN (static/js/i18n-en.js), sonst den Originaltext.
const I18N = (() => {
  const PREF_KEY = "kubstart_lang_pref";
  const SUPPORTED = new Set(["de", "en"]);
  const EN = typeof KUBSTART_I18N_EN === "object" && KUBSTART_I18N_EN ? KUBSTART_I18N_EN : {};
  const EN_HTML =
    typeof KUBSTART_I18N_EN_HTML === "object" && KUBSTART_I18N_EN_HTML ? KUBSTART_I18N_EN_HTML : {};
  const EN_PREFIX =
    typeof KUBSTART_I18N_EN_PREFIX === "object" && KUBSTART_I18N_EN_PREFIX ? KUBSTART_I18N_EN_PREFIX : {};
  const EN_PATTERNS = Array.isArray(typeof KUBSTART_I18N_EN_PATTERNS !== "undefined" ? KUBSTART_I18N_EN_PATTERNS : null)
    ? KUBSTART_I18N_EN_PATTERNS.map(([src, repl]) => [new RegExp(src), repl])
    : [];
  const TRANSLATED_ATTRS = ["title", "placeholder", "aria-label", "alt", "label"];
  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE"]);

  function readPref() {
    try {
      const v = localStorage.getItem(PREF_KEY);
      return v === "de" || v === "en" ? v : "auto";
    } catch {
      return "auto";
    }
  }

  function browserLang() {
    const list = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || "de"];
    for (const raw of list) {
      const code = String(raw || "").slice(0, 2).toLowerCase();
      if (SUPPORTED.has(code)) return code;
    }
    return "en";
  }

  function resolve(pref) {
    return pref === "de" || pref === "en" ? pref : browserLang();
  }

  let pref = readPref();
  const lang = resolve(pref);

  function locale() {
    if (lang === "de") return "de-DE";
    const nav = String(navigator.language || "");
    return nav.toLowerCase().startsWith("en") ? nav : "en-GB";
  }

  function interpolate(str, params) {
    if (!params) return str;
    return str.replace(/\{(\w+)\}/g, (m, key) =>
      Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : m
    );
  }

  /** Übersetzt einen deutschen Quelltext; {platzhalter} werden mit params gefüllt. */
  function t(de, params) {
    let str = String(de ?? "");
    if (lang === "en" && Object.prototype.hasOwnProperty.call(EN, str)) {
      str = EN[str];
    }
    return interpolate(str, params);
  }

  /** Singular/Plural: tn(n, "{n} Link", "{n} Links"). */
  function tn(n, one, other, params) {
    return t(Number(n) === 1 ? one : other, { n, ...(params || {}) });
  }

  /** Übersetzt Fehlermeldungen des Servers (exakt oder per bekanntem Präfix). */
  function tServer(msg) {
    const str = String(msg ?? "");
    if (lang !== "en") return str;
    if (Object.prototype.hasOwnProperty.call(EN, str)) return EN[str];
    for (const [dePrefix, enPrefix] of Object.entries(EN_PREFIX)) {
      if (str.startsWith(dePrefix)) return enPrefix + str.slice(dePrefix.length);
    }
    for (const [re, repl] of EN_PATTERNS) {
      if (re.test(str)) return str.replace(re, repl);
    }
    return str;
  }

  function translateValue(raw) {
    const key = raw.replace(/\s+/g, " ").trim();
    if (!key || !Object.prototype.hasOwnProperty.call(EN, key)) return null;
    const lead = raw.match(/^\s*/)[0];
    const trail = raw.match(/\s*$/)[0];
    return lead + EN[key] + trail;
  }

  /** Übersetzt statisches HTML (Textknoten + Attribute) innerhalb von root. */
  function translateDom(root) {
    if (lang !== "en" || !root) return;

    root.querySelectorAll("[data-i18n-html]").forEach((el) => {
      const html = EN_HTML[el.dataset.i18nHtml];
      if (typeof html === "string") el.innerHTML = html;
    });

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        if (parent.closest("[data-no-i18n],[data-i18n-html]")) return NodeFilter.FILTER_REJECT;
        return node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const next = translateValue(node.nodeValue);
      if (next !== null) node.nodeValue = next;
    }

    const selector = TRANSLATED_ATTRS.map((a) => `[${a}]`).join(",");
    root.querySelectorAll(selector).forEach((el) => {
      if (el.closest("[data-no-i18n]")) return;
      for (const attr of TRANSLATED_ATTRS) {
        const val = el.getAttribute(attr);
        if (!val) continue;
        const next = translateValue(val);
        if (next !== null) el.setAttribute(attr, next.trim());
      }
    });
  }

  function storePref(next) {
    try {
      localStorage.setItem(PREF_KEY, next);
      return localStorage.getItem(PREF_KEY) === next;
    } catch {
      return false;
    }
  }

  /**
   * Gleicht die Sprache mit der Server-Einstellung ab. Weicht die aufgelöste Sprache
   * von der aktuell gerenderten ab, wird die Seite einmalig neu geladen.
   * Gibt true zurück, wenn ein Neuladen ausgelöst wurde.
   */
  function syncSetting(settingValue) {
    const next = settingValue === "de" || settingValue === "en" ? settingValue : "auto";
    if (next === pref) return false;
    const stored = storePref(next);
    pref = next;
    // Nur neu laden, wenn die Präferenz dauerhaft gespeichert werden konnte (sonst Endlosschleife)
    if (stored && resolve(next) !== lang) {
      window.location.reload();
      return true;
    }
    return false;
  }

  document.documentElement.lang = lang;
  if (lang === "en" && document.title) {
    const titled = translateValue(document.title);
    if (titled !== null) document.title = titled.trim();
  }
  if (document.body) translateDom(document.body);

  return { t, tn, tServer, translateDom, syncSetting, locale, get lang() { return lang; }, get pref() { return pref; } };
})();

const t = I18N.t;
const tn = I18N.tn;
