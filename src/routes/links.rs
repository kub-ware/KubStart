use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use serde_json::{Value, json};

use crate::auth::AdminAuth;
use crate::error::AppResult;
use crate::models::{CreateLinkRequest, LinkItem, ReorderLinksRequest, UpdateLinkRequest};
use crate::routes::AppState;

pub async fn create_link(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Json(req): Json<CreateLinkRequest>,
) -> AppResult<(StatusCode, Json<LinkItem>)> {
    let created = state.db.create_link(req)?;
    if created.healthcheck_enabled {
        state.health.trigger_refresh();
    }
    Ok((StatusCode::CREATED, Json(created)))
}

pub async fn update_link(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(req): Json<UpdateLinkRequest>,
) -> AppResult<Json<LinkItem>> {
    let updated = state.db.update_link(id, req)?;
    state.health.trigger_refresh();
    Ok(Json(updated))
}

pub async fn delete_link(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> AppResult<Json<Value>> {
    state.db.delete_link(id)?;
    state.health.trigger_refresh();
    Ok(Json(json!({ "ok": true })))
}

pub async fn reorder_links(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Json(req): Json<ReorderLinksRequest>,
) -> AppResult<Json<Value>> {
    state.db.reorder_links(&req.items)?;
    Ok(Json(json!({ "ok": true })))
}
