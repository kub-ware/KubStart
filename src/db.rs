use std::collections::HashMap;
use std::path::Path;
use std::sync::{Arc, Mutex};

use chrono::Utc;
use rusqlite::{Connection, OptionalExtension, params};

use crate::error::{AppError, AppResult};
use crate::models::{
    BookmarkImportRequest, BookmarkImportResponse, Category, CreateBangRequest,
    CreateCategoryRequest, CreateLinkRequest, CreateWorkspaceRequest, CustomBang, ExportBang,
    ExportCategory, ExportLink, ExportPayload, ExportWorkspace, HealthcheckTarget,
    LinkHealthStatus, LinkItem, PublicSettings, ReorderLinkEntry, ScratchpadData,
    UpdateBangRequest, UpdateCategoryRequest, UpdateLinkRequest, UpdateSettingsRequest,
    UpdateWorkspaceRequest, Workspace, CUSTOM_CSS_MAX_BYTES,
};

#[derive(Clone)]
pub struct Database {
    conn: Arc<Mutex<Connection>>,
}

impl Database {
    pub fn open(path: &Path) -> AppResult<Self> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        let conn = Connection::open(path)?;
        let db = Self {
            conn: Arc::new(Mutex::new(conn)),
        };
        db.init()?;
        Ok(db)
    }

    #[cfg(test)]
    pub fn open_in_memory() -> AppResult<Self> {
        let conn = Connection::open_in_memory()?;
        let db = Self {
            conn: Arc::new(Mutex::new(conn)),
        };
        db.init()?;
        Ok(db)
    }

    fn init(&self) -> AppResult<()> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        conn.execute_batch(
            "
            PRAGMA journal_mode = WAL;
            PRAGMA foreign_keys = ON;

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS workspaces (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                icon TEXT NOT NULL DEFAULT '',
                position INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                workspace_id INTEGER NOT NULL DEFAULT 1,
                name TEXT NOT NULL,
                icon TEXT NOT NULL DEFAULT '',
                position INTEGER NOT NULL DEFAULT 0,
                collapsed INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS links (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                url TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                icon_type TEXT NOT NULL DEFAULT 'initials',
                icon_value TEXT NOT NULL DEFAULT '',
                icon_original_type TEXT,
                icon_original_value TEXT,
                position INTEGER NOT NULL DEFAULT 0,
                open_in_new_tab INTEGER,
                healthcheck_enabled INTEGER NOT NULL DEFAULT 0,
                healthcheck_interval_secs INTEGER NOT NULL DEFAULT 45,
                healthcheck_expected_status INTEGER,
                healthcheck_keyword TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS healthcheck_samples (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                link_id INTEGER NOT NULL REFERENCES links(id) ON DELETE CASCADE,
                status TEXT NOT NULL,
                latency_ms INTEGER,
                status_code INTEGER,
                checked_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS custom_bangs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                trigger TEXT NOT NULL UNIQUE,
                label TEXT NOT NULL,
                url_template TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                created_at INTEGER NOT NULL,
                expires_at INTEGER NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_links_category_pos ON links(category_id, position);
            CREATE INDEX IF NOT EXISTS idx_categories_pos ON categories(position);
            CREATE INDEX IF NOT EXISTS idx_workspaces_pos ON workspaces(position);
            CREATE INDEX IF NOT EXISTS idx_hc_samples_link_time ON healthcheck_samples(link_id, checked_at);
            CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
            ",
        )?;

        // Migrationen für bestehende Datenbanken
        let has_col = |table: &str, col_name: &str| -> AppResult<bool> {
            let mut stmt = conn.prepare(&format!("PRAGMA table_info({table})"))?;
            let cols = stmt.query_map([], |row| row.get::<_, String>(1))?;
            for col in cols {
                if col? == col_name {
                    return Ok(true);
                }
            }
            Ok(false)
        };

        if !has_col("links", "healthcheck_enabled")? {
            conn.execute(
                "ALTER TABLE links ADD COLUMN healthcheck_enabled INTEGER NOT NULL DEFAULT 0",
                [],
            )?;
        }
        if !has_col("links", "healthcheck_interval_secs")? {
            conn.execute(
                "ALTER TABLE links ADD COLUMN healthcheck_interval_secs INTEGER NOT NULL DEFAULT 45",
                [],
            )?;
        }
        if !has_col("links", "healthcheck_expected_status")? {
            conn.execute(
                "ALTER TABLE links ADD COLUMN healthcheck_expected_status INTEGER",
                [],
            )?;
        }
        if !has_col("links", "healthcheck_keyword")? {
            conn.execute(
                "ALTER TABLE links ADD COLUMN healthcheck_keyword TEXT NOT NULL DEFAULT ''",
                [],
            )?;
        }
        if !has_col("links", "icon_original_type")? {
            conn.execute("ALTER TABLE links ADD COLUMN icon_original_type TEXT", [])?;
        }
        if !has_col("links", "icon_original_value")? {
            conn.execute("ALTER TABLE links ADD COLUMN icon_original_value TEXT", [])?;
        }
        if !has_col("categories", "workspace_id")? {
            conn.execute(
                "ALTER TABLE categories ADD COLUMN workspace_id INTEGER NOT NULL DEFAULT 1",
                [],
            )?;
        }

        // Standard-Workspace sicherstellen
        let ws_count: i64 =
            conn.query_row("SELECT COUNT(*) FROM workspaces", [], |row| row.get(0))?;
        if ws_count == 0 {
            let now = Utc::now().to_rfc3339();
            conn.execute(
                "INSERT INTO workspaces (id, name, icon, position, created_at) VALUES (1, 'Homelab', '🖥️', 0, ?1)",
                params![&now],
            )?;
        }

        let default_ws_id: i64 = conn.query_row(
            "SELECT id FROM workspaces ORDER BY position ASC, id ASC LIMIT 1",
            [],
            |row| row.get(0),
        )?;
        conn.execute(
            "UPDATE categories SET workspace_id = ?1 WHERE workspace_id NOT IN (SELECT id FROM workspaces)",
            params![default_ws_id],
        )?;

        drop(conn);
        self.ensure_default_settings()?;
        self.seed_if_empty()?;
        Ok(())
    }

    fn ensure_default_settings(&self) -> AppResult<()> {
        let defaults = PublicSettings::default();
        let entries: Vec<(&str, String)> = vec![
            ("site_title", defaults.site_title),
            ("site_subtitle", defaults.site_subtitle),
            ("layout", defaults.layout),
            ("theme", defaults.theme),
            ("accent_color", defaults.accent_color),
            ("tile_size", defaults.tile_size),
            ("columns", defaults.columns),
            ("background_type", defaults.background_type),
            ("background_value", defaults.background_value),
            ("background_blur", defaults.background_blur.to_string()),
            ("background_opacity", defaults.background_opacity.to_string()),
            ("search_enabled", defaults.search_enabled.to_string()),
            ("search_engine", defaults.search_engine),
            ("search_custom_url", defaults.search_custom_url),
            ("open_links_in_new_tab", defaults.open_links_in_new_tab.to_string()),
            ("show_clock", defaults.show_clock.to_string()),
            ("auth_enabled", defaults.auth_enabled.to_string()),
            ("admin_password_hash", String::new()),
            ("weather_enabled", defaults.weather_enabled.to_string()),
            ("weather_location", defaults.weather_location),
            ("weather_unit", defaults.weather_unit),
            ("weather_position", defaults.weather_position),
            ("rss_enabled", defaults.rss_enabled.to_string()),
            ("rss_feeds", defaults.rss_feeds),
            ("rss_max_items", defaults.rss_max_items.to_string()),
            ("freshrss_enabled", defaults.freshrss_enabled.to_string()),
            ("freshrss_url", defaults.freshrss_url),
            ("freshrss_username", defaults.freshrss_username),
            ("freshrss_password", String::new()),
            ("freshrss_feed_ids", "[]".to_string()),
            ("freshrss_unread_only", defaults.freshrss_unread_only.to_string()),
            ("calendar_enabled", defaults.calendar_enabled.to_string()),
            ("calendar_ics_urls", defaults.calendar_ics_urls),
            ("calendar_max_events", defaults.calendar_max_events.to_string()),
            ("language", defaults.language),
            ("custom_css", defaults.custom_css),
        ];

        let conn = self.conn.lock().expect("DB lock poisoned");
        for (key, value) in entries {
            conn.execute(
                "INSERT OR IGNORE INTO settings (key, value) VALUES (?1, ?2)",
                params![key, value],
            )?;
        }
        Ok(())
    }

    fn seed_if_empty(&self) -> AppResult<()> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let initialized: Option<String> = conn
            .query_row(
                "SELECT value FROM settings WHERE key = '_seeded'",
                [],
                |row| row.get(0),
            )
            .optional()?;

        if initialized.is_some() {
            return Ok(());
        }

        let cat_count: i64 =
            conn.query_row("SELECT COUNT(*) FROM categories", [], |row| row.get(0))?;

        if cat_count == 0 {
            let now = Utc::now().to_rfc3339();
            conn.execute(
                "INSERT INTO categories (name, icon, position, collapsed, created_at) VALUES (?1, ?2, 0, 0, ?3)",
                params!["Homelab", "🖥️", &now],
            )?;
            let homelab_id = conn.last_insert_rowid();

            conn.execute(
                "INSERT INTO categories (name, icon, position, collapsed, created_at) VALUES (?1, ?2, 1, 0, ?3)",
                params!["Infrastruktur & Tools", "⚙️", &now],
            )?;
            let infra_id = conn.last_insert_rowid();

            let sample_links = [
                (
                    homelab_id,
                    "Proxmox VE",
                    "https://proxmox.local:8006",
                    "Virtualisierung & Cluster",
                    0,
                ),
                (
                    homelab_id,
                    "Home Assistant",
                    "http://homeassistant.local:8123",
                    "Smart Home Steuerung",
                    1,
                ),
                (
                    homelab_id,
                    "Jellyfin",
                    "http://jellyfin.local:8096",
                    "Medienserver",
                    2,
                ),
                (
                    infra_id,
                    "Pi-hole",
                    "http://pi.hole/admin",
                    "DNS & Werbeblocker",
                    0,
                ),
                (
                    infra_id,
                    "Grafana",
                    "http://grafana.local:3000",
                    "Monitoring & Dashboards",
                    1,
                ),
                (
                    infra_id,
                    "Portainer",
                    "https://portainer.local:9443",
                    "Container-Verwaltung",
                    2,
                ),
            ];

            for (cat_id, title, url, desc, pos) in sample_links {
                conn.execute(
                    "INSERT INTO links (category_id, title, url, description, icon_type, icon_value, position, open_in_new_tab, created_at)
                     VALUES (?1, ?2, ?3, ?4, 'initials', '', ?5, NULL, ?6)",
                    params![cat_id, title, url, desc, pos, &now],
                )?;
            }
        }

        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('_seeded', 'true')",
            [],
        )?;
        Ok(())
    }

    pub fn get_setting(&self, key: &str) -> AppResult<Option<String>> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let val = conn
            .query_row("SELECT value FROM settings WHERE key = ?1", [key], |row| {
                row.get(0)
            })
            .optional()?;
        Ok(val)
    }

    pub fn get_public_settings(&self) -> AppResult<PublicSettings> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let mut stmt = conn.prepare("SELECT key, value FROM settings")?;
        let mut map = HashMap::new();
        let rows = stmt.query_map([], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })?;
        for row in rows {
            let (k, v) = row?;
            map.insert(k, v);
        }

        let def = PublicSettings::default();
        Ok(PublicSettings {
            site_title: map.get("site_title").cloned().unwrap_or(def.site_title),
            site_subtitle: map
                .get("site_subtitle")
                .cloned()
                .unwrap_or(def.site_subtitle),
            layout: map.get("layout").cloned().unwrap_or(def.layout),
            theme: map.get("theme").cloned().unwrap_or(def.theme),
            accent_color: map.get("accent_color").cloned().unwrap_or(def.accent_color),
            tile_size: map.get("tile_size").cloned().unwrap_or(def.tile_size),
            columns: map.get("columns").cloned().unwrap_or(def.columns),
            background_type: map
                .get("background_type")
                .cloned()
                .unwrap_or(def.background_type),
            background_value: map
                .get("background_value")
                .cloned()
                .unwrap_or(def.background_value),
            background_blur: map
                .get("background_blur")
                .and_then(|v| v.parse().ok())
                .unwrap_or(def.background_blur),
            background_opacity: map
                .get("background_opacity")
                .and_then(|v| v.parse().ok())
                .unwrap_or(def.background_opacity),
            search_enabled: map
                .get("search_enabled")
                .map(|v| v == "true")
                .unwrap_or(def.search_enabled),
            search_engine: map
                .get("search_engine")
                .cloned()
                .unwrap_or(def.search_engine),
            search_custom_url: map
                .get("search_custom_url")
                .cloned()
                .unwrap_or(def.search_custom_url),
            open_links_in_new_tab: map
                .get("open_links_in_new_tab")
                .map(|v| v == "true")
                .unwrap_or(def.open_links_in_new_tab),
            show_clock: map
                .get("show_clock")
                .map(|v| v == "true")
                .unwrap_or(def.show_clock),
            auth_enabled: map
                .get("auth_enabled")
                .map(|v| v == "true")
                .unwrap_or(def.auth_enabled),
            weather_enabled: map
                .get("weather_enabled")
                .map(|v| v == "true")
                .unwrap_or(def.weather_enabled),
            weather_location: map
                .get("weather_location")
                .cloned()
                .unwrap_or(def.weather_location),
            weather_unit: map
                .get("weather_unit")
                .cloned()
                .unwrap_or(def.weather_unit),
            weather_position: map
                .get("weather_position")
                .cloned()
                .unwrap_or(def.weather_position),
            rss_enabled: map
                .get("rss_enabled")
                .map(|v| v == "true")
                .unwrap_or(def.rss_enabled),
            rss_feeds: map.get("rss_feeds").cloned().unwrap_or(def.rss_feeds),
            rss_max_items: map
                .get("rss_max_items")
                .and_then(|v| v.parse().ok())
                .unwrap_or(def.rss_max_items),
            freshrss_enabled: map
                .get("freshrss_enabled")
                .map(|v| v == "true")
                .unwrap_or(def.freshrss_enabled),
            freshrss_url: map
                .get("freshrss_url")
                .cloned()
                .unwrap_or(def.freshrss_url),
            freshrss_username: map
                .get("freshrss_username")
                .cloned()
                .unwrap_or(def.freshrss_username),
            freshrss_has_password: map
                .get("freshrss_password")
                .map(|v| !v.is_empty())
                .unwrap_or(false),
            freshrss_feed_ids: map
                .get("freshrss_feed_ids")
                .and_then(|v| serde_json::from_str::<Vec<String>>(v).ok())
                .unwrap_or(def.freshrss_feed_ids),
            freshrss_unread_only: map
                .get("freshrss_unread_only")
                .map(|v| v == "true")
                .unwrap_or(def.freshrss_unread_only),
            calendar_enabled: map
                .get("calendar_enabled")
                .map(|v| v == "true")
                .unwrap_or(def.calendar_enabled),
            calendar_ics_urls: map
                .get("calendar_ics_urls")
                .cloned()
                .unwrap_or(def.calendar_ics_urls),
            calendar_max_events: map
                .get("calendar_max_events")
                .and_then(|v| v.parse().ok())
                .unwrap_or(def.calendar_max_events),
            language: map.get("language").cloned().unwrap_or(def.language),
            custom_css: map.get("custom_css").cloned().unwrap_or(def.custom_css),
        })
    }

    pub fn update_settings(&self, req: UpdateSettingsRequest) -> AppResult<PublicSettings> {
        let mut updates: Vec<(&str, String)> = Vec::new();

        if let Some(v) = req.site_title {
            updates.push(("site_title", v.trim().to_string()));
        }
        if let Some(v) = req.site_subtitle {
            updates.push(("site_subtitle", v.trim().to_string()));
        }
        if let Some(v) = req.layout {
            if !matches!(v.as_str(), "terminal" | "classic") {
                return Err(AppError::bad_request("Ungültiges Layout"));
            }
            updates.push(("layout", v));
        }
        if let Some(v) = req.theme {
            if !matches!(
                v.as_str(),
                "ukiyo" | "amber" | "mint" | "ice" | "paper" | "dark" | "light" | "system"
            ) {
                return Err(AppError::bad_request("Ungültiges Theme"));
            }
            updates.push(("theme", v));
        }
        if let Some(v) = req.accent_color {
            let trimmed = v.trim();
            if !trimmed.starts_with('#') || (trimmed.len() != 7 && trimmed.len() != 4) {
                return Err(AppError::bad_request("Ungültige Akzentfarbe (Hex erwartet)"));
            }
            updates.push(("accent_color", trimmed.to_string()));
        }
        if let Some(v) = req.tile_size {
            if !matches!(v.as_str(), "compact" | "medium" | "large") {
                return Err(AppError::bad_request("Ungültige Kachelgröße"));
            }
            updates.push(("tile_size", v));
        }
        if let Some(v) = req.columns {
            if !matches!(v.as_str(), "auto" | "2" | "3" | "4" | "5" | "6") {
                return Err(AppError::bad_request("Ungültige Spaltenanzahl"));
            }
            updates.push(("columns", v));
        }
        if let Some(v) = req.background_type {
            if !matches!(v.as_str(), "none" | "gradient" | "image") {
                return Err(AppError::bad_request("Ungültiger Hintergrundtyp"));
            }
            updates.push(("background_type", v));
        }
        if let Some(v) = req.background_value {
            let trimmed = v.trim();
            if trimmed.contains('"')
                || trimmed.contains('\'')
                || trimmed.contains('(')
                || trimmed.contains(')')
                || trimmed.contains('\n')
                || trimmed.contains('\r')
                || trimmed.contains("..")
            {
                return Err(AppError::bad_request("Ungültiger Hintergrundwert"));
            }
            updates.push(("background_value", trimmed.to_string()));
        }
        if let Some(v) = req.background_blur {
            let clamped = v.clamp(0, 30);
            updates.push(("background_blur", clamped.to_string()));
        }
        if let Some(v) = req.background_opacity {
            let clamped = v.clamp(0.0, 0.95);
            updates.push(("background_opacity", format!("{clamped:.2}")));
        }
        if let Some(v) = req.search_enabled {
            updates.push(("search_enabled", v.to_string()));
        }
        if let Some(v) = req.search_engine {
            if !matches!(
                v.as_str(),
                "duckduckgo"
                    | "google"
                    | "startpage"
                    | "brave"
                    | "kagi"
                    | "chatgpt"
                    | "claude"
                    | "gemini"
                    | "antigravity"
                    | "custom"
            ) {
                return Err(AppError::bad_request("Ungültige Suchmaschine"));
            }
            updates.push(("search_engine", v));
        }
        if let Some(v) = req.search_custom_url {
            updates.push(("search_custom_url", v.trim().to_string()));
        }
        if let Some(v) = req.open_links_in_new_tab {
            updates.push(("open_links_in_new_tab", v.to_string()));
        }
        if let Some(v) = req.show_clock {
            updates.push(("show_clock", v.to_string()));
        }
        if let Some(v) = req.weather_enabled {
            updates.push(("weather_enabled", v.to_string()));
        }
        if let Some(v) = req.weather_location {
            updates.push(("weather_location", v.trim().to_string()));
        }
        if let Some(v) = req.weather_unit {
            if !matches!(v.as_str(), "celsius" | "fahrenheit") {
                return Err(AppError::bad_request("Ungültige Temperatureinheit"));
            }
            updates.push(("weather_unit", v));
        }
        if let Some(v) = req.weather_position {
            if !matches!(v.as_str(), "above_search" | "below_search") {
                return Err(AppError::bad_request("Ungültige Wetter-Position"));
            }
            updates.push(("weather_position", v));
        }
        if let Some(v) = req.rss_enabled {
            updates.push(("rss_enabled", v.to_string()));
        }
        if let Some(v) = req.rss_feeds {
            updates.push(("rss_feeds", v.trim().to_string()));
        }
        if let Some(v) = req.rss_max_items {
            updates.push(("rss_max_items", v.clamp(1, 20).to_string()));
        }
        if let Some(v) = req.freshrss_enabled {
            updates.push(("freshrss_enabled", v.to_string()));
        }
        if let Some(v) = req.freshrss_url {
            let trimmed = v.trim().to_string();
            if !trimmed.is_empty() {
                validate_link_url(&trimmed)?;
            }
            updates.push(("freshrss_url", trimmed));
        }
        if let Some(v) = req.freshrss_username {
            updates.push(("freshrss_username", v.trim().to_string()));
        }
        if let Some(v) = req.freshrss_password {
            let trimmed = v.trim();
            if !trimmed.is_empty() {
                updates.push(("freshrss_password", trimmed.to_string()));
            }
        }
        if let Some(v) = req.freshrss_feed_ids {
            let clean: Vec<String> = v
                .into_iter()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .take(100)
                .collect();
            let serialized = serde_json::to_string(&clean).unwrap_or_else(|_| "[]".to_string());
            updates.push(("freshrss_feed_ids", serialized));
        }
        if let Some(v) = req.freshrss_unread_only {
            updates.push(("freshrss_unread_only", v.to_string()));
        }
        if let Some(v) = req.calendar_enabled {
            updates.push(("calendar_enabled", v.to_string()));
        }
        if let Some(v) = req.calendar_ics_urls {
            updates.push(("calendar_ics_urls", v.trim().to_string()));
        }
        if let Some(v) = req.calendar_max_events {
            updates.push(("calendar_max_events", v.clamp(1, 15).to_string()));
        }
        if let Some(v) = req.language {
            if !matches!(v.as_str(), "auto" | "de" | "en") {
                return Err(AppError::bad_request("Ungültige Sprache"));
            }
            updates.push(("language", v));
        }
        if let Some(v) = req.custom_css {
            if v.len() > CUSTOM_CSS_MAX_BYTES {
                return Err(AppError::bad_request("Eigenes CSS ist zu groß (max. 64 KB)"));
            }
            updates.push(("custom_css", v.trim().to_string()));
        }

        {
            let mut conn = self.conn.lock().expect("DB lock poisoned");
            let tx = conn.transaction()?;
            for (k, v) in updates {
                tx.execute(
                    "INSERT OR REPLACE INTO settings (key, value) VALUES (?1, ?2)",
                    params![k, v],
                )?;
            }
            tx.commit()?;
        }

        self.get_public_settings()
    }

    pub fn get_freshrss_password(&self) -> AppResult<String> {
        Ok(self.get_setting("freshrss_password")?.unwrap_or_default())
    }

    // --- Auth & Sessions ---

    pub fn is_auth_enabled(&self) -> AppResult<bool> {
        let enabled = self.get_setting("auth_enabled")?.unwrap_or_default();
        let hash = self.get_setting("admin_password_hash")?.unwrap_or_default();
        Ok(enabled == "true" && !hash.is_empty())
    }

    pub fn get_password_hash(&self) -> AppResult<String> {
        Ok(self.get_setting("admin_password_hash")?.unwrap_or_default())
    }

    pub fn set_auth(&self, enabled: bool, password_hash: Option<&str>) -> AppResult<()> {
        let mut conn = self.conn.lock().expect("DB lock poisoned");
        let tx = conn.transaction()?;
        tx.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('auth_enabled', ?1)",
            params![if enabled { "true" } else { "false" }],
        )?;
        if let Some(hash) = password_hash {
            tx.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES ('admin_password_hash', ?1)",
                params![hash],
            )?;
        }
        tx.commit()?;
        Ok(())
    }

    pub fn create_session(&self, token: &str, ttl_seconds: i64) -> AppResult<()> {
        let now = Utc::now().timestamp();
        let expires = now + ttl_seconds;
        let conn = self.conn.lock().expect("DB lock poisoned");
        conn.execute("DELETE FROM sessions WHERE expires_at < ?1", params![now])?;
        conn.execute(
            "INSERT INTO sessions (token, created_at, expires_at) VALUES (?1, ?2, ?3)",
            params![token, now, expires],
        )?;
        Ok(())
    }

    pub fn is_session_valid(&self, token: &str) -> AppResult<bool> {
        let now = Utc::now().timestamp();
        let conn = self.conn.lock().expect("DB lock poisoned");
        let valid: Option<i64> = conn
            .query_row(
                "SELECT 1 FROM sessions WHERE token = ?1 AND expires_at > ?2",
                params![token, now],
                |row| row.get(0),
            )
            .optional()?;
        Ok(valid.is_some())
    }

    pub fn delete_session(&self, token: &str) -> AppResult<()> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        conn.execute("DELETE FROM sessions WHERE token = ?1", params![token])?;
        Ok(())
    }

    pub fn clear_all_sessions(&self) -> AppResult<()> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        conn.execute("DELETE FROM sessions", [])?;
        Ok(())
    }

    // --- Workspaces ---

    pub fn list_workspaces(&self) -> AppResult<Vec<Workspace>> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let mut stmt = conn.prepare(
            "SELECT id, name, icon, position, created_at
             FROM workspaces
             ORDER BY position ASC, id ASC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(Workspace {
                id: row.get(0)?,
                name: row.get(1)?,
                icon: row.get(2)?,
                position: row.get(3)?,
                created_at: row.get(4)?,
            })
        })?;
        let mut items = Vec::new();
        for row in rows {
            items.push(row?);
        }
        Ok(items)
    }

    pub fn create_workspace(&self, req: CreateWorkspaceRequest) -> AppResult<Workspace> {
        let name = req.name.trim();
        if name.is_empty() {
            return Err(AppError::bad_request("Workspace-Name darf nicht leer sein"));
        }
        let icon = req.icon.trim().to_string();
        let now = Utc::now().to_rfc3339();

        let conn = self.conn.lock().expect("DB lock poisoned");
        let next_pos: i64 = conn.query_row(
            "SELECT COALESCE(MAX(position) + 1, 0) FROM workspaces",
            [],
            |row| row.get(0),
        )?;
        conn.execute(
            "INSERT INTO workspaces (name, icon, position, created_at) VALUES (?1, ?2, ?3, ?4)",
            params![name, icon, next_pos, now],
        )?;
        let id = conn.last_insert_rowid();
        Ok(Workspace {
            id,
            name: name.to_string(),
            icon,
            position: next_pos,
            created_at: now,
        })
    }

    pub fn update_workspace(&self, id: i64, req: UpdateWorkspaceRequest) -> AppResult<Workspace> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let mut current: Workspace = conn.query_row(
            "SELECT id, name, icon, position, created_at FROM workspaces WHERE id = ?1",
            params![id],
            |row| {
                Ok(Workspace {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    icon: row.get(2)?,
                    position: row.get(3)?,
                    created_at: row.get(4)?,
                })
            },
        )?;

        if let Some(name) = req.name {
            let trimmed = name.trim();
            if trimmed.is_empty() {
                return Err(AppError::bad_request("Workspace-Name darf nicht leer sein"));
            }
            current.name = trimmed.to_string();
        }
        if let Some(icon) = req.icon {
            current.icon = icon.trim().to_string();
        }

        conn.execute(
            "UPDATE workspaces SET name = ?1, icon = ?2 WHERE id = ?3",
            params![current.name, current.icon, id],
        )?;

        Ok(current)
    }

    pub fn delete_workspace(&self, id: i64) -> AppResult<()> {
        let mut conn = self.conn.lock().expect("DB lock poisoned");
        let count: i64 =
            conn.query_row("SELECT COUNT(*) FROM workspaces", [], |row| row.get(0))?;
        if count <= 1 {
            return Err(AppError::bad_request(
                "Der letzte verbleibende Workspace kann nicht gelöscht werden",
            ));
        }

        let tx = conn.transaction()?;
        tx.execute("DELETE FROM categories WHERE workspace_id = ?1", params![id])?;
        let affected = tx.execute("DELETE FROM workspaces WHERE id = ?1", params![id])?;
        if affected == 0 {
            return Err(AppError::not_found("Workspace nicht gefunden"));
        }
        tx.commit()?;
        Ok(())
    }

    pub fn reorder_workspaces(&self, ids: &[i64]) -> AppResult<()> {
        let mut conn = self.conn.lock().expect("DB lock poisoned");
        let tx = conn.transaction()?;
        for (pos, id) in ids.iter().enumerate() {
            tx.execute(
                "UPDATE workspaces SET position = ?1 WHERE id = ?2",
                params![pos as i64, id],
            )?;
        }
        tx.commit()?;
        Ok(())
    }

    // --- Scratchpad ---

    pub fn get_scratchpad(&self) -> AppResult<ScratchpadData> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let content: String = conn
            .query_row(
                "SELECT value FROM settings WHERE key = 'scratchpad_content'",
                [],
                |row| row.get(0),
            )
            .optional()?
            .unwrap_or_default();
        let updated_at: String = conn
            .query_row(
                "SELECT value FROM settings WHERE key = 'scratchpad_updated_at'",
                [],
                |row| row.get(0),
            )
            .optional()?
            .unwrap_or_default();
        Ok(ScratchpadData {
            content,
            updated_at,
        })
    }

    pub fn save_scratchpad(&self, content: &str) -> AppResult<ScratchpadData> {
        if content.len() > 256 * 1024 {
            return Err(AppError::bad_request(
                "Scratchpad darf maximal 256 KB groß sein",
            ));
        }
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().expect("DB lock poisoned");
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('scratchpad_content', ?1)",
            params![content],
        )?;
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('scratchpad_updated_at', ?1)",
            params![&now],
        )?;
        Ok(ScratchpadData {
            content: content.to_string(),
            updated_at: now,
        })
    }

    // --- Healthcheck History (24h Uptime & Sparklines) ---

    pub fn record_healthcheck_samples(
        &self,
        samples: &[(i64, String, Option<u64>, Option<u16>, i64)],
    ) -> AppResult<()> {
        if samples.is_empty() {
            return Ok(());
        }
        let cutoff = Utc::now().timestamp() - 86_400;
        let mut conn = self.conn.lock().expect("DB lock poisoned");
        let tx = conn.transaction()?;
        for (link_id, status, latency_ms, status_code, checked_at) in samples {
            tx.execute(
                "INSERT INTO healthcheck_samples (link_id, status, latency_ms, status_code, checked_at)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![
                    link_id,
                    status,
                    latency_ms.map(|v| v as i64),
                    status_code.map(|v| v as i64),
                    checked_at
                ],
            )?;
        }
        tx.execute(
            "DELETE FROM healthcheck_samples WHERE checked_at < ?1",
            params![cutoff],
        )?;
        tx.commit()?;
        Ok(())
    }

    pub fn load_healthcheck_summaries(
        &self,
        active_ids: &[i64],
    ) -> AppResult<HashMap<i64, LinkHealthStatus>> {
        let mut result = HashMap::new();
        if active_ids.is_empty() {
            return Ok(result);
        }

        let cutoff = Utc::now().timestamp() - 86_400;
        let conn = self.conn.lock().expect("DB lock poisoned");
        let mut stmt = conn.prepare(
            "SELECT status, latency_ms, status_code, checked_at
             FROM healthcheck_samples
             WHERE link_id = ?1 AND checked_at >= ?2
             ORDER BY checked_at ASC, id ASC",
        )?;

        for &link_id in active_ids {
            let rows = stmt.query_map(params![link_id, cutoff], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, Option<i64>>(1)?.map(|v| v.max(0) as u64),
                    row.get::<_, Option<i64>>(2)?.map(|v| v as u16),
                    row.get::<_, i64>(3)?,
                ))
            })?;

            let mut entries = Vec::new();
            for r in rows {
                entries.push(r?);
            }
            if entries.is_empty() {
                continue;
            }

            let sample_count = entries.len();
            let mut up_count = 0usize;
            let mut lat_sum = 0u128;
            let mut lat_count = 0u64;
            let mut min_lat: Option<u64> = None;
            let mut max_lat: Option<u64> = None;

            for (st, lat, _, _) in &entries {
                if st == "up" {
                    up_count += 1;
                    if let Some(ms) = lat {
                        lat_sum += *ms as u128;
                        lat_count += 1;
                        min_lat = Some(min_lat.map_or(*ms, |m| m.min(*ms)));
                        max_lat = Some(max_lat.map_or(*ms, |m| m.max(*ms)));
                    }
                }
            }

            let uptime_pct = ((up_count as f64 / sample_count as f64) * 1000.0).round() / 10.0;
            let avg_latency_ms = if lat_count > 0 {
                Some((lat_sum / lat_count as u128) as u64)
            } else {
                None
            };

            let spark_start = entries.len().saturating_sub(16);
            let sparkline: Vec<Option<u64>> = entries[spark_start..]
                .iter()
                .map(|(st, lat, _, _)| if st == "up" { Some(lat.unwrap_or(1)) } else { None })
                .collect();

            let (last_status, last_lat, last_code, last_ts) = entries.last().unwrap();
            let checked_at = chrono::DateTime::from_timestamp(*last_ts, 0)
                .unwrap_or_else(Utc::now)
                .to_rfc3339();

            result.insert(
                link_id,
                LinkHealthStatus {
                    link_id,
                    status: last_status.clone(),
                    latency_ms: *last_lat,
                    status_code: *last_code,
                    checked_at,
                    uptime_pct: Some(uptime_pct),
                    avg_latency_ms,
                    min_latency_ms: min_lat,
                    max_latency_ms: max_lat,
                    sample_count,
                    sparkline,
                    ssl_days_left: None,
                    ssl_expires_at: None,
                },
            );
        }

        Ok(result)
    }

    // --- Categories ---

    pub fn list_categories(&self) -> AppResult<Vec<Category>> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let mut stmt = conn.prepare(
            "SELECT id, workspace_id, name, icon, position, collapsed, created_at
             FROM categories
             ORDER BY position ASC, id ASC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(Category {
                id: row.get(0)?,
                workspace_id: row.get(1)?,
                name: row.get(2)?,
                icon: row.get(3)?,
                position: row.get(4)?,
                collapsed: row.get::<_, i64>(5)? != 0,
                created_at: row.get(6)?,
            })
        })?;
        let mut items = Vec::new();
        for row in rows {
            items.push(row?);
        }
        Ok(items)
    }

    pub fn create_category(&self, req: CreateCategoryRequest) -> AppResult<Category> {
        let name = req.name.trim();
        if name.is_empty() {
            return Err(AppError::bad_request("Kategoriename darf nicht leer sein"));
        }
        let icon = req.icon.trim().to_string();
        let now = Utc::now().to_rfc3339();

        let conn = self.conn.lock().expect("DB lock poisoned");
        let workspace_id = if let Some(ws_id) = req.workspace_id {
            let exists: Option<i64> = conn
                .query_row("SELECT id FROM workspaces WHERE id = ?1", params![ws_id], |r| {
                    r.get(0)
                })
                .optional()?;
            if exists.is_none() {
                return Err(AppError::bad_request("Workspace existiert nicht"));
            }
            ws_id
        } else {
            conn.query_row(
                "SELECT id FROM workspaces ORDER BY position ASC, id ASC LIMIT 1",
                [],
                |row| row.get(0),
            )?
        };

        let next_pos: i64 = conn.query_row(
            "SELECT COALESCE(MAX(position) + 1, 0) FROM categories WHERE workspace_id = ?1",
            params![workspace_id],
            |row| row.get(0),
        )?;
        conn.execute(
            "INSERT INTO categories (workspace_id, name, icon, position, collapsed, created_at) VALUES (?1, ?2, ?3, ?4, 0, ?5)",
            params![workspace_id, name, icon, next_pos, now],
        )?;
        let id = conn.last_insert_rowid();
        Ok(Category {
            id,
            workspace_id,
            name: name.to_string(),
            icon,
            position: next_pos,
            collapsed: false,
            created_at: now,
        })
    }

    pub fn update_category(&self, id: i64, req: UpdateCategoryRequest) -> AppResult<Category> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let mut current: Category = conn.query_row(
            "SELECT id, workspace_id, name, icon, position, collapsed, created_at FROM categories WHERE id = ?1",
            params![id],
            |row| {
                Ok(Category {
                    id: row.get(0)?,
                    workspace_id: row.get(1)?,
                    name: row.get(2)?,
                    icon: row.get(3)?,
                    position: row.get(4)?,
                    collapsed: row.get::<_, i64>(5)? != 0,
                    created_at: row.get(6)?,
                })
            },
        )?;

        if let Some(ws_id) = req.workspace_id {
            let exists: Option<i64> = conn
                .query_row("SELECT id FROM workspaces WHERE id = ?1", params![ws_id], |r| {
                    r.get(0)
                })
                .optional()?;
            if exists.is_none() {
                return Err(AppError::bad_request("Workspace existiert nicht"));
            }
            current.workspace_id = ws_id;
        }
        if let Some(name) = req.name {
            let trimmed = name.trim();
            if trimmed.is_empty() {
                return Err(AppError::bad_request("Kategoriename darf nicht leer sein"));
            }
            current.name = trimmed.to_string();
        }
        if let Some(icon) = req.icon {
            current.icon = icon.trim().to_string();
        }
        if let Some(collapsed) = req.collapsed {
            current.collapsed = collapsed;
        }

        conn.execute(
            "UPDATE categories SET workspace_id = ?1, name = ?2, icon = ?3, collapsed = ?4 WHERE id = ?5",
            params![
                current.workspace_id,
                current.name,
                current.icon,
                if current.collapsed { 1 } else { 0 },
                id
            ],
        )?;

        Ok(current)
    }

    pub fn delete_category(&self, id: i64) -> AppResult<()> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let affected = conn.execute("DELETE FROM categories WHERE id = ?1", params![id])?;
        if affected == 0 {
            return Err(AppError::not_found("Kategorie nicht gefunden"));
        }
        Ok(())
    }

    pub fn reorder_categories(&self, ids: &[i64]) -> AppResult<()> {
        let mut conn = self.conn.lock().expect("DB lock poisoned");
        let tx = conn.transaction()?;
        for (pos, id) in ids.iter().enumerate() {
            tx.execute(
                "UPDATE categories SET position = ?1 WHERE id = ?2",
                params![pos as i64, id],
            )?;
        }
        tx.commit()?;
        Ok(())
    }

    // --- Links ---

    pub fn list_links(&self) -> AppResult<Vec<LinkItem>> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let mut stmt = conn.prepare(
            "SELECT id, category_id, title, url, description, icon_type, icon_value, icon_original_type, icon_original_value, position, open_in_new_tab, healthcheck_enabled, healthcheck_interval_secs, healthcheck_expected_status, healthcheck_keyword, created_at
             FROM links
             ORDER BY category_id ASC, position ASC, id ASC",
        )?;
        let rows = stmt.query_map([], |row| {
            let new_tab: Option<i64> = row.get(10)?;
            let hc: i64 = row.get(11)?;
            let interval: i64 = row.get(12)?;
            let expected: Option<i64> = row.get(13)?;
            Ok(LinkItem {
                id: row.get(0)?,
                category_id: row.get(1)?,
                title: row.get(2)?,
                url: row.get(3)?,
                description: row.get(4)?,
                icon_type: row.get(5)?,
                icon_value: row.get(6)?,
                icon_original_type: row.get(7)?,
                icon_original_value: row.get(8)?,
                position: row.get(9)?,
                open_in_new_tab: new_tab.map(|v| v != 0),
                healthcheck_enabled: hc != 0,
                healthcheck_interval_secs: interval.clamp(15, 3600),
                healthcheck_expected_status: expected.and_then(|v| u16::try_from(v).ok()),
                healthcheck_keyword: row.get(14)?,
                created_at: row.get(15)?,
            })
        })?;
        let mut items = Vec::new();
        for row in rows {
            items.push(row?);
        }
        Ok(items)
    }

    pub fn list_healthcheck_links(&self) -> AppResult<Vec<HealthcheckTarget>> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let mut stmt = conn.prepare(
            "SELECT id, url, healthcheck_interval_secs, healthcheck_expected_status, healthcheck_keyword
             FROM links WHERE healthcheck_enabled = 1 ORDER BY id ASC",
        )?;
        let rows = stmt.query_map([], |row| {
            let interval: i64 = row.get(2)?;
            let expected: Option<i64> = row.get(3)?;
            Ok(HealthcheckTarget {
                id: row.get(0)?,
                url: row.get(1)?,
                interval_secs: interval.clamp(15, 3600),
                expected_status: expected.and_then(|v| u16::try_from(v).ok()),
                keyword: row.get(4)?,
            })
        })?;
        let mut items = Vec::new();
        for row in rows {
            items.push(row?);
        }
        Ok(items)
    }

    pub fn create_link(&self, req: CreateLinkRequest) -> AppResult<LinkItem> {
        let title = req.title.trim();
        let url = req.url.trim();
        if title.is_empty() {
            return Err(AppError::bad_request("Titel darf nicht leer sein"));
        }
        validate_link_url(url)?;
        validate_icon(&req.icon_type, &req.icon_value)?;
        let interval_secs = req.healthcheck_interval_secs.unwrap_or(45).clamp(15, 3600);
        if let Some(code) = req.healthcheck_expected_status {
            if !(100..=599).contains(&code) {
                return Err(AppError::bad_request(
                    "Erwarteter HTTP-Status muss zwischen 100 und 599 liegen",
                ));
            }
        }
        let keyword: String = req.healthcheck_keyword.trim().chars().take(120).collect();

        let conn = self.conn.lock().expect("DB lock poisoned");
        let cat_exists: Option<i64> = conn
            .query_row(
                "SELECT id FROM categories WHERE id = ?1",
                params![req.category_id],
                |row| row.get(0),
            )
            .optional()?;
        if cat_exists.is_none() {
            return Err(AppError::bad_request("Kategorie existiert nicht"));
        }

        let next_pos: i64 = conn.query_row(
            "SELECT COALESCE(MAX(position) + 1, 0) FROM links WHERE category_id = ?1",
            params![req.category_id],
            |row| row.get(0),
        )?;

        let now = Utc::now().to_rfc3339();
        let description = req.description.trim().to_string();
        let icon_value = req.icon_value.trim().to_string();
        let new_tab_int = req.open_in_new_tab.map(|b| if b { 1i64 } else { 0i64 });
        let hc_int = if req.healthcheck_enabled { 1i64 } else { 0i64 };
        let expected_int = req.healthcheck_expected_status.map(|v| v as i64);

        conn.execute(
            "INSERT INTO links (category_id, title, url, description, icon_type, icon_value, icon_original_type, icon_original_value, position, open_in_new_tab, healthcheck_enabled, healthcheck_interval_secs, healthcheck_expected_status, healthcheck_keyword, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, NULL, NULL, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
            params![
                req.category_id,
                title,
                url,
                description,
                req.icon_type,
                icon_value,
                next_pos,
                new_tab_int,
                hc_int,
                interval_secs,
                expected_int,
                keyword,
                now
            ],
        )?;
        let id = conn.last_insert_rowid();

        Ok(LinkItem {
            id,
            category_id: req.category_id,
            title: title.to_string(),
            url: url.to_string(),
            description,
            icon_type: req.icon_type,
            icon_value,
            icon_original_type: None,
            icon_original_value: None,
            position: next_pos,
            open_in_new_tab: req.open_in_new_tab,
            healthcheck_enabled: req.healthcheck_enabled,
            healthcheck_interval_secs: interval_secs,
            healthcheck_expected_status: req.healthcheck_expected_status,
            healthcheck_keyword: keyword,
            created_at: now,
        })
    }

    pub fn update_link(&self, id: i64, req: UpdateLinkRequest) -> AppResult<LinkItem> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let mut current: LinkItem = conn.query_row(
            "SELECT id, category_id, title, url, description, icon_type, icon_value, icon_original_type, icon_original_value, position, open_in_new_tab, healthcheck_enabled, healthcheck_interval_secs, healthcheck_expected_status, healthcheck_keyword, created_at
             FROM links WHERE id = ?1",
            params![id],
            |row| {
                let new_tab: Option<i64> = row.get(10)?;
                let hc: i64 = row.get(11)?;
                let interval: i64 = row.get(12)?;
                let expected: Option<i64> = row.get(13)?;
                Ok(LinkItem {
                    id: row.get(0)?,
                    category_id: row.get(1)?,
                    title: row.get(2)?,
                    url: row.get(3)?,
                    description: row.get(4)?,
                    icon_type: row.get(5)?,
                    icon_value: row.get(6)?,
                    icon_original_type: row.get(7)?,
                    icon_original_value: row.get(8)?,
                    position: row.get(9)?,
                    open_in_new_tab: new_tab.map(|v| v != 0),
                    healthcheck_enabled: hc != 0,
                    healthcheck_interval_secs: interval.clamp(15, 3600),
                    healthcheck_expected_status: expected.and_then(|v| u16::try_from(v).ok()),
                    healthcheck_keyword: row.get(14)?,
                    created_at: row.get(15)?,
                })
            },
        )?;

        if let Some(cat_id) = req.category_id {
            let cat_exists: Option<i64> = conn
                .query_row(
                    "SELECT id FROM categories WHERE id = ?1",
                    params![cat_id],
                    |row| row.get(0),
                )
                .optional()?;
            if cat_exists.is_none() {
                return Err(AppError::bad_request("Kategorie existiert nicht"));
            }
            if cat_id != current.category_id {
                let next_pos: i64 = conn.query_row(
                    "SELECT COALESCE(MAX(position) + 1, 0) FROM links WHERE category_id = ?1",
                    params![cat_id],
                    |row| row.get(0),
                )?;
                current.category_id = cat_id;
                current.position = next_pos;
            }
        }
        if let Some(title) = req.title {
            let trimmed = title.trim();
            if trimmed.is_empty() {
                return Err(AppError::bad_request("Titel darf nicht leer sein"));
            }
            current.title = trimmed.to_string();
        }
        if let Some(url) = req.url {
            let trimmed = url.trim();
            validate_link_url(trimmed)?;
            current.url = trimmed.to_string();
        }
        if let Some(description) = req.description {
            current.description = description.trim().to_string();
        }
        if let Some(icon_type) = req.icon_type {
            current.icon_type = icon_type;
        }
        if let Some(icon_value) = req.icon_value {
            current.icon_value = icon_value.trim().to_string();
        }
        validate_icon(&current.icon_type, &current.icon_value)?;

        if req.clear_icon_original {
            current.icon_original_type = None;
            current.icon_original_value = None;
        } else if let (Some(orig_type), Some(orig_val)) =
            (req.icon_original_type, req.icon_original_value)
        {
            validate_icon(&orig_type, orig_val.trim())?;
            current.icon_original_type = Some(orig_type);
            current.icon_original_value = Some(orig_val.trim().to_string());
        }

        if let Some(open_in_new_tab) = req.open_in_new_tab {
            current.open_in_new_tab = open_in_new_tab;
        }
        if let Some(healthcheck_enabled) = req.healthcheck_enabled {
            current.healthcheck_enabled = healthcheck_enabled;
        }
        if let Some(interval) = req.healthcheck_interval_secs {
            current.healthcheck_interval_secs = interval.clamp(15, 3600);
        }
        if let Some(expected_opt) = req.healthcheck_expected_status {
            if let Some(code) = expected_opt {
                if !(100..=599).contains(&code) {
                    return Err(AppError::bad_request(
                        "Erwarteter HTTP-Status muss zwischen 100 und 599 liegen",
                    ));
                }
            }
            current.healthcheck_expected_status = expected_opt;
        }
        if let Some(kw) = req.healthcheck_keyword {
            current.healthcheck_keyword = kw.trim().chars().take(120).collect();
        }

        let new_tab_int = current.open_in_new_tab.map(|b| if b { 1i64 } else { 0i64 });
        let hc_int = if current.healthcheck_enabled { 1i64 } else { 0i64 };
        let expected_int = current.healthcheck_expected_status.map(|v| v as i64);

        conn.execute(
            "UPDATE links
             SET category_id = ?1, title = ?2, url = ?3, description = ?4,
                 icon_type = ?5, icon_value = ?6, icon_original_type = ?7, icon_original_value = ?8,
                 position = ?9, open_in_new_tab = ?10, healthcheck_enabled = ?11,
                 healthcheck_interval_secs = ?12, healthcheck_expected_status = ?13, healthcheck_keyword = ?14
             WHERE id = ?15",
            params![
                current.category_id,
                current.title,
                current.url,
                current.description,
                current.icon_type,
                current.icon_value,
                current.icon_original_type,
                current.icon_original_value,
                current.position,
                new_tab_int,
                hc_int,
                current.healthcheck_interval_secs,
                expected_int,
                current.healthcheck_keyword,
                id
            ],
        )?;

        Ok(current)
    }

    pub fn delete_link(&self, id: i64) -> AppResult<()> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let affected = conn.execute("DELETE FROM links WHERE id = ?1", params![id])?;
        if affected == 0 {
            return Err(AppError::not_found("Link nicht gefunden"));
        }
        Ok(())
    }

    pub fn reorder_links(&self, items: &[ReorderLinkEntry]) -> AppResult<()> {
        let mut conn = self.conn.lock().expect("DB lock poisoned");
        let tx = conn.transaction()?;
        for item in items {
            tx.execute(
                "UPDATE links SET category_id = ?1, position = ?2 WHERE id = ?3",
                params![item.category_id, item.position, item.id],
            )?;
        }
        tx.commit()?;
        Ok(())
    }

    // --- Custom Bangs ---

    pub fn list_bangs(&self) -> AppResult<Vec<CustomBang>> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let mut stmt = conn.prepare(
            "SELECT id, trigger, label, url_template, description, created_at
             FROM custom_bangs
             ORDER BY trigger ASC, id ASC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(CustomBang {
                id: row.get(0)?,
                trigger: row.get(1)?,
                label: row.get(2)?,
                url_template: row.get(3)?,
                description: row.get(4)?,
                created_at: row.get(5)?,
            })
        })?;
        let mut items = Vec::new();
        for row in rows {
            items.push(row?);
        }
        Ok(items)
    }

    pub fn create_bang(&self, req: CreateBangRequest) -> AppResult<CustomBang> {
        let trigger = normalize_bang_trigger(&req.trigger)?;
        let label = req.label.trim();
        if label.is_empty() {
            return Err(AppError::bad_request("Name darf nicht leer sein"));
        }
        let url_template = req.url_template.trim();
        validate_url_template(url_template)?;
        let description = req.description.trim().to_string();
        let now = Utc::now().to_rfc3339();

        let conn = self.conn.lock().expect("DB lock poisoned");
        let dup: Option<i64> = conn
            .query_row(
                "SELECT id FROM custom_bangs WHERE trigger = ?1",
                params![&trigger],
                |row| row.get(0),
            )
            .optional()?;
        if dup.is_some() {
            return Err(AppError::bad_request(format!(
                "Der Befehl „{trigger}“ existiert bereits"
            )));
        }

        conn.execute(
            "INSERT INTO custom_bangs (trigger, label, url_template, description, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![trigger, label, url_template, description, now],
        )?;
        let id = conn.last_insert_rowid();

        Ok(CustomBang {
            id,
            trigger,
            label: label.to_string(),
            url_template: url_template.to_string(),
            description,
            created_at: now,
        })
    }

    pub fn update_bang(&self, id: i64, req: UpdateBangRequest) -> AppResult<CustomBang> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let mut current: CustomBang = conn.query_row(
            "SELECT id, trigger, label, url_template, description, created_at
             FROM custom_bangs WHERE id = ?1",
            params![id],
            |row| {
                Ok(CustomBang {
                    id: row.get(0)?,
                    trigger: row.get(1)?,
                    label: row.get(2)?,
                    url_template: row.get(3)?,
                    description: row.get(4)?,
                    created_at: row.get(5)?,
                })
            },
        )?;

        if let Some(trigger_raw) = req.trigger {
            let trigger = normalize_bang_trigger(&trigger_raw)?;
            let dup: Option<i64> = conn
                .query_row(
                    "SELECT id FROM custom_bangs WHERE trigger = ?1 AND id != ?2",
                    params![&trigger, id],
                    |row| row.get(0),
                )
                .optional()?;
            if dup.is_some() {
                return Err(AppError::bad_request(format!(
                    "Der Befehl „{trigger}“ existiert bereits"
                )));
            }
            current.trigger = trigger;
        }
        if let Some(label) = req.label {
            let trimmed = label.trim();
            if trimmed.is_empty() {
                return Err(AppError::bad_request("Name darf nicht leer sein"));
            }
            current.label = trimmed.to_string();
        }
        if let Some(url_template) = req.url_template {
            let trimmed = url_template.trim();
            validate_url_template(trimmed)?;
            current.url_template = trimmed.to_string();
        }
        if let Some(description) = req.description {
            current.description = description.trim().to_string();
        }

        conn.execute(
            "UPDATE custom_bangs SET trigger = ?1, label = ?2, url_template = ?3, description = ?4 WHERE id = ?5",
            params![
                current.trigger,
                current.label,
                current.url_template,
                current.description,
                id
            ],
        )?;

        Ok(current)
    }

    pub fn delete_bang(&self, id: i64) -> AppResult<()> {
        let conn = self.conn.lock().expect("DB lock poisoned");
        let affected = conn.execute("DELETE FROM custom_bangs WHERE id = ?1", params![id])?;
        if affected == 0 {
            return Err(AppError::not_found("Befehl nicht gefunden"));
        }
        Ok(())
    }

    // --- Browser Bookmarks Batch Import ---

    pub fn import_bookmarks(
        &self,
        req: BookmarkImportRequest,
    ) -> AppResult<BookmarkImportResponse> {
        let now = Utc::now().to_rfc3339();
        let mut conn = self.conn.lock().expect("DB lock poisoned");
        let tx = conn.transaction()?;

        let target_ws_id: i64 = if let Some(ws_id) = req.workspace_id {
            let exists: Option<i64> = tx
                .query_row("SELECT id FROM workspaces WHERE id = ?1", params![ws_id], |r| {
                    r.get(0)
                })
                .optional()?;
            if exists.is_none() {
                return Err(AppError::bad_request("Workspace existiert nicht"));
            }
            ws_id
        } else {
            tx.query_row(
                "SELECT id FROM workspaces ORDER BY position ASC, id ASC LIMIT 1",
                [],
                |row| row.get(0),
            )?
        };

        // Bestehende Kategorien im Ziel-Workspace (lowercase Name -> id) laden
        let mut existing_cats: HashMap<String, i64> = HashMap::new();
        {
            let mut stmt = tx.prepare("SELECT id, name FROM categories WHERE workspace_id = ?1")?;
            let rows = stmt.query_map(params![target_ws_id], |row| {
                Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?))
            })?;
            for row in rows {
                let (id, name) = row?;
                existing_cats.insert(name.trim().to_lowercase(), id);
            }
        }

        let mut next_cat_pos: i64 = tx.query_row(
            "SELECT COALESCE(MAX(position) + 1, 0) FROM categories WHERE workspace_id = ?1",
            params![target_ws_id],
            |row| row.get(0),
        )?;

        let mut imported_categories = 0usize;
        let mut imported_links = 0usize;

        for cat in req.categories {
            let valid_links: Vec<_> = cat
                .links
                .into_iter()
                .filter(|l| {
                    !l.title.trim().is_empty() && validate_link_url(l.url.trim()).is_ok()
                })
                .collect();
            if valid_links.is_empty() {
                continue;
            }

            let cat_name = {
                let t = cat.name.trim();
                if t.is_empty() { "Importiert" } else { t }
            };
            let key = cat_name.to_lowercase();
            let cat_id = if let Some(&id) = existing_cats.get(&key) {
                id
            } else {
                let icon = if cat.icon.trim().is_empty() {
                    "🔖".to_string()
                } else {
                    cat.icon.trim().to_string()
                };
                tx.execute(
                    "INSERT INTO categories (workspace_id, name, icon, position, collapsed, created_at) VALUES (?1, ?2, ?3, ?4, 0, ?5)",
                    params![target_ws_id, cat_name, icon, next_cat_pos, &now],
                )?;
                let id = tx.last_insert_rowid();
                next_cat_pos += 1;
                existing_cats.insert(key, id);
                imported_categories += 1;
                id
            };

            let mut next_link_pos: i64 = tx.query_row(
                "SELECT COALESCE(MAX(position) + 1, 0) FROM links WHERE category_id = ?1",
                params![cat_id],
                |row| row.get(0),
            )?;

            for link in valid_links {
                tx.execute(
                    "INSERT INTO links (category_id, title, url, description, icon_type, icon_value, icon_original_type, icon_original_value, position, open_in_new_tab, healthcheck_enabled, created_at)
                     VALUES (?1, ?2, ?3, ?4, 'initials', '', NULL, NULL, ?5, NULL, 0, ?6)",
                    params![
                        cat_id,
                        link.title.trim(),
                        link.url.trim(),
                        link.description.trim(),
                        next_link_pos,
                        &now
                    ],
                )?;
                next_link_pos += 1;
                imported_links += 1;
            }
        }

        tx.commit()?;
        Ok(BookmarkImportResponse {
            imported_categories,
            imported_links,
        })
    }

    // --- Export / Import ---

    pub fn export_all(&self) -> AppResult<ExportPayload> {
        let settings = self.get_public_settings()?;
        let workspaces = self.list_workspaces()?;
        let categories = self.list_categories()?;
        let links = self.list_links()?;
        let bangs = self.list_bangs()?;
        let scratch = self.get_scratchpad()?;

        let ws_name_by_id: HashMap<i64, String> = workspaces
            .iter()
            .map(|w| (w.id, w.name.clone()))
            .collect();

        let export_workspaces = workspaces
            .into_iter()
            .map(|w| ExportWorkspace {
                name: w.name,
                icon: w.icon,
            })
            .collect();

        let export_cats = categories
            .into_iter()
            .map(|cat| {
                let cat_links = links
                    .iter()
                    .filter(|l| l.category_id == cat.id)
                    .map(|l| ExportLink {
                        title: l.title.clone(),
                        url: l.url.clone(),
                        description: l.description.clone(),
                        icon_type: l.icon_type.clone(),
                        icon_value: l.icon_value.clone(),
                        icon_original_type: l.icon_original_type.clone(),
                        icon_original_value: l.icon_original_value.clone(),
                        open_in_new_tab: l.open_in_new_tab,
                        healthcheck_enabled: l.healthcheck_enabled,
                        healthcheck_interval_secs: l.healthcheck_interval_secs,
                        healthcheck_expected_status: l.healthcheck_expected_status,
                        healthcheck_keyword: l.healthcheck_keyword.clone(),
                    })
                    .collect();
                ExportCategory {
                    name: cat.name,
                    icon: cat.icon,
                    collapsed: cat.collapsed,
                    workspace: ws_name_by_id.get(&cat.workspace_id).cloned(),
                    links: cat_links,
                }
            })
            .collect();

        let export_bangs = bangs
            .into_iter()
            .map(|b| ExportBang {
                trigger: b.trigger,
                label: b.label,
                url_template: b.url_template,
                description: b.description,
            })
            .collect();

        Ok(ExportPayload {
            version: 2,
            exported_at: Utc::now().to_rfc3339(),
            settings,
            workspaces: export_workspaces,
            categories: export_cats,
            custom_bangs: export_bangs,
            scratchpad: if scratch.content.is_empty() {
                None
            } else {
                Some(scratch.content)
            },
        })
    }

    pub fn import_all(&self, payload: ExportPayload) -> AppResult<()> {
        // Validate links before modifying database
        for cat in &payload.categories {
            if cat.name.trim().is_empty() {
                return Err(AppError::bad_request("Import enthält leeren Kategorienamen"));
            }
            for link in &cat.links {
                if link.title.trim().is_empty() {
                    return Err(AppError::bad_request("Import enthält leeren Link-Titel"));
                }
                validate_link_url(link.url.trim())?;
                validate_icon(&link.icon_type, &link.icon_value)?;
            }
        }
        for bang in &payload.custom_bangs {
            normalize_bang_trigger(&bang.trigger)?;
            if bang.label.trim().is_empty() {
                return Err(AppError::bad_request("Import enthält leeren Befehlsnamen"));
            }
            validate_url_template(bang.url_template.trim())?;
        }

        // Update visual settings (do NOT overwrite auth settings via import)
        self.update_settings(UpdateSettingsRequest {
            site_title: Some(payload.settings.site_title),
            site_subtitle: Some(payload.settings.site_subtitle),
            layout: Some(payload.settings.layout),
            theme: Some(payload.settings.theme),
            accent_color: Some(payload.settings.accent_color),
            tile_size: Some(payload.settings.tile_size),
            columns: Some(payload.settings.columns),
            background_type: Some(payload.settings.background_type),
            background_value: Some(payload.settings.background_value),
            background_blur: Some(payload.settings.background_blur),
            background_opacity: Some(payload.settings.background_opacity),
            search_enabled: Some(payload.settings.search_enabled),
            search_engine: Some(payload.settings.search_engine),
            search_custom_url: Some(payload.settings.search_custom_url),
            open_links_in_new_tab: Some(payload.settings.open_links_in_new_tab),
            show_clock: Some(payload.settings.show_clock),
            weather_enabled: Some(payload.settings.weather_enabled),
            weather_location: Some(payload.settings.weather_location),
            weather_unit: Some(payload.settings.weather_unit),
            weather_position: Some(payload.settings.weather_position),
            rss_enabled: Some(payload.settings.rss_enabled),
            rss_feeds: Some(payload.settings.rss_feeds),
            rss_max_items: Some(payload.settings.rss_max_items),
            freshrss_enabled: Some(payload.settings.freshrss_enabled),
            freshrss_url: Some(payload.settings.freshrss_url),
            freshrss_username: Some(payload.settings.freshrss_username),
            freshrss_password: None,
            freshrss_feed_ids: Some(payload.settings.freshrss_feed_ids),
            freshrss_unread_only: Some(payload.settings.freshrss_unread_only),
            calendar_enabled: Some(payload.settings.calendar_enabled),
            calendar_ics_urls: Some(payload.settings.calendar_ics_urls),
            calendar_max_events: Some(payload.settings.calendar_max_events),
            language: Some(payload.settings.language),
            custom_css: Some(payload.settings.custom_css),
        })?;

        let now = Utc::now().to_rfc3339();
        let mut conn = self.conn.lock().expect("DB lock poisoned");
        let tx = conn.transaction()?;
        tx.execute("DELETE FROM links", [])?;
        tx.execute("DELETE FROM categories", [])?;
        tx.execute("DELETE FROM workspaces", [])?;

        let mut ws_id_by_name: HashMap<String, i64> = HashMap::new();
        let mut default_ws_id: Option<i64> = None;

        if payload.workspaces.is_empty() {
            tx.execute(
                "INSERT INTO workspaces (name, icon, position, created_at) VALUES ('Homelab', '🖥️', 0, ?1)",
                params![&now],
            )?;
            let id = tx.last_insert_rowid();
            ws_id_by_name.insert("homelab".to_string(), id);
            default_ws_id = Some(id);
        } else {
            for (pos, ws) in payload.workspaces.into_iter().enumerate() {
                let name = if ws.name.trim().is_empty() {
                    format!("Workspace {}", pos + 1)
                } else {
                    ws.name.trim().to_string()
                };
                tx.execute(
                    "INSERT INTO workspaces (name, icon, position, created_at) VALUES (?1, ?2, ?3, ?4)",
                    params![&name, ws.icon.trim(), pos as i64, &now],
                )?;
                let id = tx.last_insert_rowid();
                ws_id_by_name.insert(name.to_lowercase(), id);
                if default_ws_id.is_none() {
                    default_ws_id = Some(id);
                }
            }
        }
        let fallback_ws_id = default_ws_id.unwrap_or(1);

        for (c_pos, cat) in payload.categories.into_iter().enumerate() {
            let ws_id = cat
                .workspace
                .as_deref()
                .and_then(|n| ws_id_by_name.get(&n.trim().to_lowercase()).copied())
                .unwrap_or(fallback_ws_id);

            tx.execute(
                "INSERT INTO categories (workspace_id, name, icon, position, collapsed, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![
                    ws_id,
                    cat.name.trim(),
                    cat.icon.trim(),
                    c_pos as i64,
                    if cat.collapsed { 1 } else { 0 },
                    &now
                ],
            )?;
            let cat_id = tx.last_insert_rowid();

            for (l_pos, link) in cat.links.into_iter().enumerate() {
                let new_tab_int = link.open_in_new_tab.map(|b| if b { 1i64 } else { 0i64 });
                let hc_int = if link.healthcheck_enabled { 1i64 } else { 0i64 };
                let interval_secs = link.healthcheck_interval_secs.clamp(15, 3600);
                let expected_int = link.healthcheck_expected_status.map(|v| v as i64);
                tx.execute(
                    "INSERT INTO links (category_id, title, url, description, icon_type, icon_value, icon_original_type, icon_original_value, position, open_in_new_tab, healthcheck_enabled, healthcheck_interval_secs, healthcheck_expected_status, healthcheck_keyword, created_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)",
                    params![
                        cat_id,
                        link.title.trim(),
                        link.url.trim(),
                        link.description.trim(),
                        link.icon_type,
                        link.icon_value.trim(),
                        link.icon_original_type,
                        link.icon_original_value,
                        l_pos as i64,
                        new_tab_int,
                        hc_int,
                        interval_secs,
                        expected_int,
                        link.healthcheck_keyword.trim(),
                        &now
                    ],
                )?;
            }
        }

        if !payload.custom_bangs.is_empty() {
            tx.execute("DELETE FROM custom_bangs", [])?;
            for bang in payload.custom_bangs {
                let trigger = normalize_bang_trigger(&bang.trigger)?;
                tx.execute(
                    "INSERT OR REPLACE INTO custom_bangs (trigger, label, url_template, description, created_at)
                     VALUES (?1, ?2, ?3, ?4, ?5)",
                    params![
                        trigger,
                        bang.label.trim(),
                        bang.url_template.trim(),
                        bang.description.trim(),
                        &now
                    ],
                )?;
            }
        }

        if let Some(scratch) = payload.scratchpad {
            tx.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES ('scratchpad_content', ?1)",
                params![scratch],
            )?;
            tx.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES ('scratchpad_updated_at', ?1)",
                params![&now],
            )?;
        }

        tx.commit()?;
        Ok(())
    }
}

pub fn normalize_bang_trigger(raw: &str) -> AppResult<String> {
    let trimmed = raw.trim().to_lowercase();
    let bare = trimmed.strip_prefix('!').unwrap_or(&trimmed);
    if bare.is_empty() || bare.len() > 24 {
        return Err(AppError::bad_request(
            "Befehlskürzel muss zwischen 1 und 24 Zeichen lang sein",
        ));
    }
    if !bare
        .bytes()
        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || matches!(b, b'-' | b'_'))
    {
        return Err(AppError::bad_request(
            "Befehlskürzel darf nur Kleinbuchstaben, Ziffern, - und _ enthalten",
        ));
    }
    Ok(format!("!{bare}"))
}

pub fn validate_url_template(url_template: &str) -> AppResult<()> {
    let test_url = url_template.replace("{query}", "test");
    validate_link_url(&test_url)
}

pub fn validate_link_url(url: &str) -> AppResult<()> {
    if url.is_empty() {
        return Err(AppError::bad_request("URL darf nicht leer sein"));
    }
    let parsed = url::Url::parse(url)
        .map_err(|_| AppError::bad_request("Ungültige URL (z. B. https://... oder http://...)"))?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err(AppError::bad_request(
            "Nur http:// und https:// URLs sind erlaubt",
        ));
    }
    Ok(())
}

pub fn validate_icon(icon_type: &str, icon_value: &str) -> AppResult<()> {
    match icon_type {
        "initials" => Ok(()),
        "upload" => {
            if icon_value.contains("..") || icon_value.contains('/') || icon_value.contains('\\') {
                return Err(AppError::bad_request("Ungültiger Icon-Dateiname"));
            }
            Ok(())
        }
        "url" => {
            if !icon_value.trim().is_empty() {
                validate_link_url(icon_value.trim())?;
            }
            Ok(())
        }
        _ => Err(AppError::bad_request("Ungültiger Icon-Typ")),
    }
}
