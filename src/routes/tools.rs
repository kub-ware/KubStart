use axum::extract::{Query, State};
use axum::http::{HeaderValue, header};
use axum::response::{IntoResponse, Response};
use chrono::{DateTime, Utc};
use qrcode::{Color, EcLevel, QrCode};
use serde::Deserialize;

use crate::auth::AdminAuth;
use crate::error::{AppError, AppResult};
use crate::models::{Category, LinkItem, Workspace};
use crate::routes::AppState;

const QR_MAX_LEN: usize = 2048;
const QR_QUIET_ZONE: usize = 4;

#[derive(Debug, Deserialize)]
pub struct QrQuery {
    pub data: String,
}

/// Erzeugt einen QR-Code als SVG (schwarz auf weiß, mit Ruhezone).
/// Wird im Kachel-Kontextmenü genutzt, um einen Link schnell aufs Handy zu holen.
pub async fn qr_svg(Query(query): Query<QrQuery>) -> AppResult<Response> {
    let data = query.data.trim();
    if data.is_empty() {
        return Err(AppError::bad_request("Kein Inhalt für den QR-Code angegeben"));
    }
    if data.len() > QR_MAX_LEN {
        return Err(AppError::bad_request("Inhalt für den QR-Code ist zu lang"));
    }
    let svg = render_qr_svg(data)?;
    Ok((
        [
            (header::CONTENT_TYPE, HeaderValue::from_static("image/svg+xml; charset=utf-8")),
            (header::CACHE_CONTROL, HeaderValue::from_static("private, max-age=3600")),
        ],
        svg,
    )
        .into_response())
}

pub fn render_qr_svg(data: &str) -> AppResult<String> {
    let code = QrCode::with_error_correction_level(data.as_bytes(), EcLevel::M)
        .map_err(|_| AppError::bad_request("QR-Code konnte nicht erzeugt werden"))?;
    let width = code.width();
    let colors = code.to_colors();
    let size = width + QR_QUIET_ZONE * 2;

    let mut path = String::with_capacity(width * width * 4);
    for y in 0..width {
        let mut x = 0;
        while x < width {
            if colors[y * width + x] == Color::Dark {
                // Zusammenhängende dunkle Module einer Zeile als ein Rechteck zeichnen
                let start = x;
                while x < width && colors[y * width + x] == Color::Dark {
                    x += 1;
                }
                path.push_str(&format!(
                    "M{} {}h{}v1h-{}z",
                    start + QR_QUIET_ZONE,
                    y + QR_QUIET_ZONE,
                    x - start,
                    x - start
                ));
            } else {
                x += 1;
            }
        }
    }

    Ok(format!(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {size} {size}\" shape-rendering=\"crispEdges\">\
<rect width=\"{size}\" height=\"{size}\" fill=\"#ffffff\"/>\
<path fill=\"#000000\" d=\"{path}\"/></svg>"
    ))
}

/// Exportiert alle Links als Browser-Lesezeichen im Netscape-HTML-Format
/// (importierbar in Firefox, Chrome, Edge, Safari & Co.).
pub async fn export_bookmarks(
    _auth: AdminAuth,
    State(state): State<AppState>,
) -> AppResult<Response> {
    let settings = state.db.get_public_settings()?;
    let workspaces = state.db.list_workspaces()?;
    let categories = state.db.list_categories()?;
    let links = state.db.list_links()?;

    let root_title = if settings.site_title.trim().is_empty() {
        "KubStart".to_string()
    } else {
        settings.site_title.trim().to_string()
    };
    let html = build_bookmarks_html(&root_title, &workspaces, &categories, &links, Utc::now());
    let filename = format!("kubstart-bookmarks-{}.html", Utc::now().format("%Y-%m-%d"));
    let disposition = HeaderValue::from_str(&format!("attachment; filename=\"{filename}\""))
        .unwrap_or_else(|_| HeaderValue::from_static("attachment"));

    Ok((
        [
            (header::CONTENT_TYPE, HeaderValue::from_static("text/html; charset=utf-8")),
            (header::CONTENT_DISPOSITION, disposition),
            (header::CACHE_CONTROL, HeaderValue::from_static("no-store")),
        ],
        html,
    )
        .into_response())
}

fn escape_html(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(ch),
        }
    }
    out
}

fn unix_ts(raw: &str, fallback: i64) -> i64 {
    DateTime::parse_from_rfc3339(raw)
        .map(|d| d.timestamp())
        .unwrap_or(fallback)
}

pub fn build_bookmarks_html(
    root_title: &str,
    workspaces: &[Workspace],
    categories: &[Category],
    links: &[LinkItem],
    now: DateTime<Utc>,
) -> String {
    let now_ts = now.timestamp();
    let mut out = String::new();
    out.push_str("<!DOCTYPE NETSCAPE-Bookmark-file-1>\n");
    out.push_str("<!-- This is an automatically generated file.\n     It will be read and overwritten.\n     DO NOT EDIT! -->\n");
    out.push_str("<META HTTP-EQUIV=\"Content-Type\" CONTENT=\"text/html; charset=UTF-8\">\n");
    out.push_str("<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n");
    out.push_str(&format!(
        "    <DT><H3 ADD_DATE=\"{now_ts}\" LAST_MODIFIED=\"{now_ts}\">{}</H3>\n    <DL><p>\n",
        escape_html(root_title)
    ));

    let write_category = |out: &mut String, cat: &Category, indent: &str| {
        out.push_str(&format!(
            "{indent}<DT><H3 ADD_DATE=\"{}\" LAST_MODIFIED=\"{now_ts}\">{}</H3>\n{indent}<DL><p>\n",
            unix_ts(&cat.created_at, now_ts),
            escape_html(cat.name.trim())
        ));
        for link in links.iter().filter(|l| l.category_id == cat.id) {
            out.push_str(&format!(
                "{indent}    <DT><A HREF=\"{}\" ADD_DATE=\"{}\">{}</A>\n",
                escape_html(link.url.trim()),
                unix_ts(&link.created_at, now_ts),
                escape_html(link.title.trim())
            ));
            if !link.description.trim().is_empty() {
                out.push_str(&format!(
                    "{indent}    <DD>{}\n",
                    escape_html(link.description.trim())
                ));
            }
        }
        out.push_str(&format!("{indent}</DL><p>\n"));
    };

    if workspaces.len() > 1 {
        let known_ids: Vec<i64> = workspaces.iter().map(|w| w.id).collect();
        for (idx, ws) in workspaces.iter().enumerate() {
            let ws_cats: Vec<&Category> = categories
                .iter()
                .filter(|c| {
                    c.workspace_id == ws.id
                        // Kategorien ohne gültigen Workspace dem ersten zuordnen
                        || (idx == 0 && !known_ids.contains(&c.workspace_id))
                })
                .collect();
            if ws_cats.is_empty() {
                continue;
            }
            out.push_str(&format!(
                "        <DT><H3 ADD_DATE=\"{}\" LAST_MODIFIED=\"{now_ts}\">{}</H3>\n        <DL><p>\n",
                unix_ts(&ws.created_at, now_ts),
                escape_html(ws.name.trim())
            ));
            for cat in ws_cats {
                write_category(&mut out, cat, "            ");
            }
            out.push_str("        </DL><p>\n");
        }
    } else {
        for cat in categories {
            write_category(&mut out, cat, "        ");
        }
    }

    out.push_str("    </DL><p>\n</DL><p>\n");
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn link(id: i64, cat: i64, title: &str, url: &str, desc: &str) -> LinkItem {
        serde_json::from_value(serde_json::json!({
            "id": id,
            "category_id": cat,
            "title": title,
            "url": url,
            "description": desc,
            "icon_type": "initials",
            "icon_value": "",
            "position": 0,
            "open_in_new_tab": null,
            "healthcheck_enabled": false,
            "healthcheck_interval_secs": 45,
            "healthcheck_expected_status": null,
            "healthcheck_keyword": "",
            "created_at": "2025-01-02T03:04:05Z"
        }))
        .expect("valid link json")
    }

    fn category(id: i64, ws: i64, name: &str) -> Category {
        serde_json::from_value(serde_json::json!({
            "id": id,
            "workspace_id": ws,
            "name": name,
            "icon": "",
            "position": 0,
            "collapsed": false,
            "created_at": "2025-01-02T03:04:05Z"
        }))
        .expect("valid category json")
    }

    fn workspace(id: i64, name: &str) -> Workspace {
        serde_json::from_value(serde_json::json!({
            "id": id,
            "name": name,
            "icon": "",
            "position": id,
            "created_at": "2025-01-02T03:04:05Z"
        }))
        .expect("valid workspace json")
    }

    #[test]
    fn bookmarks_html_escapes_and_nests_categories() {
        let html = build_bookmarks_html(
            "Kub<Start>",
            &[workspace(1, "Home")],
            &[category(10, 1, "Medien & Co")],
            &[link(1, 10, "Jelly\"fin", "https://jf.local/?a=1&b=2", "Filme <4K>")],
            Utc::now(),
        );
        assert!(html.starts_with("<!DOCTYPE NETSCAPE-Bookmark-file-1>"));
        assert!(html.contains("<H3 ADD_DATE=\""));
        assert!(html.contains(">Kub&lt;Start&gt;</H3>"));
        assert!(html.contains(">Medien &amp; Co</H3>"));
        assert!(html.contains("HREF=\"https://jf.local/?a=1&amp;b=2\" ADD_DATE=\"1735787045\">Jelly&quot;fin</A>"));
        assert!(html.contains("<DD>Filme &lt;4K&gt;"));
        // Nur ein Workspace -> keine zusätzliche Workspace-Ebene
        assert!(!html.contains(">Home</H3>"));
    }

    #[test]
    fn bookmarks_html_groups_by_workspace_when_multiple() {
        let html = build_bookmarks_html(
            "KubStart",
            &[workspace(1, "Home"), workspace(2, "Work")],
            &[category(10, 1, "Infra"), category(11, 2, "Tickets")],
            &[
                link(1, 10, "Proxmox", "https://pve.local:8006", ""),
                link(2, 11, "Jira", "https://jira.example.com", ""),
            ],
            Utc::now(),
        );
        let home = html.find(">Home</H3>").expect("home folder");
        let infra = html.find(">Infra</H3>").expect("infra folder");
        let work = html.find(">Work</H3>").expect("work folder");
        let tickets = html.find(">Tickets</H3>").expect("tickets folder");
        assert!(home < infra && infra < work && work < tickets);
    }

    #[test]
    fn qr_svg_contains_finder_pattern_and_quiet_zone() {
        let svg = render_qr_svg("https://pve.local:8006").expect("qr");
        assert!(svg.starts_with("<svg"));
        // Version 2 (25 Module) + 2x4 Ruhezone = 33
        assert!(svg.contains("viewBox=\"0 0 33 33\""), "{svg}");
        // Oberste Zeile des linken Finder-Patterns: 7 dunkle Module ab (4,4)
        assert!(svg.contains("M4 4h7v1h-7z"), "{svg}");
    }

    #[test]
    fn qr_rejects_too_long_input() {
        let long = "a".repeat(QR_MAX_LEN + 1);
        let rt = tokio::runtime::Builder::new_current_thread().build().unwrap();
        let res = rt.block_on(qr_svg(Query(QrQuery { data: long })));
        assert!(res.is_err());
    }
}
