use axum::Json;
use axum::extract::{Path, Query, State};
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};
use rust_embed::Embed;
use serde::Deserialize;
use serde_json::{Value, json};

use crate::auth::AdminAuth;
use crate::error::{AppError, AppResult};
use crate::models::{
    DashboardResponse, FreshRssFeedsRequest, FreshRssFeedsResponse, WidgetsDataResponse,
};
use crate::routes::AppState;
use crate::widgets::fetch_freshrss_subscriptions;

#[derive(Embed)]
#[folder = "static/"]
struct StaticAssets;

pub async fn health() -> Json<Value> {
    Json(json!({ "status": "ok" }))
}

pub async fn get_dashboard(State(state): State<AppState>) -> AppResult<Json<DashboardResponse>> {
    let settings = state.db.get_public_settings()?;
    let workspaces = state.db.list_workspaces()?;
    let categories = state.db.list_categories()?;
    let links = state.db.list_links()?;
    let custom_bangs = state.db.list_bangs()?;
    Ok(Json(DashboardResponse {
        settings,
        workspaces,
        categories,
        links,
        custom_bangs,
    }))
}

#[derive(Debug, Deserialize)]
pub struct WidgetsQuery {
    #[serde(default)]
    pub refresh: bool,
}

pub async fn get_widgets(
    State(state): State<AppState>,
    Query(query): Query<WidgetsQuery>,
) -> AppResult<Json<WidgetsDataResponse>> {
    let settings = state.db.get_public_settings()?;
    let freshrss_pw = state.db.get_freshrss_password()?;
    let data = state
        .widgets
        .fetch_all(&settings, &freshrss_pw, query.refresh)
        .await;
    Ok(Json(data))
}

pub async fn list_freshrss_feeds(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Json(req): Json<FreshRssFeedsRequest>,
) -> AppResult<Json<FreshRssFeedsResponse>> {
    let settings = state.db.get_public_settings()?;
    let url = req
        .url
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(settings.freshrss_url.trim())
        .to_string();
    let username = req
        .username
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(settings.freshrss_username.trim())
        .to_string();
    let saved_pw = state.db.get_freshrss_password()?;
    let password = req
        .password
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(saved_pw.trim())
        .to_string();

    let feeds = fetch_freshrss_subscriptions(&url, &username, &password)
        .await
        .map_err(AppError::bad_request)?;

    Ok(Json(FreshRssFeedsResponse { feeds }))
}

pub async fn serve_index() -> Response {
    serve_embedded("index.html")
}

pub async fn serve_settings() -> Response {
    serve_embedded("settings.html")
}

pub async fn serve_favicon() -> Response {
    serve_embedded("img/favicon-32.png")
}

pub async fn serve_manifest() -> Response {
    match StaticAssets::get("manifest.webmanifest") {
        Some(content) => (
            [(
                header::CONTENT_TYPE,
                "application/manifest+json; charset=utf-8".to_string(),
            )],
            content.data.into_owned(),
        )
            .into_response(),
        None => StatusCode::NOT_FOUND.into_response(),
    }
}

pub async fn serve_sw() -> Response {
    match StaticAssets::get("sw.js") {
        Some(content) => (
            [
                (
                    header::CONTENT_TYPE,
                    "application/javascript; charset=utf-8".to_string(),
                ),
                (header::CACHE_CONTROL, "no-cache".to_string()),
                (
                    header::HeaderName::from_static("service-worker-allowed"),
                    "/".to_string(),
                ),
            ],
            content.data.into_owned(),
        )
            .into_response(),
        None => StatusCode::NOT_FOUND.into_response(),
    }
}

pub async fn serve_static(Path(path): Path<String>) -> Response {
    let clean = path.trim_start_matches('/');
    if clean.contains("..") {
        return StatusCode::BAD_REQUEST.into_response();
    }
    serve_embedded(clean)
}

fn serve_embedded(path: &str) -> Response {
    match StaticAssets::get(path) {
        Some(content) => {
            let mime = mime_guess::from_path(path).first_or_octet_stream();
            (
                [(header::CONTENT_TYPE, mime.as_ref().to_string())],
                content.data.into_owned(),
            )
                .into_response()
        }
        None => StatusCode::NOT_FOUND.into_response(),
    }
}
