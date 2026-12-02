use axum::Json;
use axum::extract::State;
use axum_extra::extract::CookieJar;
use serde_json::{Value, json};

use crate::auth::{
    AdminAuth, SESSION_COOKIE_NAME, SESSION_TTL_SECONDS, build_logout_cookie, build_session_cookie,
    generate_session_token, hash_password, is_request_authenticated, verify_password,
};
use crate::error::{AppError, AppResult};
use crate::models::{AuthStatusResponse, LoginRequest, UpdatePasswordRequest};
use crate::routes::AppState;

pub async fn status(
    State(state): State<AppState>,
    jar: CookieJar,
) -> AppResult<Json<AuthStatusResponse>> {
    let auth_enabled = state.db.is_auth_enabled()?;
    let authenticated = is_request_authenticated(&state, &jar)?;
    Ok(Json(AuthStatusResponse {
        auth_enabled,
        authenticated,
    }))
}

pub async fn login(
    State(state): State<AppState>,
    jar: CookieJar,
    Json(req): Json<LoginRequest>,
) -> AppResult<(CookieJar, Json<Value>)> {
    if !state.db.is_auth_enabled()? {
        return Ok((jar, Json(json!({ "ok": true }))));
    }

    let hash = state.db.get_password_hash()?;
    if !verify_password(&req.password, &hash) {
        return Err(AppError::unauthorized("Falsches Passwort"));
    }

    let token = generate_session_token();
    state.db.create_session(&token, SESSION_TTL_SECONDS)?;
    let jar = jar.add(build_session_cookie(token));

    Ok((jar, Json(json!({ "ok": true }))))
}

pub async fn logout(
    State(state): State<AppState>,
    jar: CookieJar,
) -> AppResult<(CookieJar, Json<Value>)> {
    if let Some(cookie) = jar.get(SESSION_COOKIE_NAME) {
        let _ = state.db.delete_session(cookie.value());
    }
    let jar = jar.add(build_logout_cookie());
    Ok((jar, Json(json!({ "ok": true }))))
}

pub async fn update_password(
    _auth: AdminAuth,
    State(state): State<AppState>,
    jar: CookieJar,
    Json(req): Json<UpdatePasswordRequest>,
) -> AppResult<(CookieJar, Json<Value>)> {
    let currently_enabled = state.db.is_auth_enabled()?;

    if currently_enabled {
        let current = req.current_password.as_deref().unwrap_or("");
        let hash = state.db.get_password_hash()?;
        if !verify_password(current, &hash) {
            return Err(AppError::bad_request("Aktuelles Passwort ist nicht korrekt"));
        }
    }

    if !req.enabled {
        state.db.set_auth(false, Some(""))?;
        state.db.clear_all_sessions()?;
        let jar = jar.add(build_logout_cookie());
        return Ok((jar, Json(json!({ "auth_enabled": false }))));
    }

    let new_pw = req
        .new_password
        .as_deref()
        .filter(|s| !s.is_empty())
        .ok_or_else(|| AppError::bad_request("Bitte ein neues Passwort angeben"))?;

    let hash = hash_password(new_pw)?;
    state.db.set_auth(true, Some(&hash))?;
    state.db.clear_all_sessions()?;

    // Direkt eine frische Session ausstellen, damit der Benutzer angemeldet bleibt
    let token = generate_session_token();
    state.db.create_session(&token, SESSION_TTL_SECONDS)?;
    let jar = jar.add(build_session_cookie(token));

    Ok((jar, Json(json!({ "auth_enabled": true }))))
}
