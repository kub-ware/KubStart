use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PublicSettings {
    pub site_title: String,
    pub site_subtitle: String,
    pub theme: String,
    pub accent_color: String,
    pub tile_size: String,
    pub columns: String,
    pub background_type: String,
    pub background_value: String,
    pub background_blur: i32,
    pub background_opacity: f32,
    pub search_enabled: bool,
    pub search_engine: String,
    pub search_custom_url: String,
    pub open_links_in_new_tab: bool,
    pub show_clock: bool,
    pub auth_enabled: bool,
}

impl Default for PublicSettings {
    fn default() -> Self {
        Self {
            site_title: "KubStart".to_string(),
            site_subtitle: "Homelab Dashboard".to_string(),
            theme: "dark".to_string(),
            accent_color: "#3b82f6".to_string(),
            tile_size: "medium".to_string(),
            columns: "auto".to_string(),
            background_type: "gradient".to_string(),
            background_value: "aurora".to_string(),
            background_blur: 0,
            background_opacity: 0.45,
            search_enabled: true,
            search_engine: "duckduckgo".to_string(),
            search_custom_url: "https://duckduckgo.com/?q={query}".to_string(),
            open_links_in_new_tab: true,
            show_clock: true,
            auth_enabled: false,
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateSettingsRequest {
    pub site_title: Option<String>,
    pub site_subtitle: Option<String>,
    pub theme: Option<String>,
    pub accent_color: Option<String>,
    pub tile_size: Option<String>,
    pub columns: Option<String>,
    pub background_type: Option<String>,
    pub background_value: Option<String>,
    pub background_blur: Option<i32>,
    pub background_opacity: Option<f32>,
    pub search_enabled: Option<bool>,
    pub search_engine: Option<String>,
    pub search_custom_url: Option<String>,
    pub open_links_in_new_tab: Option<bool>,
    pub show_clock: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Category {
    pub id: i64,
    pub name: String,
    pub icon: String,
    pub position: i64,
    pub collapsed: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateCategoryRequest {
    pub name: String,
    #[serde(default)]
    pub icon: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateCategoryRequest {
    pub name: Option<String>,
    pub icon: Option<String>,
    pub collapsed: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ReorderIdsRequest {
    pub ids: Vec<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LinkItem {
    pub id: i64,
    pub category_id: i64,
    pub title: String,
    pub url: String,
    pub description: String,
    pub icon_type: String,
    pub icon_value: String,
    pub position: i64,
    pub open_in_new_tab: Option<bool>,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateLinkRequest {
    pub category_id: i64,
    pub title: String,
    pub url: String,
    #[serde(default)]
    pub description: String,
    #[serde(default = "default_icon_type")]
    pub icon_type: String,
    #[serde(default)]
    pub icon_value: String,
    pub open_in_new_tab: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateLinkRequest {
    pub category_id: Option<i64>,
    pub title: Option<String>,
    pub url: Option<String>,
    pub description: Option<String>,
    pub icon_type: Option<String>,
    pub icon_value: Option<String>,
    pub open_in_new_tab: Option<Option<bool>>,
}

fn default_icon_type() -> String {
    "initials".to_string()
}

#[derive(Debug, Clone, Deserialize)]
pub struct ReorderLinkEntry {
    pub id: i64,
    pub category_id: i64,
    pub position: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ReorderLinksRequest {
    pub items: Vec<ReorderLinkEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashboardResponse {
    pub settings: PublicSettings,
    pub categories: Vec<Category>,
    pub links: Vec<LinkItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthStatusResponse {
    pub auth_enabled: bool,
    pub authenticated: bool,
}

#[derive(Debug, Clone, Deserialize)]
pub struct LoginRequest {
    pub password: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdatePasswordRequest {
    pub current_password: Option<String>,
    pub new_password: Option<String>,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct UploadedFileResponse {
    pub filename: String,
    pub url: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct FetchFaviconRequest {
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportPayload {
    pub version: u32,
    pub exported_at: String,
    pub settings: PublicSettings,
    pub categories: Vec<ExportCategory>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportCategory {
    pub name: String,
    #[serde(default)]
    pub icon: String,
    #[serde(default)]
    pub collapsed: bool,
    #[serde(default)]
    pub links: Vec<ExportLink>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportLink {
    pub title: String,
    pub url: String,
    #[serde(default)]
    pub description: String,
    #[serde(default = "default_icon_type")]
    pub icon_type: String,
    #[serde(default)]
    pub icon_value: String,
    pub open_in_new_tab: Option<bool>,
}
