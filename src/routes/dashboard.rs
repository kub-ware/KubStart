use axum::Json;
use axum::extract::{Path, State};
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};
use rust_embed::Embed;
use serde_json::{Value, json};

use crate::error::AppResult;
use crate::models::DashboardResponse;
use crate::routes::AppState;

#[derive(Embed)]
#[folder = "static/"]
struct StaticAssets;

pub async fn health() -> Json<Value> {
    Json(json!({ "status": "ok" }))
}

pub async fn get_dashboard(State(state): State<AppState>) -> AppResult<Json<DashboardResponse>> {
    let settings = state.db.get_public_settings()?;
    let categories = state.db.list_categories()?;
    let links = state.db.list_links()?;
    let custom_bangs = state.db.list_bangs()?;
    Ok(Json(DashboardResponse {
        settings,
        categories,
        links,
        custom_bangs,
    }))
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
