use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use serde_json::{Value, json};

use crate::auth::AdminAuth;
use crate::error::AppResult;
use crate::models::{Category, CreateCategoryRequest, ReorderIdsRequest, UpdateCategoryRequest};
use crate::routes::AppState;

pub async fn create_category(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Json(req): Json<CreateCategoryRequest>,
) -> AppResult<(StatusCode, Json<Category>)> {
    let created = state.db.create_category(req)?;
    Ok((StatusCode::CREATED, Json(created)))
}

pub async fn update_category(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(req): Json<UpdateCategoryRequest>,
) -> AppResult<Json<Category>> {
    let updated = state.db.update_category(id, req)?;
    Ok(Json(updated))
}

pub async fn delete_category(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> AppResult<Json<Value>> {
    state.db.delete_category(id)?;
    Ok(Json(json!({ "ok": true })))
}

pub async fn reorder_categories(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Json(req): Json<ReorderIdsRequest>,
) -> AppResult<Json<Value>> {
    state.db.reorder_categories(&req.ids)?;
    Ok(Json(json!({ "ok": true })))
}
