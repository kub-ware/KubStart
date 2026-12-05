const API = (() => {
  async function request(path, options = {}) {
    const config = {
      credentials: "same-origin",
      ...options,
      headers: {
        ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        ...(options.headers || {}),
      },
    };

    const res = await fetch(path, config);
    const contentType = res.headers.get("content-type") || "";
    const data = contentType.includes("application/json") ? await res.json() : null;

    if (!res.ok) {
      const raw = (data && data.error) || t("HTTP-Fehler {status}", { status: res.status });
      const msg = typeof I18N !== "undefined" ? I18N.tServer(raw) : raw;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  return {
    getDashboard: () => request("/api/dashboard"),
    getWidgets: (refresh = false) => request(`/api/widgets${refresh ? "?refresh=true" : ""}`),
    listFreshRssFeeds: (payload = {}) =>
      request("/api/widgets/freshrss/feeds", { method: "POST", body: JSON.stringify(payload) }),
    getAuthStatus: () => request("/api/auth/status"),
    login: (password) =>
      request("/api/auth/login", { method: "POST", body: JSON.stringify({ password }) }),
    logout: () => request("/api/auth/logout", { method: "POST" }),
    updatePassword: (payload) =>
      request("/api/auth/password", { method: "PUT", body: JSON.stringify(payload) }),
    updateSettings: (payload) =>
      request("/api/settings", { method: "PUT", body: JSON.stringify(payload) }),
    exportData: () => request("/api/export"),
    bookmarksExportUrl: () => "/api/export/bookmarks",
    qrUrl: (data) => `/api/qr?data=${encodeURIComponent(data)}`,
    importData: (payload) =>
      request("/api/import", { method: "POST", body: JSON.stringify(payload) }),
    listWorkspaces: () => request("/api/workspaces"),
    createWorkspace: (payload) =>
      request("/api/workspaces", { method: "POST", body: JSON.stringify(payload) }),
    updateWorkspace: (id, payload) =>
      request(`/api/workspaces/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    deleteWorkspace: (id) => request(`/api/workspaces/${id}`, { method: "DELETE" }),
    reorderWorkspaces: (ids) =>
      request("/api/workspaces/reorder", { method: "PUT", body: JSON.stringify({ ids }) }),
    getScratchpad: () => request("/api/scratchpad"),
    saveScratchpad: (content) =>
      request("/api/scratchpad", { method: "PUT", body: JSON.stringify({ content }) }),
    createCategory: (payload) =>
      request("/api/categories", { method: "POST", body: JSON.stringify(payload) }),
    updateCategory: (id, payload) =>
      request(`/api/categories/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    deleteCategory: (id) => request(`/api/categories/${id}`, { method: "DELETE" }),
    reorderCategories: (ids) =>
      request("/api/categories/reorder", { method: "PUT", body: JSON.stringify({ ids }) }),
    createLink: (payload) =>
      request("/api/links", { method: "POST", body: JSON.stringify(payload) }),
    updateLink: (id, payload) =>
      request(`/api/links/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    deleteLink: (id) => request(`/api/links/${id}`, { method: "DELETE" }),
    reorderLinks: (items) =>
      request("/api/links/reorder", { method: "PUT", body: JSON.stringify({ items }) }),
    listBangs: () => request("/api/bangs"),
    createBang: (payload) =>
      request("/api/bangs", { method: "POST", body: JSON.stringify(payload) }),
    updateBang: (id, payload) =>
      request(`/api/bangs/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    deleteBang: (id) => request(`/api/bangs/${id}`, { method: "DELETE" }),
    importBookmarks: (payload) =>
      request("/api/bookmarks/import", { method: "POST", body: JSON.stringify(payload) }),
    getHealthchecks: () => request("/api/healthchecks"),
    refreshHealthchecks: () => request("/api/healthchecks/refresh", { method: "POST" }),
    listIcons: () => request("/api/icons"),
    uploadIcon: (file) => {
      const fd = new FormData();
      fd.append("file", file);
      return request("/api/icons/upload", { method: "POST", body: fd });
    },
    fetchFavicon: (url) =>
      request("/api/icons/fetch-favicon", { method: "POST", body: JSON.stringify({ url }) }),
    searchSelfhstIcons: ({ q = "", category = "", offset = 0, limit = 60, refresh = false } = {}) => {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (category) params.set("category", category);
      if (offset > 0) params.set("offset", String(offset));
      if (limit > 0) params.set("limit", String(limit));
      if (refresh) params.set("refresh", "true");
      const qs = params.toString();
      return request(`/api/icons/selfhst${qs ? `?${qs}` : ""}`);
    },
    importSelfhstIcon: (payload) =>
      request("/api/icons/selfhst/import", { method: "POST", body: JSON.stringify(payload) }),
    deleteIcon: (filename) => request(`/api/icons/${encodeURIComponent(filename)}`, { method: "DELETE" }),
    uploadBackground: (file) => {
      const fd = new FormData();
      fd.append("file", file);
      return request("/api/backgrounds/upload", { method: "POST", body: fd });
    },
  };
})();

function showToast(message, type = "success") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 220);
  }, 3200);
}
