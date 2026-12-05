use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use serde_json::{Value, json};

use crate::auth::AdminAuth;
use crate::error::AppResult;
use crate::models::{
    CreateWorkspaceRequest, ReorderIdsRequest, ScratchpadData, UpdateScratchpadRequest,
    UpdateWorkspaceRequest, Workspace,
};
use crate::routes::AppState;

pub async fn list_workspaces(State(state): State<AppState>) -> AppResult<Json<Vec<Workspace>>> {
    let items = state.db.list_workspaces()?;
    Ok(Json(items))
}

pub async fn create_workspace(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Json(req): Json<CreateWorkspaceRequest>,
) -> AppResult<(StatusCode, Json<Workspace>)> {
    let created = state.db.create_workspace(req)?;
    Ok((StatusCode::CREATED, Json(created)))
}

pub async fn update_workspace(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(req): Json<UpdateWorkspaceRequest>,
) -> AppResult<Json<Workspace>> {
    let updated = state.db.update_workspace(id, req)?;
    Ok(Json(updated))
}

pub async fn delete_workspace(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> AppResult<Json<Value>> {
    state.db.delete_workspace(id)?;
    state.health.trigger_refresh();
    Ok(Json(json!({ "ok": true })))
}

pub async fn reorder_workspaces(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Json(req): Json<ReorderIdsRequest>,
) -> AppResult<Json<Value>> {
    state.db.reorder_workspaces(&req.ids)?;
    Ok(Json(json!({ "ok": true })))
}

pub async fn get_scratchpad(
    _auth: AdminAuth,
    State(state): State<AppState>,
) -> AppResult<Json<ScratchpadData>> {
    let data = state.db.get_scratchpad()?;
    Ok(Json(data))
}

pub async fn save_scratchpad(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Json(req): Json<UpdateScratchpadRequest>,
) -> AppResult<Json<ScratchpadData>> {
    let saved = state.db.save_scratchpad(&req.content)?;
    Ok(Json(saved))
}
