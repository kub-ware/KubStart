use std::path::Path;
use std::time::Duration;

use reqwest::Client;
use url::Url;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::models::UploadedFileResponse;

const MAX_HTML_BYTES: usize = 512 * 1024;
const MAX_ICON_BYTES: usize = 2 * 1024 * 1024;

pub async fn fetch_and_save_favicon(
    target_url: &str,
    icons_dir: &Path,
) -> AppResult<UploadedFileResponse> {
    let parsed = Url::parse(target_url.trim())
        .map_err(|_| AppError::bad_request("Ungültige URL für Favicon-Abruf"))?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err(AppError::bad_request(
            "Nur http:// und https:// URLs werden unterstützt",
        ));
    }

    let client = Client::builder()
        .timeout(Duration::from_secs(6))
        .connect_timeout(Duration::from_secs(4))
        .danger_accept_invalid_certs(true)
        .user_agent("KubStart/0.1")
        .build()
        .map_err(|e| AppError::internal(format!("HTTP-Client-Fehler: {e}")))?;

    let mut candidates: Vec<Url> = Vec::new();
    let mut final_base = parsed.clone();

    if let Ok(resp) = client.get(parsed.clone()).send().await {
        final_base = resp.url().clone();
        if resp.status().is_success() {
            let content_type = resp
                .headers()
                .get(reqwest::header::CONTENT_TYPE)
                .and_then(|v| v.to_str().ok())
                .unwrap_or("")
                .to_lowercase();

            if content_type.starts_with("image/") {
                if let Ok(bytes) = resp.bytes().await {
                    if !bytes.is_empty() && bytes.len() <= MAX_ICON_BYTES {
                        return save_icon_bytes(&bytes, &content_type, final_base.as_str(), icons_dir);
                    }
                }
            } else if let Ok(bytes) = resp.bytes().await {
                let slice = &bytes[..bytes.len().min(MAX_HTML_BYTES)];
                let html = String::from_utf8_lossy(slice);
                for href in extract_icon_links(&html) {
                    if let Ok(resolved) = final_base.join(&href) {
                        if matches!(resolved.scheme(), "http" | "https")
                            && !candidates.contains(&resolved)
                        {
                            candidates.push(resolved);
                        }
                    }
                }
            }
        }
    }

    // Standard-Fallbacks hinzufügen
    for fallback in ["/apple-touch-icon.png", "/favicon.svg", "/favicon.png", "/favicon.ico"] {
        if let Ok(u) = final_base.join(fallback) {
            if !candidates.contains(&u) {
                candidates.push(u);
            }
        }
    }

    for candidate in candidates {
        let Ok(resp) = client.get(candidate.clone()).send().await else {
            continue;
        };
        if !resp.status().is_success() {
            continue;
        }
        let content_type = resp
            .headers()
            .get(reqwest::header::CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
            .to_lowercase();

        let Ok(bytes) = resp.bytes().await else {
            continue;
        };
        if bytes.is_empty() || bytes.len() > MAX_ICON_BYTES {
            continue;
        }

        if let Some(ext) = detect_icon_extension(&bytes, &content_type, candidate.as_str()) {
            return write_icon_file(&bytes, ext, icons_dir);
        }
    }

    Err(AppError::bad_request(
        "Kein Favicon unter dieser Adresse gefunden. Du kannst stattdessen ein eigenes Icon hochladen.",
    ))
}

fn save_icon_bytes(
    bytes: &[u8],
    content_type: &str,
    url_str: &str,
    icons_dir: &Path,
) -> AppResult<UploadedFileResponse> {
    let ext = detect_icon_extension(bytes, content_type, url_str)
        .ok_or_else(|| AppError::bad_request("Unbekanntes Bildformat"))?;
    write_icon_file(bytes, ext, icons_dir)
}

fn write_icon_file(bytes: &[u8], ext: &str, icons_dir: &Path) -> AppResult<UploadedFileResponse> {
    std::fs::create_dir_all(icons_dir)?;
    let filename = format!("{}.{ext}", Uuid::new_v4());
    let path = icons_dir.join(&filename);
    std::fs::write(&path, bytes)?;
    Ok(UploadedFileResponse {
        url: format!("/uploads/icons/{filename}"),
        filename,
    })
}

pub fn detect_icon_extension(bytes: &[u8], content_type: &str, hint_name: &str) -> Option<&'static str> {
    if bytes.starts_with(&[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) {
        return Some("png");
    }
    if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        return Some("jpg");
    }
    if bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a") {
        return Some("gif");
    }
    if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        return Some("webp");
    }
    if bytes.starts_with(&[0x00, 0x00, 0x01, 0x00]) || bytes.starts_with(&[0x00, 0x00, 0x02, 0x00]) {
        return Some("ico");
    }

    // SVG-Prüfung (Textanfang)
    let prefix = String::from_utf8_lossy(&bytes[..bytes.len().min(512)]).to_lowercase();
    let trimmed = prefix.trim_start();
    if trimmed.contains("<svg")
        && (trimmed.starts_with('<') || content_type.contains("svg") || hint_name.ends_with(".svg"))
    {
        return Some("svg");
    }

    if content_type.contains("image/x-icon") || content_type.contains("image/vnd.microsoft.icon") {
        return Some("ico");
    }

    None
}

/// Extrahiert Icon-hrefs aus HTML `<link ...>`-Tags und priorisiert hochauflösende Icons.
fn extract_icon_links(html: &str) -> Vec<String> {
    let lower = html.to_ascii_lowercase();
    let mut scored: Vec<(u8, String)> = Vec::new();
    let mut pos = 0;

    while let Some(rel_idx) = lower[pos..].find("<link") {
        let start = pos + rel_idx;
        let Some(end_rel) = lower[start..].find('>') else {
            break;
        };
        let tag = &html[start..=start + end_rel];
        pos = start + end_rel + 1;

        let Some(rel) = extract_attr(tag, "rel") else {
            continue;
        };
        let rel_l = rel.to_lowercase();
        let is_icon = rel_l.contains("icon");
        if !is_icon {
            continue;
        }

        let Some(href) = extract_attr(tag, "href") else {
            continue;
        };
        let href = href.trim();
        if href.is_empty() || href.starts_with("data:") {
            continue;
        }

        let priority = if href.to_lowercase().ends_with(".svg") {
            0
        } else if rel_l.contains("apple-touch-icon") {
            1
        } else if href.to_lowercase().ends_with(".png") {
            2
        } else {
            3
        };
        scored.push((priority, href.to_string()));
    }

    scored.sort_by_key(|(prio, _)| *prio);
    scored.into_iter().map(|(_, href)| href).collect()
}

fn extract_attr(tag: &str, name: &str) -> Option<String> {
    let lower = tag.to_ascii_lowercase();
    let needle = format!("{name}=");
    let mut search_from = 0;

    while let Some(idx) = lower[search_from..].find(&needle) {
        let abs = search_from + idx;
        if abs > 0 {
            let prev = lower.as_bytes()[abs - 1];
            if !prev.is_ascii_whitespace() {
                search_from = abs + needle.len();
                continue;
            }
        }

        let rest = tag[abs + needle.len()..].trim_start();
        if let Some(stripped) = rest.strip_prefix('"') {
            if let Some(end) = stripped.find('"') {
                return Some(stripped[..end].to_string());
            }
        } else if let Some(stripped) = rest.strip_prefix('\'') {
            if let Some(end) = stripped.find('\'') {
                return Some(stripped[..end].to_string());
            }
        } else {
            let end = rest
                .find(|c: char| c.is_whitespace() || c == '>' || c == '/')
                .unwrap_or(rest.len());
            return Some(rest[..end].to_string());
        }
        break;
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extract_icon_links_handles_multibyte_unicode_without_panic() {
        // 'İ' (U+0130, 2 Bytes) ändert bei to_lowercase() die Byte-Länge auf 3 Bytes
        let html = "<html><head><title>İstanbul Kelvin</title><LINK REL=\"icon\" HREF=\"/assets/logo.svg\"></head></html>";
        let links = extract_icon_links(html);
        assert_eq!(links, vec!["/assets/logo.svg"]);
    }
}
