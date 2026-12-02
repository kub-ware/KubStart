use std::path::Path;
use std::sync::{Arc, RwLock};
use std::time::{Duration, Instant};

use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::error::{AppError, AppResult};
use crate::favicon::detect_icon_extension;
use crate::models::UploadedFileResponse;

const INDEX_URLS: [&str; 2] = [
    "https://cdn.jsdelivr.net/gh/selfhst/icons@main/index.json",
    "https://raw.githubusercontent.com/selfhst/icons/main/index.json",
];

const CDN_BASE: &str = "https://cdn.jsdelivr.net/gh/selfhst/icons@main";
const RAW_BASE: &str = "https://raw.githubusercontent.com/selfhst/icons/main";
const CACHE_TTL: Duration = Duration::from_secs(6 * 60 * 60);
const MAX_IMPORT_BYTES: usize = 5 * 1024 * 1024;
const DEFAULT_LIMIT: usize = 60;
const MAX_LIMIT: usize = 200;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SelfhstIcon {
    pub name: String,
    pub reference: String,
    pub category: String,
    pub tags: Vec<String>,
    pub svg: bool,
    pub png: bool,
    pub webp: bool,
    pub light: bool,
    pub dark: bool,
    pub preferred_format: String,
    pub urls: SelfhstIconUrls,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SelfhstIconUrls {
    pub default: String,
    pub light: Option<String>,
    pub dark: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SelfhstSearchResponse {
    pub total: usize,
    pub catalog_total: usize,
    pub offset: usize,
    pub limit: usize,
    pub categories: Vec<String>,
    pub items: Vec<SelfhstIcon>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct SelfhstImportRequest {
    pub reference: String,
    #[serde(default = "default_variant")]
    pub variant: String,
    #[serde(default)]
    pub format: Option<String>,
}

fn default_variant() -> String {
    "default".to_string()
}

struct CachedCatalog {
    fetched_at: Instant,
    icons: Vec<SelfhstIcon>,
    categories: Vec<String>,
}

#[derive(Clone, Default)]
pub struct SelfhstCatalog {
    cache: Arc<RwLock<Option<CachedCatalog>>>,
}

impl SelfhstCatalog {
    pub fn new() -> Self {
        Self::default()
    }

    #[cfg(test)]
    pub fn with_icons(icons: Vec<SelfhstIcon>) -> Self {
        let categories = collect_categories(&icons);
        Self {
            cache: Arc::new(RwLock::new(Some(CachedCatalog {
                fetched_at: Instant::now(),
                icons,
                categories,
            }))),
        }
    }

    pub async fn search(
        &self,
        query: &str,
        category: &str,
        offset: usize,
        limit: usize,
        force_refresh: bool,
    ) -> AppResult<SelfhstSearchResponse> {
        let (icons, categories) = self.load_catalog(force_refresh).await?;
        let catalog_total = icons.len();
        let effective_limit = if limit == 0 {
            DEFAULT_LIMIT
        } else {
            limit.min(MAX_LIMIT)
        };

        let q = query.trim().to_lowercase();
        let cat_filter = category.trim().to_lowercase();

        let mut scored: Vec<(u32, usize)> = Vec::new();
        for (idx, icon) in icons.iter().enumerate() {
            if !cat_filter.is_empty() && icon.category.to_lowercase() != cat_filter {
                continue;
            }
            if q.is_empty() {
                scored.push((0, idx));
            } else if let Some(score) = match_score(icon, &q) {
                scored.push((score, idx));
            }
        }

        if !q.is_empty() {
            scored.sort_by(|a, b| {
                a.0.cmp(&b.0)
                    .then_with(|| icons[a.1].name.to_lowercase().cmp(&icons[b.1].name.to_lowercase()))
            });
        }

        let total = scored.len();
        let items = scored
            .into_iter()
            .skip(offset)
            .take(effective_limit)
            .map(|(_, idx)| icons[idx].clone())
            .collect();

        Ok(SelfhstSearchResponse {
            total,
            catalog_total,
            offset,
            limit: effective_limit,
            categories,
            items,
        })
    }

    async fn load_catalog(&self, force_refresh: bool) -> AppResult<(Vec<SelfhstIcon>, Vec<String>)> {
        if !force_refresh {
            if let Ok(guard) = self.cache.read() {
                if let Some(ref cached) = *guard {
                    if cached.fetched_at.elapsed() < CACHE_TTL {
                        return Ok((cached.icons.clone(), cached.categories.clone()));
                    }
                }
            }
        }

        match fetch_remote_index().await {
            Ok(icons) => {
                let categories = collect_categories(&icons);
                if let Ok(mut guard) = self.cache.write() {
                    *guard = Some(CachedCatalog {
                        fetched_at: Instant::now(),
                        icons: icons.clone(),
                        categories: categories.clone(),
                    });
                }
                Ok((icons, categories))
            }
            Err(err) => {
                // Bei Netzwerkfehler auf ggf. abgelaufenen Cache zurückfallen
                if let Ok(guard) = self.cache.read() {
                    if let Some(ref cached) = *guard {
                        tracing::warn!(
                            "selfh.st/icons Katalog-Aktualisierung fehlgeschlagen, verwende Cache: {err:?}"
                        );
                        return Ok((cached.icons.clone(), cached.categories.clone()));
                    }
                }
                Err(err)
            }
        }
    }
}

pub async fn import_selfhst_icon(
    req: &SelfhstImportRequest,
    icons_dir: &Path,
) -> AppResult<UploadedFileResponse> {
    let reference = validate_reference(&req.reference)?;
    let variant = normalize_variant(&req.variant)?;
    let requested_format = match req.format.as_deref() {
        Some(f) if !f.trim().is_empty() => Some(normalize_format(f)?),
        _ => None,
    };

    let slug = match variant {
        "light" => format!("{reference}-light"),
        "dark" => format!("{reference}-dark"),
        _ => reference.to_string(),
    };

    let mut formats_to_try: Vec<&'static str> = Vec::new();
    if let Some(fmt) = requested_format {
        formats_to_try.push(fmt);
    }
    for fallback in ["svg", "png", "webp"] {
        if !formats_to_try.contains(&fallback) {
            formats_to_try.push(fallback);
        }
    }

    let client = build_http_client(12)?;

    let mut last_error = String::new();
    for fmt in formats_to_try {
        for base in [CDN_BASE, RAW_BASE] {
            let url = format!("{base}/{fmt}/{slug}.{fmt}");
            let resp = match client.get(&url).send().await {
                Ok(r) => r,
                Err(e) => {
                    last_error = format!("Verbindungsfehler: {e}");
                    continue;
                }
            };

            if !resp.status().is_success() {
                last_error = format!("HTTP {}", resp.status().as_u16());
                continue;
            }

            let content_type = resp
                .headers()
                .get(reqwest::header::CONTENT_TYPE)
                .and_then(|v| v.to_str().ok())
                .unwrap_or("")
                .to_lowercase();

            let bytes = match resp.bytes().await {
                Ok(b) => b,
                Err(e) => {
                    last_error = format!("Lesefehler: {e}");
                    continue;
                }
            };

            if bytes.is_empty() || bytes.len() > MAX_IMPORT_BYTES {
                last_error = "Ungültige Dateigröße".to_string();
                continue;
            }

            let Some(ext) = detect_icon_extension(&bytes, &content_type, &url) else {
                last_error = "Nicht unterstütztes Bildformat".to_string();
                continue;
            };

            std::fs::create_dir_all(icons_dir)?;
            let filename = format!("selfhst-{slug}.{ext}");
            std::fs::write(icons_dir.join(&filename), &bytes)?;

            return Ok(UploadedFileResponse {
                url: format!("/uploads/icons/{filename}"),
                filename,
            });
        }
    }

    Err(AppError::bad_request(format!(
        "Icon „{slug}“ konnte nicht von selfh.st/icons geladen werden ({last_error})"
    )))
}

async fn fetch_remote_index() -> AppResult<Vec<SelfhstIcon>> {
    let client = build_http_client(15)?;
    let mut last_err = String::new();

    for url in INDEX_URLS {
        match client.get(url).send().await {
            Ok(resp) if resp.status().is_success() => match resp.bytes().await {
                Ok(bytes) => {
                    let parsed = parse_index_json(&bytes)?;
                    if !parsed.is_empty() {
                        return Ok(parsed);
                    }
                    last_err = "Katalog enthält keine Einträge".to_string();
                }
                Err(e) => {
                    last_err = format!("Antwort konnte nicht gelesen werden: {e}");
                }
            },
            Ok(resp) => {
                last_err = format!("HTTP-Status {} von {url}", resp.status().as_u16());
            }
            Err(e) => {
                last_err = format!("Verbindung fehlgeschlagen: {e}");
            }
        }
    }

    Err(AppError::bad_request(format!(
        "Der selfh.st/icons-Katalog konnte nicht geladen werden ({last_err}). Prüfe die Internetverbindung des Servers."
    )))
}

fn build_http_client(timeout_secs: u64) -> AppResult<Client> {
    Client::builder()
        .timeout(Duration::from_secs(timeout_secs))
        .connect_timeout(Duration::from_secs(6))
        .user_agent("KubStart/0.1 (+https://selfh.st/icons)")
        .build()
        .map_err(|e| AppError::internal(format!("HTTP-Client-Fehler: {e}")))
}

pub fn parse_index_json(bytes: &[u8]) -> AppResult<Vec<SelfhstIcon>> {
    let root: Value = serde_json::from_slice(bytes)
        .map_err(|e| AppError::internal(format!("selfh.st/icons index.json ungültig: {e}")))?;

    let arr = root
        .as_array()
        .ok_or_else(|| AppError::internal("selfh.st/icons index.json ist kein JSON-Array"))?;

    let mut icons = Vec::with_capacity(arr.len());
    for entry in arr {
        let Some(obj) = entry.as_object() else {
            continue;
        };

        let reference = get_str(obj, &["Reference", "reference", "slug"])
            .unwrap_or_default()
            .trim()
            .to_lowercase();
        if reference.is_empty() || validate_reference(&reference).is_err() {
            continue;
        }

        let name = get_str(obj, &["Name", "name"])
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| reference.clone());

        let svg = get_bool(obj, &["SVG", "svg"]);
        let png = get_bool(obj, &["PNG", "png"]);
        let webp = get_bool(obj, &["WebP", "webp"]);
        let light = get_bool(obj, &["Light", "light"]);
        let dark = get_bool(obj, &["Dark", "dark"]);

        // Falls keines der Format-Flags gesetzt ist (z. B. Schema-Änderung), SVG als Standard annehmen
        let (svg, png, webp) = if !svg && !png && !webp {
            (true, true, false)
        } else {
            (svg, png, webp)
        };

        let preferred_format = if svg {
            "svg"
        } else if png {
            "png"
        } else {
            "webp"
        };

        let category = get_first_str(obj, &["Category", "category"]).unwrap_or_default();
        let tags = get_string_list(obj, &["Tags", "tags"]);

        let urls = SelfhstIconUrls {
            default: format!("{CDN_BASE}/{preferred_format}/{reference}.{preferred_format}"),
            light: light.then(|| {
                format!("{CDN_BASE}/{preferred_format}/{reference}-light.{preferred_format}")
            }),
            dark: dark.then(|| {
                format!("{CDN_BASE}/{preferred_format}/{reference}-dark.{preferred_format}")
            }),
        };

        icons.push(SelfhstIcon {
            name,
            reference,
            category,
            tags,
            svg,
            png,
            webp,
            light,
            dark,
            preferred_format: preferred_format.to_string(),
            urls,
        });
    }

    icons.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(icons)
}

fn collect_categories(icons: &[SelfhstIcon]) -> Vec<String> {
    let mut cats: Vec<String> = icons
        .iter()
        .map(|i| i.category.trim().to_string())
        .filter(|c| !c.is_empty())
        .collect();
    cats.sort_by(|a, b| a.to_lowercase().cmp(&b.to_lowercase()));
    cats.dedup();
    cats
}

fn match_score(icon: &SelfhstIcon, query: &str) -> Option<u32> {
    let name = icon.name.to_lowercase();
    let reference = icon.reference.to_lowercase();

    if reference == query || name == query {
        return Some(0);
    }
    if reference.starts_with(query) || name.starts_with(query) {
        return Some(1);
    }

    let tokens: Vec<&str> = query.split_whitespace().filter(|t| !t.is_empty()).collect();
    if tokens.is_empty() {
        return Some(0);
    }

    if name.contains(query) || reference.contains(query) {
        return Some(2);
    }

    let category = icon.category.to_lowercase();
    let tags_joined = icon.tags.join(" ").to_lowercase();

    if tokens
        .iter()
        .all(|t| name.contains(t) || reference.contains(t))
    {
        return Some(3);
    }

    if tags_joined.contains(query) || category.contains(query) {
        return Some(4);
    }

    if tokens.iter().all(|t| {
        name.contains(t) || reference.contains(t) || tags_joined.contains(t) || category.contains(t)
    }) {
        return Some(5);
    }

    None
}

pub fn validate_reference(raw: &str) -> AppResult<&str> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 128 {
        return Err(AppError::bad_request("Ungültige Icon-Referenz"));
    }
    if trimmed.contains("..") || trimmed.starts_with('.') || trimmed.ends_with('.') {
        return Err(AppError::bad_request("Ungültige Icon-Referenz"));
    }
    if !trimmed
        .bytes()
        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || matches!(b, b'-' | b'_' | b'.'))
    {
        return Err(AppError::bad_request(
            "Icon-Referenz enthält unerlaubte Zeichen",
        ));
    }
    Ok(trimmed)
}

fn normalize_variant(raw: &str) -> AppResult<&'static str> {
    match raw.trim().to_lowercase().as_str() {
        "" | "default" | "standard" => Ok("default"),
        "light" => Ok("light"),
        "dark" => Ok("dark"),
        _ => Err(AppError::bad_request("Ungültige Icon-Variante")),
    }
}

fn normalize_format(raw: &str) -> AppResult<&'static str> {
    match raw.trim().to_lowercase().as_str() {
        "svg" => Ok("svg"),
        "png" => Ok("png"),
        "webp" => Ok("webp"),
        _ => Err(AppError::bad_request("Ungültiges Icon-Format")),
    }
}

fn get_str<'a>(obj: &'a serde_json::Map<String, Value>, keys: &[&str]) -> Option<&'a str> {
    for key in keys {
        if let Some(val) = obj.get(*key).and_then(|v| v.as_str()) {
            return Some(val);
        }
    }
    None
}

fn get_first_str(obj: &serde_json::Map<String, Value>, keys: &[&str]) -> Option<String> {
    for key in keys {
        match obj.get(*key) {
            Some(Value::String(s)) => {
                let trimmed = s.trim();
                if !trimmed.is_empty() {
                    return Some(trimmed.to_string());
                }
            }
            Some(Value::Array(arr)) => {
                if let Some(first) = arr.iter().find_map(|v| v.as_str()) {
                    let trimmed = first.trim();
                    if !trimmed.is_empty() {
                        return Some(trimmed.to_string());
                    }
                }
            }
            _ => {}
        }
    }
    None
}

fn get_bool(obj: &serde_json::Map<String, Value>, keys: &[&str]) -> bool {
    for key in keys {
        match obj.get(*key) {
            Some(Value::Bool(b)) => return *b,
            Some(Value::String(s)) => {
                let lower = s.trim().to_lowercase();
                return matches!(lower.as_str(), "yes" | "true" | "1");
            }
            _ => {}
        }
    }
    false
}

fn get_string_list(obj: &serde_json::Map<String, Value>, keys: &[&str]) -> Vec<String> {
    for key in keys {
        match obj.get(*key) {
            Some(Value::Array(arr)) => {
                return arr
                    .iter()
                    .filter_map(|v| v.as_str())
                    .map(|s| s.trim().to_string())
                    .filter(|s| !s.is_empty())
                    .collect();
            }
            Some(Value::String(s)) => {
                return s
                    .split(',')
                    .map(|part| part.trim().to_string())
                    .filter(|part| !part.is_empty())
                    .collect();
            }
            _ => {}
        }
    }
    Vec::new()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_selfhst_index_flexibly() {
        let sample = br#"[
            {
                "Name": "Proxmox VE",
                "Reference": "proxmox",
                "SVG": "Yes",
                "PNG": "Yes",
                "WebP": "No",
                "Light": "Yes",
                "Dark": "No",
                "Tags": "Virtualization, Hypervisor",
                "Category": "Infrastructure"
            },
            {
                "Name": "Jellyfin",
                "Reference": "jellyfin",
                "SVG": false,
                "PNG": true,
                "WebP": true,
                "Light": false,
                "Dark": true,
                "Tags": ["Media", "Streaming"],
                "Category": "Media"
            }
        ]"#;

        let parsed = parse_index_json(sample).unwrap();
        assert_eq!(parsed.len(), 2);

        let jellyfin = &parsed[0];
        assert_eq!(jellyfin.reference, "jellyfin");
        assert_eq!(jellyfin.preferred_format, "png");
        assert!(jellyfin.dark);
        assert!(!jellyfin.light);
        assert_eq!(
            jellyfin.urls.dark.as_deref(),
            Some("https://cdn.jsdelivr.net/gh/selfhst/icons@main/png/jellyfin-dark.png")
        );
        assert_eq!(jellyfin.tags, vec!["Media", "Streaming"]);

        let proxmox = &parsed[1];
        assert_eq!(proxmox.reference, "proxmox");
        assert_eq!(proxmox.preferred_format, "svg");
        assert!(proxmox.light);
        assert!(!proxmox.dark);
        assert_eq!(
            proxmox.urls.default,
            "https://cdn.jsdelivr.net/gh/selfhst/icons@main/svg/proxmox.svg"
        );
        assert_eq!(
            proxmox.urls.light.as_deref(),
            Some("https://cdn.jsdelivr.net/gh/selfhst/icons@main/svg/proxmox-light.svg")
        );
    }

    #[test]
    fn validates_references_strictly() {
        assert!(validate_reference("home-assistant").is_ok());
        assert!(validate_reference("2fauth").is_ok());
        assert!(validate_reference("nextcloud_hub").is_ok());
        assert!(validate_reference("../etc/passwd").is_err());
        assert!(validate_reference("foo/bar").is_err());
        assert!(validate_reference("UPPER").is_err());
        assert!(validate_reference("").is_err());
    }
}
