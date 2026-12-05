mod auth;
mod config;
mod db;
mod error;
mod favicon;
mod healthcheck;
mod models;
mod routes;
mod selfhst;
mod widgets;

use tokio::net::TcpListener;
use tracing_subscriber::EnvFilter;

use crate::auth::hash_password;
use crate::config::AppConfig;
use crate::db::Database;
use crate::healthcheck::HealthChecker;
use crate::routes::{AppState, build_router};
use crate::selfhst::SelfhstCatalog;
use crate::widgets::WidgetService;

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
        widgets: WidgetService::new(),
    };
    let app = build_router(state);

    let listener = TcpListener::bind(addr)
        .await
        .expect("Port konnte nicht gebunden werden");
    tracing::info!("KubStart läuft auf http://{addr}");

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("Serverfehler");
    tracing::info!("KubStart beendet");
}

/// Wartet auf Strg+C oder SIGTERM (z. B. `docker stop`), damit der Container sofort sauber beendet.
async fn shutdown_signal() {
    let ctrl_c = async {
        tokio::signal::ctrl_c()
            .await
            .expect("Strg+C-Handler konnte nicht registriert werden");
    };

    #[cfg(unix)]
    let terminate = async {
        tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("SIGTERM-Handler konnte nicht registriert werden")
            .recv()
            .await;
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
    tracing::info!("Beende KubStart …");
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
            widgets: WidgetService::new(),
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

        // Unauthenticated scratchpad read & healthcheck refresh must also fail with 401
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/api/scratchpad")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::UNAUTHORIZED);
        assert_eq!(res.headers().get("x-frame-options").unwrap(), "SAMEORIGIN");
        assert_eq!(res.headers().get("x-content-type-options").unwrap(), "nosniff");

        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/healthchecks/refresh")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::UNAUTHORIZED);

        // Authenticated invalid background_value (CSS breakout) is rejected with 400
        let cookie_pair = set_cookie.split(';').next().unwrap();
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("PUT")
                    .uri("/api/settings")
                    .header("content-type", "application/json")
                    .header("cookie", cookie_pair)
                    .body(Body::from(json!({"background_value": "bad\")"}).to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::BAD_REQUEST);

        // Authenticated write with cookie should succeed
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
            widgets: WidgetService::new(),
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

    #[tokio::test]
    async fn workspaces_scratchpad_health_history_icon_backup_and_pwa_work() {
        let (app, tmp) = test_app();

        // 1. Default workspace exists & cannot be deleted while it is the only one
        let res = app
            .clone()
            .oneshot(Request::builder().uri("/api/workspaces").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let wss: Vec<models::Workspace> = serde_json::from_slice(&body).unwrap();
        assert_eq!(wss.len(), 1);
        assert_eq!(wss[0].name, "Homelab");

        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("DELETE")
                    .uri(format!("/api/workspaces/{}", wss[0].id))
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::BAD_REQUEST);

        // Create second workspace "Dev" and a category inside it
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/workspaces")
                    .header("content-type", "application/json")
                    .body(Body::from(json!({"name": "Dev", "icon": "💻"}).to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::CREATED);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let dev_ws: models::Workspace = serde_json::from_slice(&body).unwrap();
        assert_eq!(dev_ws.name, "Dev");

        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/categories")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({"name": "Code", "icon": "🦀", "workspace_id": dev_ws.id}).to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::CREATED);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let dev_cat: models::Category = serde_json::from_slice(&body).unwrap();
        assert_eq!(dev_cat.workspace_id, dev_ws.id);

        // 2. Scratchpad save & reload
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("PUT")
                    .uri("/api/scratchpad")
                    .header("content-type", "application/json")
                    .body(Body::from(json!({"content": "ssh root@10.0.0.10\n- [ ] Check ZFS"}).to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);

        let res = app
            .clone()
            .oneshot(Request::builder().uri("/api/scratchpad").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let scratch: models::ScratchpadData = serde_json::from_slice(&body).unwrap();
        assert!(scratch.content.contains("10.0.0.10"));
        assert!(!scratch.updated_at.is_empty());

        // 3. Link icon_original backup & restore
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/links")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({
                            "category_id": dev_cat.id,
                            "title": "Forgejo",
                            "url": "https://git.local",
                            "icon_type": "upload",
                            "icon_value": "orig.svg"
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

        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("PUT")
                    .uri(format!("/api/links/{}", link.id))
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({
                            "icon_type": "upload",
                            "icon_value": "themed.svg",
                            "icon_original_type": "upload",
                            "icon_original_value": "orig.svg"
                        })
                        .to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let themed: models::LinkItem = serde_json::from_slice(&body).unwrap();
        assert_eq!(themed.icon_value, "themed.svg");
        assert_eq!(themed.icon_original_value.as_deref(), Some("orig.svg"));

        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("PUT")
                    .uri(format!("/api/links/{}", link.id))
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({
                            "icon_type": "upload",
                            "icon_value": "orig.svg",
                            "clear_icon_original": true
                        })
                        .to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let restored: models::LinkItem = serde_json::from_slice(&body).unwrap();
        assert_eq!(restored.icon_value, "orig.svg");
        assert!(restored.icon_original_value.is_none());

        // 4. Healthcheck 24h sample recording & sparkline summary
        let mem_db = Database::open_in_memory().unwrap();
        let first_link = mem_db.list_links().unwrap()[0].id;
        let now_ts = chrono::Utc::now().timestamp();
        mem_db
            .record_healthcheck_samples(&[
                (first_link, "up".to_string(), Some(10), Some(200), now_ts - 180),
                (first_link, "up".to_string(), Some(20), Some(200), now_ts - 120),
                (first_link, "down".to_string(), None, None, now_ts - 60),
                (first_link, "up".to_string(), Some(30), Some(200), now_ts),
            ])
            .unwrap();
        let summaries = mem_db.load_healthcheck_summaries(&[first_link]).unwrap();
        let summary = summaries.get(&first_link).unwrap();
        assert_eq!(summary.status, "up");
        assert_eq!(summary.sample_count, 4);
        assert_eq!(summary.uptime_pct, Some(75.0));
        assert_eq!(summary.avg_latency_ms, Some(20));
        assert_eq!(summary.min_latency_ms, Some(10));
        assert_eq!(summary.max_latency_ms, Some(30));
        assert_eq!(summary.sparkline, vec![Some(10), Some(20), None, Some(30)]);

        // 5. PWA manifest & service worker served cleanly at root scope
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/manifest.webmanifest")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        assert!(
            res.headers()
                .get("content-type")
                .unwrap()
                .to_str()
                .unwrap()
                .contains("manifest+json")
        );

        let res = app
            .clone()
            .oneshot(Request::builder().uri("/sw.js").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        assert_eq!(
            res.headers().get("service-worker-allowed").unwrap().to_str().unwrap(),
            "/"
        );

        // 6. Per-link healthcheck options (interval, expected_status set & clear, keyword)
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("PUT")
                    .uri(format!("/api/links/{}", link.id))
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({
                            "healthcheck_enabled": true,
                            "healthcheck_interval_secs": 15,
                            "healthcheck_expected_status": 200,
                            "healthcheck_keyword": "Forgejo"
                        })
                        .to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let hc_link: models::LinkItem = serde_json::from_slice(&body).unwrap();
        assert_eq!(hc_link.healthcheck_interval_secs, 15);
        assert_eq!(hc_link.healthcheck_expected_status, Some(200));
        assert_eq!(hc_link.healthcheck_keyword, "Forgejo");

        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("PUT")
                    .uri(format!("/api/links/{}", link.id))
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({
                            "healthcheck_expected_status": null
                        })
                        .to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let hc_cleared: models::LinkItem = serde_json::from_slice(&body).unwrap();
        assert_eq!(hc_cleared.healthcheck_expected_status, None);

        // 7. Widgets settings & /api/widgets endpoint
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("PUT")
                    .uri("/api/settings")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({
                            "weather_enabled": false,
                            "weather_location": "Berlin",
                            "weather_unit": "celsius",
                            "rss_enabled": false,
                            "rss_max_items": 8,
                            "freshrss_enabled": false,
                            "freshrss_url": "https://rss.local",
                            "freshrss_username": "norman",
                            "freshrss_password": "api-secret-value",
                            "freshrss_feed_ids": ["feed/12", "feed/3"],
                            "freshrss_unread_only": true,
                            "calendar_enabled": false,
                            "calendar_max_events": 5
                        })
                        .to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let updated_settings: models::PublicSettings = serde_json::from_slice(&body).unwrap();
        assert_eq!(updated_settings.weather_location, "Berlin");
        assert_eq!(updated_settings.rss_max_items, 8);
        assert_eq!(updated_settings.freshrss_url, "https://rss.local");
        assert!(updated_settings.freshrss_has_password);
        assert_eq!(updated_settings.freshrss_feed_ids, vec!["feed/12", "feed/3"]);
        assert!(updated_settings.freshrss_unread_only);
        assert_eq!(updated_settings.calendar_max_events, 5);

        let res = app
            .oneshot(Request::builder().uri("/api/widgets").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let body = res.into_body().collect().await.unwrap().to_bytes();
        let wdata: models::WidgetsDataResponse = serde_json::from_slice(&body).unwrap();
        assert!(wdata.weather.is_none());
        assert!(wdata.rss.is_none());
        assert!(wdata.calendar.is_none());

        let _ = std::fs::remove_dir_all(tmp);
    }
}
