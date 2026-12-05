use std::collections::VecDeque;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use axum::Json;
use axum::extract::State;
use axum::http::HeaderMap;
use axum_extra::extract::CookieJar;
use serde_json::{Value, json};

use crate::auth::{
    AdminAuth, SESSION_COOKIE_NAME, SESSION_TTL_SECONDS, build_logout_cookie, build_session_cookie,
    generate_session_token, hash_password, is_https_request, is_request_authenticated,
    verify_password,
};
use crate::error::{AppError, AppResult};
use crate::models::{AuthStatusResponse, LoginRequest, UpdatePasswordRequest};
use crate::routes::AppState;

const LOGIN_RATE_WINDOW: Duration = Duration::from_secs(5 * 60);
const LOGIN_MAX_FAILURES: usize = 10;

fn login_failures() -> &'static Mutex<VecDeque<Instant>> {
    static FAILURES: OnceLock<Mutex<VecDeque<Instant>>> = OnceLock::new();
    FAILURES.get_or_init(|| Mutex::new(VecDeque::new()))
}

fn check_login_rate_limit() -> AppResult<()> {
    let now = Instant::now();
    if let Ok(mut guard) = login_failures().lock() {
        while let Some(&front) = guard.front() {
            if now.duration_since(front) >= LOGIN_RATE_WINDOW {
                guard.pop_front();
            } else {
                break;
            }
        }
        if guard.len() >= LOGIN_MAX_FAILURES {
            return Err(AppError::too_many_requests(
                "Zu viele fehlgeschlagene Anmeldeversuche – bitte 5 Minuten warten",
            ));
        }
    }
    Ok(())
}

fn record_login_failure() {
    if let Ok(mut guard) = login_failures().lock() {
        guard.push_back(Instant::now());
    }
}

fn clear_login_failures() {
    if let Ok(mut guard) = login_failures().lock() {
        guard.clear();
    }
}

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
    headers: HeaderMap,
    jar: CookieJar,
    Json(req): Json<LoginRequest>,
) -> AppResult<(CookieJar, Json<Value>)> {
    if !state.db.is_auth_enabled()? {
        return Ok((jar, Json(json!({ "ok": true }))));
    }

    check_login_rate_limit()?;

    let hash = state.db.get_password_hash()?;
    let password = req.password;
    let valid = tokio::task::spawn_blocking(move || verify_password(&password, &hash))
        .await
        .map_err(|_| AppError::internal("Passwortprüfung fehlgeschlagen"))?;

    if !valid {
        record_login_failure();
        return Err(AppError::unauthorized("Falsches Passwort"));
    }

    clear_login_failures();
    let secure = is_https_request(&headers);
    let token = generate_session_token();
    state.db.create_session(&token, SESSION_TTL_SECONDS)?;
    let jar = jar.add(build_session_cookie(token, secure));

    Ok((jar, Json(json!({ "ok": true }))))
}

pub async fn logout(
    State(state): State<AppState>,
    headers: HeaderMap,
    jar: CookieJar,
) -> AppResult<(CookieJar, Json<Value>)> {
    if let Some(cookie) = jar.get(SESSION_COOKIE_NAME) {
        let _ = state.db.delete_session(cookie.value());
    }
    let secure = is_https_request(&headers);
    let jar = jar.add(build_logout_cookie(secure));
    Ok((jar, Json(json!({ "ok": true }))))
}

pub async fn update_password(
    _auth: AdminAuth,
    State(state): State<AppState>,
    headers: HeaderMap,
    jar: CookieJar,
    Json(req): Json<UpdatePasswordRequest>,
) -> AppResult<(CookieJar, Json<Value>)> {
    let currently_enabled = state.db.is_auth_enabled()?;
    let secure = is_https_request(&headers);

    if currently_enabled {
        let current = req.current_password.unwrap_or_default();
        let hash = state.db.get_password_hash()?;
        let ok = tokio::task::spawn_blocking(move || verify_password(&current, &hash))
            .await
            .map_err(|_| AppError::internal("Passwortprüfung fehlgeschlagen"))?;
        if !ok {
            return Err(AppError::bad_request("Aktuelles Passwort ist nicht korrekt"));
        }
    }

    if !req.enabled {
        state.db.set_auth(false, Some(""))?;
        state.db.clear_all_sessions()?;
        let jar = jar.add(build_logout_cookie(secure));
        return Ok((jar, Json(json!({ "auth_enabled": false }))));
    }

    let new_pw = req
        .new_password
        .filter(|s| !s.is_empty())
        .ok_or_else(|| AppError::bad_request("Bitte ein neues Passwort angeben"))?;

    let hash = tokio::task::spawn_blocking(move || hash_password(&new_pw))
        .await
        .map_err(|_| AppError::internal("Passwort-Hashing fehlgeschlagen"))??;
    state.db.set_auth(true, Some(&hash))?;
    state.db.clear_all_sessions()?;

    // Direkt eine frische Session ausstellen, damit der Benutzer angemeldet bleibt
    let token = generate_session_token();
    state.db.create_session(&token, SESSION_TTL_SECONDS)?;
    let jar = jar.add(build_session_cookie(token, secure));

    Ok((jar, Json(json!({ "auth_enabled": true }))))
}
