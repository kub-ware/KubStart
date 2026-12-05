use argon2::password_hash::rand_core::OsRng;
use argon2::password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString};
use argon2::Argon2;
use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use axum_extra::extract::cookie::{Cookie, CookieJar, SameSite};
use rand::RngCore;

use crate::error::{AppError, AppResult};
use crate::routes::AppState;

pub const SESSION_COOKIE_NAME: &str = "kubstart_session";
pub const SESSION_TTL_SECONDS: i64 = 60 * 60 * 24 * 14; // 14 Tage

pub fn hash_password(password: &str) -> AppResult<String> {
    if password.len() < 4 {
        return Err(AppError::bad_request(
            "Passwort muss mindestens 4 Zeichen lang sein",
        ));
    }
    let salt = SaltString::generate(&mut OsRng);
    let argon2 = Argon2::default();
    let hash = argon2
        .hash_password(password.as_bytes(), &salt)
        .map_err(|e| AppError::internal(format!("Passwort-Hashing fehlgeschlagen: {e}")))?
        .to_string();
    Ok(hash)
}

pub fn verify_password(password: &str, hash: &str) -> bool {
    let Ok(parsed) = PasswordHash::new(hash) else {
        return false;
    };
    Argon2::default()
        .verify_password(password.as_bytes(), &parsed)
        .is_ok()
}

pub fn generate_session_token() -> String {
    let mut bytes = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut bytes);
    hex::encode(bytes)
}

pub fn build_session_cookie(token: String, secure: bool) -> Cookie<'static> {
    let mut builder = Cookie::build((SESSION_COOKIE_NAME, token))
        .path("/")
        .http_only(true)
        .same_site(SameSite::Lax)
        .max_age(time::Duration::seconds(SESSION_TTL_SECONDS));
    if secure {
        builder = builder.secure(true);
    }
    builder.build()
}

pub fn build_logout_cookie(secure: bool) -> Cookie<'static> {
    let mut builder = Cookie::build((SESSION_COOKIE_NAME, String::new()))
        .path("/")
        .http_only(true)
        .same_site(SameSite::Lax)
        .max_age(time::Duration::ZERO);
    if secure {
        builder = builder.secure(true);
    }
    builder.build()
}

pub fn is_https_request(headers: &axum::http::HeaderMap) -> bool {
    headers
        .get("x-forwarded-proto")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.split(',').next().unwrap_or("").trim().eq_ignore_ascii_case("https"))
        .unwrap_or(false)
}

pub fn is_request_authenticated(state: &AppState, jar: &CookieJar) -> AppResult<bool> {
    if !state.db.is_auth_enabled()? {
        return Ok(true);
    }
    let Some(cookie) = jar.get(SESSION_COOKIE_NAME) else {
        return Ok(false);
    };
    state.db.is_session_valid(cookie.value())
}

/// Axum-Extractor: prüft Session, wenn Passwortschutz aktiviert ist.
pub struct AdminAuth;

impl FromRequestParts<AppState> for AdminAuth {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        if !state.db.is_auth_enabled()? {
            return Ok(AdminAuth);
        }
        let jar = CookieJar::from_headers(&parts.headers);
        let Some(cookie) = jar.get(SESSION_COOKIE_NAME) else {
            return Err(AppError::unauthorized("Anmeldung erforderlich"));
        };
        if state.db.is_session_valid(cookie.value())? {
            Ok(AdminAuth)
        } else {
            Err(AppError::unauthorized(
                "Sitzung abgelaufen – bitte erneut anmelden",
            ))
        }
    }
}
