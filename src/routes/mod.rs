pub mod auth;
pub mod bangs;
pub mod categories;
pub mod dashboard;
pub mod links;
pub mod media;
pub mod settings;
pub mod tools;
pub mod workspaces;

use axum::Router;
use axum::extract::{DefaultBodyLimit, Request};
use axum::http::{HeaderValue, header};
use axum::middleware::{self, Next};
use axum::response::Response;
use axum::routing::{delete, get, post, put};
use tower_http::trace::TraceLayer;

use crate::config::AppConfig;
use crate::db::Database;
use crate::healthcheck::HealthChecker;
use crate::selfhst::SelfhstCatalog;
use crate::widgets::WidgetService;

#[derive(Clone)]
pub struct AppState {
    pub db: Database,
    pub config: AppConfig,
    pub selfhst: SelfhstCatalog,
    pub health: HealthChecker,
    pub widgets: WidgetService,
}

pub fn build_router(state: AppState) -> Router {
    let api = Router::new()
        .route("/health", get(dashboard::health))
        .route("/dashboard", get(dashboard::get_dashboard))
        .route("/widgets", get(dashboard::get_widgets))
        .route("/widgets/freshrss/feeds", post(dashboard::list_freshrss_feeds))
        // Auth
        .route("/auth/status", get(auth::status))
        .route("/auth/login", post(auth::login))
        .route("/auth/logout", post(auth::logout))
        .route("/auth/password", put(auth::update_password))
        // Settings & Backup
        .route("/settings", put(settings::update_settings))
        .route("/export", get(settings::export_data))
        .route("/export/bookmarks", get(tools::export_bookmarks))
        .route("/qr", get(tools::qr_svg))
        .route("/import", post(settings::import_data))
        // Workspaces & Scratchpad
        .route(
            "/workspaces",
            get(workspaces::list_workspaces).post(workspaces::create_workspace),
        )
        .route("/workspaces/reorder", put(workspaces::reorder_workspaces))
        .route(
            "/workspaces/{id}",
            put(workspaces::update_workspace).delete(workspaces::delete_workspace),
        )
        .route(
            "/scratchpad",
            get(workspaces::get_scratchpad).put(workspaces::save_scratchpad),
        )
        // Categories
        .route("/categories", post(categories::create_category))
        .route("/categories/reorder", put(categories::reorder_categories))
        .route(
            "/categories/{id}",
            put(categories::update_category).delete(categories::delete_category),
        )
        // Links
        .route("/links", post(links::create_link))
        .route("/links/reorder", put(links::reorder_links))
        .route(
            "/links/{id}",
            put(links::update_link).delete(links::delete_link),
        )
        // Custom Bangs, Bookmarks Import & Healthchecks
        .route("/bangs", get(bangs::list_bangs).post(bangs::create_bang))
        .route(
            "/bangs/{id}",
            put(bangs::update_bang).delete(bangs::delete_bang),
        )
        .route("/bookmarks/import", post(bangs::import_bookmarks))
        .route("/healthchecks", get(bangs::get_healthchecks))
        .route("/healthchecks/refresh", post(bangs::refresh_healthchecks))
        // Media (Icons & Backgrounds)
        .route("/icons", get(media::list_icons))
        .route("/icons/upload", post(media::upload_icon))
        .route("/icons/fetch-favicon", post(media::fetch_favicon))
        .route("/icons/selfhst", get(media::search_selfhst_icons))
        .route("/icons/selfhst/import", post(media::import_selfhst))
        .route("/icons/{filename}", delete(media::delete_icon))
        .route("/backgrounds/upload", post(media::upload_background));

    Router::new()
        .nest("/api", api)
        .route("/uploads/{kind}/{filename}", get(media::serve_upload))
        .route("/", get(dashboard::serve_index))
        .route("/settings", get(dashboard::serve_settings))
        .route("/favicon.ico", get(dashboard::serve_favicon))
        .route("/manifest.webmanifest", get(dashboard::serve_manifest))
        .route("/sw.js", get(dashboard::serve_sw))
        .route("/static/{*path}", get(dashboard::serve_static))
        .layer(middleware::from_fn(add_security_headers))
        .layer(DefaultBodyLimit::max(16 * 1024 * 1024))
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

async fn add_security_headers(req: Request, next: Next) -> Response {
    let mut resp = next.run(req).await;
    let headers = resp.headers_mut();
    headers
        .entry(header::X_CONTENT_TYPE_OPTIONS)
        .or_insert(HeaderValue::from_static("nosniff"));
    headers
        .entry(header::X_FRAME_OPTIONS)
        .or_insert(HeaderValue::from_static("SAMEORIGIN"));
    headers
        .entry(header::REFERRER_POLICY)
        .or_insert(HeaderValue::from_static("same-origin"));
    resp
}
