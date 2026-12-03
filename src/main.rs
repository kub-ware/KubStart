mod auth;
mod config;
mod db;
mod error;
mod favicon;
mod healthcheck;
mod models;
mod routes;
mod selfhst;

use tokio::net::TcpListener;
use tracing_subscriber::EnvFilter;

use crate::auth::hash_password;
use crate::config::AppConfig;
use crate::db::Database;
use crate::healthcheck::HealthChecker;
use crate::routes::{AppState, build_router};
use crate::selfhst::SelfhstCatalog;

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("kubstart=info,tower_http=info")),
        )
        .init();

    let config = AppConfig::from_env();
    std::fs::create_dir_all(&config.data_dir).expect("Datenverzeichnis konnte nicht erstellt werden");
    std::fs::create_dir_all(config.icons_dir()).expect("Icon-Verzeichnis konnte nicht erstellt werden");
    std::fs::create_dir_all(config.backgrounds_dir())
        .expect("Hintergrund-Verzeichnis konnte nicht erstellt werden");

    let db = Database::open(&config.db_path()).expect("SQLite-Datenbank konnte nicht geöffnet werden");

    // Optionales Initial-Passwort aus Umgebungsvariable setzen (nur falls noch kein Passwort konfiguriert)
    if let Some(ref initial_pw) = config.initial_admin_password {
        if !db.is_auth_enabled().unwrap_or(false) && db.get_password_hash().unwrap_or_default().is_empty() {
            match hash_password(initial_pw) {
                Ok(hash) => {
                    db.set_auth(true, Some(&hash))
                        .expect("Initiales Passwort konnte nicht gespeichert werden");
                    tracing::info!("Passwortschutz über KUBSTART_ADMIN_PASSWORD aktiviert");
                }
                Err(err) => {
                    tracing::warn!("KUBSTART_ADMIN_PASSWORD ignoriert: {err:?}");
                }
            }
        }
    }

    let addr = config.bind_addr;
    let health = HealthChecker::new();
    health.spawn_background(db.clone());
    let state = AppState {
        db,
        config,
        selfhst: SelfhstCatalog::new(),
        health,
    };
    let app = build_router(state);

    let listener = TcpListener::bind(addr)
        .await
        .expect("Port konnte nicht gebunden werden");
    tracing::info!("KubStart läuft auf http://{addr}");

    axum::serve(listener, app)
        .await
        .expect("Serverfehler");
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::Body;
    use axum::http::{Request, StatusCode};
    use http_body_util::BodyExt;
    use serde_json::json;
    use tower::ServiceExt;

    fn test_app() -> (axum::Router, std::path::PathBuf) {
        let tmp = std::env::temp_dir().join(format!("kubstart-test-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&tmp).unwrap();
        let config = AppConfig {
            bind_addr: "127.0.0.1:0".parse().unwrap(),
            data_dir: tmp.clone(),
            initial_admin_password: None,
        };
        let db = Database::open_in_memory().unwrap();
        let router = build_router(AppState {
            db,
            config,
            selfhst: SelfhstCatalog::new(),
            health: HealthChecker::new(),
        });
        (router, tmp)
    }

    #[tokio::test]
    async fn health_and_dashboard_work() {
        let (app, tmp) = test_app();

        let res = app
            .clone()
            .oneshot(Request::builder().uri("/api/health").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);

        let res = app
            .oneshot(Request::builder().uri("/api/dashboard").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let parsed: models::DashboardResponse = serde_json::from_slice(&body).unwrap();
        assert_eq!(parsed.settings.site_title, "KubStart");
        assert_eq!(parsed.categories.len(), 2);
        assert!(parsed.links.len() >= 4);

        let _ = std::fs::remove_dir_all(tmp);
    }

    #[tokio::test]
    async fn category_and_link_crud_and_auth() {
        let (app, tmp) = test_app();

        // Create category
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/categories")
                    .header("content-type", "application/json")
                    .body(Body::from(json!({"name": "Medien", "icon": "🎬"}).to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::CREATED);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let cat: models::Category = serde_json::from_slice(&body).unwrap();
        assert_eq!(cat.name, "Medien");

        // Create link in new category
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/links")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({
                            "category_id": cat.id,
                            "title": "Plex",
                            "url": "http://plex.local:32400",
                            "description": "Filme & Serien",
                            "icon_type": "initials",
                            "icon_value": ""
                        })
                        .to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::CREATED);

        // Enable password protection
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("PUT")
                    .uri("/api/auth/password")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({"enabled": true, "new_password": "secret123"}).to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let set_cookie = res
            .headers()
            .get("set-cookie")
            .unwrap()
            .to_str()
            .unwrap()
            .to_string();
        assert!(set_cookie.contains("kubstart_session="));

        // Unauthenticated write should fail with 401
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("PUT")
                    .uri("/api/settings")
                    .header("content-type", "application/json")
                    .body(Body::from(json!({"site_title": "Hacked"}).to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::UNAUTHORIZED);

        // Authenticated write with cookie should succeed
        let cookie_pair = set_cookie.split(';').next().unwrap();
        let res = app
            .oneshot(
                Request::builder()
                    .method("PUT")
                    .uri("/api/settings")
                    .header("content-type", "application/json")
                    .header("cookie", cookie_pair)
                    .body(Body::from(json!({"site_title": "Mein Homelab"}).to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let settings: models::PublicSettings = serde_json::from_slice(&body).unwrap();
        assert_eq!(settings.site_title, "Mein Homelab");

        let _ = std::fs::remove_dir_all(tmp);
    }

    #[tokio::test]
    async fn icon_upload_serve_and_reorder_work() {
        let (app, tmp) = test_app();

        // Upload a tiny valid SVG icon via multipart
        let boundary = "----KubStartTestBoundary";
        let svg_body = format!(
            "--{boundary}\r\n\
             Content-Disposition: form-data; name=\"file\"; filename=\"app.svg\"\r\n\
             Content-Type: image/svg+xml\r\n\r\n\
             <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\"><rect width=\"16\" height=\"16\"/></svg>\r\n\
             --{boundary}--\r\n"
        );

        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/icons/upload")
                    .header(
                        "content-type",
                        format!("multipart/form-data; boundary={boundary}"),
                    )
                    .body(Body::from(svg_body))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::CREATED);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let uploaded: serde_json::Value = serde_json::from_slice(&body).unwrap();
        let icon_url = uploaded["url"].as_str().unwrap().to_string();
        assert!(icon_url.starts_with("/uploads/icons/"));
        assert!(icon_url.ends_with(".svg"));

        // Fetch uploaded SVG and verify sandbox CSP header is set
        let res = app
            .clone()
            .oneshot(Request::builder().uri(&icon_url).body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let csp = res
            .headers()
            .get("content-security-policy")
            .unwrap()
            .to_str()
            .unwrap();
        assert!(csp.contains("sandbox"));

        // Static HTML pages serve cleanly
        let res = app
            .clone()
            .oneshot(Request::builder().uri("/").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);

        let res = app
            .oneshot(Request::builder().uri("/settings").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);

        let _ = std::fs::remove_dir_all(tmp);
    }

    #[tokio::test]
    async fn selfhst_search_and_validation_work() {
        let tmp = std::env::temp_dir().join(format!("kubstart-test-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&tmp).unwrap();
        let config = AppConfig {
            bind_addr: "127.0.0.1:0".parse().unwrap(),
            data_dir: tmp.clone(),
            initial_admin_password: None,
        };
        let db = Database::open_in_memory().unwrap();

        let sample_index = br#"[
            {"Name": "Proxmox VE", "Reference": "proxmox", "SVG": "Yes", "PNG": "Yes", "Light": "Yes", "Dark": "Yes", "Tags": "Hypervisor, VM", "Category": "Infrastructure"},
            {"Name": "Proxmox Backup Server", "Reference": "proxmox-backup-server", "SVG": "Yes", "PNG": "Yes", "Light": "No", "Dark": "No", "Tags": "Backup", "Category": "Infrastructure"},
            {"Name": "Jellyfin", "Reference": "jellyfin", "SVG": "Yes", "PNG": "Yes", "Light": "Yes", "Dark": "No", "Tags": "Media, Streaming", "Category": "Media"}
        ]"#;
        let icons = selfhst::parse_index_json(sample_index).unwrap();
        let app = build_router(AppState {
            db,
            config,
            selfhst: SelfhstCatalog::with_icons(icons),
            health: HealthChecker::new(),
        });

        // Search by query
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/api/icons/selfhst?q=proxmox")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let parsed: selfhst::SelfhstSearchResponse = serde_json::from_slice(&body).unwrap();
        assert_eq!(parsed.catalog_total, 3);
        assert_eq!(parsed.total, 2);
        assert_eq!(parsed.items[0].reference, "proxmox");
        assert_eq!(parsed.categories, vec!["Infrastructure", "Media"]);

        // Filter by category
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/api/icons/selfhst?category=Media")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let parsed: selfhst::SelfhstSearchResponse = serde_json::from_slice(&body).unwrap();
        assert_eq!(parsed.total, 1);
        assert_eq!(parsed.items[0].reference, "jellyfin");

        // Reject invalid reference on import
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/icons/selfhst/import")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({"reference": "../etc/passwd", "variant": "default"}).to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::BAD_REQUEST);

        // Reject invalid variant on import
        let res = app
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/icons/selfhst/import")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({"reference": "proxmox", "variant": "neon"}).to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::BAD_REQUEST);

        let _ = std::fs::remove_dir_all(tmp);
    }

    #[tokio::test]
    async fn ai_search_engines_are_accepted() {
        let (app, tmp) = test_app();

        for engine in ["chatgpt", "claude", "gemini", "antigravity"] {
            let res = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method("PUT")
                        .uri("/api/settings")
                        .header("content-type", "application/json")
                        .body(Body::from(json!({"search_engine": engine}).to_string()))
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(res.status(), StatusCode::OK);
            let body = res.into_body().collect().await.unwrap().to_bytes();
            let settings: models::PublicSettings = serde_json::from_slice(&body).unwrap();
            assert_eq!(settings.search_engine, engine);
        }

        let _ = std::fs::remove_dir_all(tmp);
    }

    #[tokio::test]
    async fn layouts_and_hud_themes_are_accepted() {
        let (app, tmp) = test_app();

        // Verify defaults are Terminal HUD + Ink & Sakura
        let res = app
            .clone()
            .oneshot(Request::builder().uri("/api/dashboard").body(Body::empty()).unwrap())
            .await
            .unwrap();
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let parsed: models::DashboardResponse = serde_json::from_slice(&body).unwrap();
        assert_eq!(parsed.settings.layout, "terminal");
        assert_eq!(parsed.settings.theme, "ukiyo");
        assert_eq!(parsed.settings.accent_color, "#c84b6b");

        for layout in ["classic", "terminal"] {
            let res = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method("PUT")
                        .uri("/api/settings")
                        .header("content-type", "application/json")
                        .body(Body::from(json!({"layout": layout}).to_string()))
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(res.status(), StatusCode::OK);
        }

        for theme in ["ukiyo", "amber", "mint", "ice", "paper", "dark", "light", "system"] {
            let res = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method("PUT")
                        .uri("/api/settings")
                        .header("content-type", "application/json")
                        .body(Body::from(json!({"theme": theme}).to_string()))
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(res.status(), StatusCode::OK);
        }

        // Invalid layout/theme rejected
        let res = app
            .oneshot(
                Request::builder()
                    .method("PUT")
                    .uri("/api/settings")
                    .header("content-type", "application/json")
                    .body(Body::from(json!({"layout": "invalid"}).to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::BAD_REQUEST);

        let _ = std::fs::remove_dir_all(tmp);
    }

    #[tokio::test]
    async fn custom_bangs_healthchecks_and_bookmark_import_work() {
        let (app, tmp) = test_app();

        // Create custom bang (without leading ! -> normalized to !aur)
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/bangs")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({
                            "trigger": "aur",
                            "label": "Arch AUR",
                            "url_template": "https://aur.archlinux.org/packages?K={query}",
                            "description": "AUR Pakete"
                        })
                        .to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::CREATED);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let bang: models::CustomBang = serde_json::from_slice(&body).unwrap();
        assert_eq!(bang.trigger, "!aur");

        // Duplicate trigger rejected
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/bangs")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({
                            "trigger": "!AUR",
                            "label": "Dup",
                            "url_template": "https://example.com/?q={query}"
                        })
                        .to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::BAD_REQUEST);

        // Dashboard includes custom bangs
        let res = app
            .clone()
            .oneshot(Request::builder().uri("/api/dashboard").body(Body::empty()).unwrap())
            .await
            .unwrap();
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let dash: models::DashboardResponse = serde_json::from_slice(&body).unwrap();
        assert_eq!(dash.custom_bangs.len(), 1);
        assert_eq!(dash.custom_bangs[0].trigger, "!aur");

        // Create link with healthcheck_enabled = true
        let cat_id = dash.categories[0].id;
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/links")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({
                            "category_id": cat_id,
                            "title": "Local App",
                            "url": "http://127.0.0.1:9999",
                            "healthcheck_enabled": true
                        })
                        .to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::CREATED);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let link: models::LinkItem = serde_json::from_slice(&body).unwrap();
        assert!(link.healthcheck_enabled);

        // Healthchecks endpoint responds cleanly
        let res = app
            .clone()
            .oneshot(Request::builder().uri("/api/healthchecks").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);

        // Batch import browser bookmarks (merges existing category + creates new + skips javascript: url)
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/bookmarks/import")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({
                            "categories": [
                                {
                                    "name": "Homelab",
                                    "links": [
                                        {"title": "Immich", "url": "https://photos.local"},
                                        {"title": "Bad", "url": "javascript:alert(1)"}
                                    ]
                                },
                                {
                                    "name": "Dev Docs",
                                    "links": [
                                        {"title": "Rust Book", "url": "https://doc.rust-lang.org/book/"}
                                    ]
                                }
                            ]
                        })
                        .to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let imported: serde_json::Value = serde_json::from_slice(&body).unwrap();
        assert_eq!(imported["imported_categories"], 1);
        assert_eq!(imported["imported_links"], 2);

        // Delete custom bang
        let res = app
            .oneshot(
                Request::builder()
                    .method("DELETE")
                    .uri(format!("/api/bangs/{}", bang.id))
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);

        let _ = std::fs::remove_dir_all(tmp);
    }
}
