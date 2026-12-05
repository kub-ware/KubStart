use std::collections::HashMap;

use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use serde_json::{Value, json};

use crate::auth::AdminAuth;
use crate::error::AppResult;
use crate::models::{
    BookmarkImportRequest, BookmarkImportResponse, CreateBangRequest, CustomBang, LinkHealthStatus,
    UpdateBangRequest,
};
use crate::routes::AppState;

pub async fn list_bangs(State(state): State<AppState>) -> AppResult<Json<Vec<CustomBang>>> {
    let items = state.db.list_bangs()?;
    Ok(Json(items))
}

pub async fn create_bang(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Json(req): Json<CreateBangRequest>,
) -> AppResult<(StatusCode, Json<CustomBang>)> {
    let created = state.db.create_bang(req)?;
    Ok((StatusCode::CREATED, Json(created)))
}

pub async fn update_bang(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(req): Json<UpdateBangRequest>,
) -> AppResult<Json<CustomBang>> {
    let updated = state.db.update_bang(id, req)?;
    Ok(Json(updated))
}

pub async fn delete_bang(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> AppResult<Json<Value>> {
    state.db.delete_bang(id)?;
    Ok(Json(json!({ "ok": true })))
}

pub async fn import_bookmarks(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Json(req): Json<BookmarkImportRequest>,
) -> AppResult<Json<BookmarkImportResponse>> {
    let res = state.db.import_bookmarks(req)?;
    Ok(Json(res))
}

pub async fn get_healthchecks(
    State(state): State<AppState>,
) -> Json<HashMap<i64, LinkHealthStatus>> {
    Json(state.health.snapshot())
}

pub async fn refresh_healthchecks(
    _auth: AdminAuth,
    State(state): State<AppState>,
) -> Json<HashMap<i64, LinkHealthStatus>> {
    state.health.run_once(&state.db).await;
    Json(state.health.snapshot())
}
