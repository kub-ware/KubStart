use axum::Json;
use axum::extract::{Multipart, Path, Query, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

use crate::auth::AdminAuth;
use crate::error::{AppError, AppResult};
use crate::favicon::{detect_icon_extension, fetch_and_save_favicon};
use crate::models::{FetchFaviconRequest, UploadedFileResponse};
use crate::routes::AppState;
use crate::selfhst::{SelfhstImportRequest, SelfhstSearchResponse, import_selfhst_icon};

const MAX_ICON_UPLOAD_BYTES: usize = 5 * 1024 * 1024;
const MAX_BG_UPLOAD_BYTES: usize = 15 * 1024 * 1024;

pub async fn list_icons(
    _auth: AdminAuth,
    State(state): State<AppState>,
) -> AppResult<Json<Vec<UploadedFileResponse>>> {
    let dir = state.config.icons_dir();
    if !dir.exists() {
        return Ok(Json(Vec::new()));
    }

    let mut entries: Vec<(std::time::SystemTime, UploadedFileResponse)> = Vec::new();
    for entry in std::fs::read_dir(&dir)? {
        let entry = entry?;
        if !entry.file_type()?.is_file() {
            continue;
        }
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') {
            continue;
        }
        let modified = entry
            .metadata()
            .and_then(|m| m.modified())
            .unwrap_or(std::time::SystemTime::UNIX_EPOCH);
        entries.push((
            modified,
            UploadedFileResponse {
                url: format!("/uploads/icons/{name}"),
                filename: name,
            },
        ));
    }

    entries.sort_by(|a, b| b.0.cmp(&a.0));
    Ok(Json(entries.into_iter().map(|(_, item)| item).collect()))
}

pub async fn upload_icon(
    _auth: AdminAuth,
    State(state): State<AppState>,
    mut multipart: Multipart,
) -> AppResult<(StatusCode, Json<UploadedFileResponse>)> {
    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|e| AppError::bad_request(format!("Upload-Fehler: {e}")))?
    {
        let file_name = field.file_name().unwrap_or("").to_lowercase();
        let content_type = field.content_type().unwrap_or("").to_lowercase();
        let bytes = field
            .bytes()
            .await
            .map_err(|e| AppError::bad_request(format!("Datei konnte nicht gelesen werden: {e}")))?;

        if bytes.is_empty() {
            return Err(AppError::bad_request("Die hochgeladene Datei ist leer"));
        }
        if bytes.len() > MAX_ICON_UPLOAD_BYTES {
            return Err(AppError::bad_request(
                "Icon ist zu groß (maximal 5 MB erlaubt)",
            ));
        }

        let ext = detect_icon_extension(&bytes, &content_type, &file_name).ok_or_else(|| {
            AppError::bad_request(
                "Nicht unterstütztes Bildformat (erlaubt: PNG, SVG, WebP, JPG, GIF, ICO)",
            )
        })?;

        let dir = state.config.icons_dir();
        std::fs::create_dir_all(&dir)?;
        let filename = format!("{}.{ext}", Uuid::new_v4());
        std::fs::write(dir.join(&filename), &bytes)?;

        return Ok((
            StatusCode::CREATED,
            Json(UploadedFileResponse {
                url: format!("/uploads/icons/{filename}"),
                filename,
            }),
        ));
    }

    Err(AppError::bad_request("Keine Datei im Upload gefunden"))
}

pub async fn fetch_favicon(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Json(req): Json<FetchFaviconRequest>,
) -> AppResult<Json<UploadedFileResponse>> {
    let saved = fetch_and_save_favicon(&req.url, &state.config.icons_dir()).await?;
    Ok(Json(saved))
}

#[derive(Debug, Deserialize)]
pub struct SelfhstQuery {
    #[serde(default)]
    pub q: String,
    #[serde(default)]
    pub category: String,
    #[serde(default)]
    pub offset: usize,
    #[serde(default)]
    pub limit: usize,
    #[serde(default)]
    pub refresh: bool,
}

pub async fn search_selfhst_icons(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Query(params): Query<SelfhstQuery>,
) -> AppResult<Json<SelfhstSearchResponse>> {
    let result = state
        .selfhst
        .search(
            &params.q,
            &params.category,
            params.offset,
            params.limit,
            params.refresh,
        )
        .await?;
    Ok(Json(result))
}

pub async fn import_selfhst(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Json(req): Json<SelfhstImportRequest>,
) -> AppResult<(StatusCode, Json<UploadedFileResponse>)> {
    let saved = import_selfhst_icon(&req, &state.config.icons_dir()).await?;
    Ok((StatusCode::CREATED, Json(saved)))
}

pub async fn delete_icon(
    _auth: AdminAuth,
    State(state): State<AppState>,
    Path(filename): Path<String>,
) -> AppResult<Json<Value>> {
    validate_safe_filename(&filename)?;
    let path = state.config.icons_dir().join(&filename);
    if path.exists() {
        std::fs::remove_file(path)?;
    }
    Ok(Json(json!({ "ok": true })))
}

pub async fn upload_background(
    _auth: AdminAuth,
    State(state): State<AppState>,
    mut multipart: Multipart,
) -> AppResult<(StatusCode, Json<UploadedFileResponse>)> {
    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|e| AppError::bad_request(format!("Upload-Fehler: {e}")))?
    {
        let file_name = field.file_name().unwrap_or("").to_lowercase();
        let content_type = field.content_type().unwrap_or("").to_lowercase();
        let bytes = field
            .bytes()
            .await
            .map_err(|e| AppError::bad_request(format!("Datei konnte nicht gelesen werden: {e}")))?;

        if bytes.is_empty() {
            return Err(AppError::bad_request("Die hochgeladene Datei ist leer"));
        }
        if bytes.len() > MAX_BG_UPLOAD_BYTES {
            return Err(AppError::bad_request(
                "Hintergrundbild ist zu groß (maximal 15 MB erlaubt)",
            ));
        }

        let ext = detect_icon_extension(&bytes, &content_type, &file_name).ok_or_else(|| {
            AppError::bad_request("Nicht unterstütztes Bildformat (PNG, JPG, WebP, GIF, SVG)")
        })?;

        let dir = state.config.backgrounds_dir();
        std::fs::create_dir_all(&dir)?;
        let filename = format!("{}.{ext}", Uuid::new_v4());
        std::fs::write(dir.join(&filename), &bytes)?;

        return Ok((
            StatusCode::CREATED,
            Json(UploadedFileResponse {
                url: format!("/uploads/backgrounds/{filename}"),
                filename,
            }),
        ));
    }

    Err(AppError::bad_request("Keine Datei im Upload gefunden"))
}

pub async fn serve_upload(
    State(state): State<AppState>,
    Path((kind, filename)): Path<(String, String)>,
) -> Response {
    if validate_safe_filename(&filename).is_err() {
        return StatusCode::BAD_REQUEST.into_response();
    }

    let base_dir = match kind.as_str() {
        "icons" => state.config.icons_dir(),
        "backgrounds" => state.config.backgrounds_dir(),
        _ => return StatusCode::NOT_FOUND.into_response(),
    };

    let path = base_dir.join(&filename);
    let Ok(bytes) = std::fs::read(&path) else {
        return StatusCode::NOT_FOUND.into_response();
    };

    let mime = mime_guess::from_path(&path).first_or_octet_stream();
    let mut headers = HeaderMap::new();
    headers.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_str(mime.as_ref())
            .unwrap_or_else(|_| HeaderValue::from_static("application/octet-stream")),
    );
    headers.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("public, max-age=31536000, immutable"),
    );
    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );

    // SVGs sicher in Sandbox ausliefern, damit kein JavaScript ausgeführt werden kann
    if filename.to_lowercase().ends_with(".svg") {
        headers.insert(
            header::CONTENT_SECURITY_POLICY,
            HeaderValue::from_static("default-src 'none'; style-src 'unsafe-inline'; sandbox"),
        );
    }

    (headers, bytes).into_response()
}

fn validate_safe_filename(name: &str) -> AppResult<()> {
    if name.is_empty()
        || name.contains("..")
        || name.contains('/')
        || name.contains('\\')
        || name.starts_with('.')
    {
        return Err(AppError::bad_request("Ungültiger Dateiname"));
    }
    Ok(())
}
