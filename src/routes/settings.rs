use axum::Json;
use axum::extract::State;
use serde_json::{Value, json};

use crate::auth::AdminAuth;
use crate::error::AppResult;
use crate::models::{ExportPayload, PublicSettings, UpdateSettingsRequest};
use crate::routes::AppState;

pub async fn update_settings(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Json(req): Json<UpdateSettingsRequest>,
) -> AppResult<Json<PublicSettings>> {
    let updated = state.db.update_settings(req)?;
    Ok(Json(updated))
}

pub async fn export_data(
    _auth: AdminAuth,
    State(state): State<AppState>,
) -> AppResult<Json<ExportPayload>> {
    let payload = state.db.export_all()?;
    Ok(Json(payload))
}

pub async fn import_data(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Json(payload): Json<ExportPayload>,
) -> AppResult<Json<Value>> {
    state.db.import_all(payload)?;
    state.health.trigger_refresh();
    Ok(Json(json!({ "ok": true })))
}
