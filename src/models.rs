use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PublicSettings {
    pub site_title: String,
    pub site_subtitle: String,
    #[serde(default = "default_layout")]
    pub layout: String,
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
    // Info-Widgets (Wetter, RSS/Atom, ICS-Kalender)
    #[serde(default)]
    pub weather_enabled: bool,
    #[serde(default)]
    pub weather_location: String,
    #[serde(default = "default_weather_unit")]
    pub weather_unit: String,
    #[serde(default = "default_weather_position")]
    pub weather_position: String,
    #[serde(default)]
    pub rss_enabled: bool,
    #[serde(default)]
    pub rss_feeds: String,
    #[serde(default = "default_rss_max_items")]
    pub rss_max_items: i32,
    #[serde(default)]
    pub freshrss_enabled: bool,
    #[serde(default)]
    pub freshrss_url: String,
    #[serde(default)]
    pub freshrss_username: String,
    #[serde(default)]
    pub freshrss_has_password: bool,
    #[serde(default)]
    pub freshrss_feed_ids: Vec<String>,
    #[serde(default)]
    pub freshrss_unread_only: bool,
    #[serde(default)]
    pub calendar_enabled: bool,
    #[serde(default)]
    pub calendar_ics_urls: String,
    #[serde(default = "default_calendar_max_events")]
    pub calendar_max_events: i32,
    // Sprache der Oberfläche: "auto" (Browser) | "de" | "en"
    #[serde(default = "default_language")]
    pub language: String,
    // Eigenes CSS, das auf der Startseite eingebunden wird
    #[serde(default)]
    pub custom_css: String,
}

pub const CUSTOM_CSS_MAX_BYTES: usize = 64 * 1024;

fn default_language() -> String {
    "auto".to_string()
}

fn default_layout() -> String {
    "terminal".to_string()
}

fn default_weather_unit() -> String {
    "celsius".to_string()
}

fn default_weather_position() -> String {
    "below_search".to_string()
}

fn default_rss_max_items() -> i32 {
    6
}

fn default_calendar_max_events() -> i32 {
    3
}

fn default_hc_interval() -> i64 {
    45
}

impl Default for PublicSettings {
    fn default() -> Self {
        Self {
            site_title: "KubStart".to_string(),
            site_subtitle: "Homelab Dashboard".to_string(),
            layout: default_layout(),
            theme: "ukiyo".to_string(),
            accent_color: "#c84b6b".to_string(),
            tile_size: "medium".to_string(),
            columns: "auto".to_string(),
            background_type: "none".to_string(),
            background_value: "aurora".to_string(),
            background_blur: 0,
            background_opacity: 0.45,
            search_enabled: true,
            search_engine: "duckduckgo".to_string(),
            search_custom_url: "https://duckduckgo.com/?q={query}".to_string(),
            open_links_in_new_tab: true,
            show_clock: true,
            auth_enabled: false,
            weather_enabled: false,
            weather_location: String::new(),
            weather_unit: default_weather_unit(),
            weather_position: default_weather_position(),
            rss_enabled: false,
            rss_feeds: String::new(),
            rss_max_items: default_rss_max_items(),
            freshrss_enabled: false,
            freshrss_url: String::new(),
            freshrss_username: String::new(),
            freshrss_has_password: false,
            freshrss_feed_ids: Vec::new(),
            freshrss_unread_only: false,
            calendar_enabled: false,
            calendar_ics_urls: String::new(),
            calendar_max_events: default_calendar_max_events(),
            language: default_language(),
            custom_css: String::new(),
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateSettingsRequest {
    pub site_title: Option<String>,
    pub site_subtitle: Option<String>,
    pub layout: Option<String>,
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
    pub weather_enabled: Option<bool>,
    pub weather_location: Option<String>,
    pub weather_unit: Option<String>,
    pub weather_position: Option<String>,
    pub rss_enabled: Option<bool>,
    pub rss_feeds: Option<String>,
    pub rss_max_items: Option<i32>,
    pub freshrss_enabled: Option<bool>,
    pub freshrss_url: Option<String>,
    pub freshrss_username: Option<String>,
    pub freshrss_password: Option<String>,
    pub freshrss_feed_ids: Option<Vec<String>>,
    pub freshrss_unread_only: Option<bool>,
    pub calendar_enabled: Option<bool>,
    pub calendar_ics_urls: Option<String>,
    pub calendar_max_events: Option<i32>,
    pub language: Option<String>,
    pub custom_css: Option<String>,
}

fn default_workspace_id() -> i64 {
    1
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Workspace {
    pub id: i64,
    pub name: String,
    pub icon: String,
    pub position: i64,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateWorkspaceRequest {
    pub name: String,
    #[serde(default)]
    pub icon: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateWorkspaceRequest {
    pub name: Option<String>,
    pub icon: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScratchpadData {
    pub content: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateScratchpadRequest {
    pub content: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Category {
    pub id: i64,
    #[serde(default = "default_workspace_id")]
    pub workspace_id: i64,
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
    #[serde(default)]
    pub workspace_id: Option<i64>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateCategoryRequest {
    pub name: Option<String>,
    pub icon: Option<String>,
    pub collapsed: Option<bool>,
    pub workspace_id: Option<i64>,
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
    #[serde(default)]
    pub icon_original_type: Option<String>,
    #[serde(default)]
    pub icon_original_value: Option<String>,
    pub position: i64,
    pub open_in_new_tab: Option<bool>,
    #[serde(default)]
    pub healthcheck_enabled: bool,
    #[serde(default = "default_hc_interval")]
    pub healthcheck_interval_secs: i64,
    #[serde(default)]
    pub healthcheck_expected_status: Option<u16>,
    #[serde(default)]
    pub healthcheck_keyword: String,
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
    #[serde(default)]
    pub healthcheck_enabled: bool,
    #[serde(default)]
    pub healthcheck_interval_secs: Option<i64>,
    #[serde(default)]
    pub healthcheck_expected_status: Option<u16>,
    #[serde(default)]
    pub healthcheck_keyword: String,
}

fn deserialize_some<'de, T, D>(deserializer: D) -> Result<Option<T>, D::Error>
where
    T: Deserialize<'de>,
    D: serde::Deserializer<'de>,
{
    Deserialize::deserialize(deserializer).map(Some)
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateLinkRequest {
    pub category_id: Option<i64>,
    pub title: Option<String>,
    pub url: Option<String>,
    pub description: Option<String>,
    pub icon_type: Option<String>,
    pub icon_value: Option<String>,
    pub icon_original_type: Option<String>,
    pub icon_original_value: Option<String>,
    #[serde(default)]
    pub clear_icon_original: bool,
    #[serde(default, deserialize_with = "deserialize_some")]
    pub open_in_new_tab: Option<Option<bool>>,
    pub healthcheck_enabled: Option<bool>,
    pub healthcheck_interval_secs: Option<i64>,
    #[serde(default, deserialize_with = "deserialize_some")]
    pub healthcheck_expected_status: Option<Option<u16>>,
    pub healthcheck_keyword: Option<String>,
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
pub struct CustomBang {
    pub id: i64,
    pub trigger: String,
    pub label: String,
    pub url_template: String,
    pub description: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateBangRequest {
    pub trigger: String,
    pub label: String,
    pub url_template: String,
    #[serde(default)]
    pub description: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateBangRequest {
    pub trigger: Option<String>,
    pub label: Option<String>,
    pub url_template: Option<String>,
    pub description: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LinkHealthStatus {
    pub link_id: i64,
    pub status: String, // "up" | "down"
    pub latency_ms: Option<u64>,
    pub status_code: Option<u16>,
    pub checked_at: String,
    #[serde(default)]
    pub uptime_pct: Option<f64>,
    #[serde(default)]
    pub avg_latency_ms: Option<u64>,
    #[serde(default)]
    pub min_latency_ms: Option<u64>,
    #[serde(default)]
    pub max_latency_ms: Option<u64>,
    #[serde(default)]
    pub sample_count: usize,
    #[serde(default)]
    pub sparkline: Vec<Option<u64>>,
    #[serde(default)]
    pub ssl_days_left: Option<i64>,
    #[serde(default)]
    pub ssl_expires_at: Option<String>,
}

#[derive(Debug, Clone)]
pub struct HealthcheckTarget {
    pub id: i64,
    pub url: String,
    pub interval_secs: i64,
    pub expected_status: Option<u16>,
    pub keyword: String,
}

// ==================== INFO-WIDGETS ====================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WeatherDay {
    pub date: String,
    pub weather_code: i32,
    pub condition: String,
    pub temp_min: f64,
    pub temp_max: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WeatherWidgetData {
    pub location_name: String,
    pub temperature: f64,
    pub apparent_temperature: f64,
    pub unit: String,
    pub weather_code: i32,
    pub condition: String,
    pub wind_kmh: f64,
    pub humidity: i32,
    pub daily: Vec<WeatherDay>,
    pub updated_at: String,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RssFeedItem {
    pub title: String,
    pub link: String,
    pub source: String,
    pub published_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RssWidgetData {
    pub items: Vec<RssFeedItem>,
    pub updated_at: String,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CalendarEventItem {
    pub summary: String,
    pub start: String,
    pub end: Option<String>,
    pub all_day: bool,
    pub location: Option<String>,
    pub source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CalendarWidgetData {
    pub events: Vec<CalendarEventItem>,
    pub updated_at: String,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WidgetsDataResponse {
    pub weather: Option<WeatherWidgetData>,
    pub rss: Option<RssWidgetData>,
    pub calendar: Option<CalendarWidgetData>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct FreshRssFeedsRequest {
    #[serde(default)]
    pub url: Option<String>,
    #[serde(default)]
    pub username: Option<String>,
    #[serde(default)]
    pub password: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FreshRssSubscription {
    pub id: String,
    pub title: String,
    pub category: String,
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FreshRssFeedsResponse {
    pub feeds: Vec<FreshRssSubscription>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct BookmarkImportCategory {
    pub name: String,
    #[serde(default)]
    pub icon: String,
    pub links: Vec<BookmarkImportLink>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct BookmarkImportLink {
    pub title: String,
    pub url: String,
    #[serde(default)]
    pub description: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct BookmarkImportRequest {
    #[serde(default)]
    pub workspace_id: Option<i64>,
    pub categories: Vec<BookmarkImportCategory>,
}

#[derive(Debug, Clone, Serialize)]
pub struct BookmarkImportResponse {
    pub imported_categories: usize,
    pub imported_links: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashboardResponse {
    pub settings: PublicSettings,
    #[serde(default)]
    pub workspaces: Vec<Workspace>,
    pub categories: Vec<Category>,
    pub links: Vec<LinkItem>,
    #[serde(default)]
    pub custom_bangs: Vec<CustomBang>,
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
    #[serde(default)]
    pub workspaces: Vec<ExportWorkspace>,
    pub categories: Vec<ExportCategory>,
    #[serde(default)]
    pub custom_bangs: Vec<ExportBang>,
    #[serde(default)]
    pub scratchpad: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportWorkspace {
    pub name: String,
    #[serde(default)]
    pub icon: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportBang {
    pub trigger: String,
    pub label: String,
    pub url_template: String,
    #[serde(default)]
    pub description: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportCategory {
    pub name: String,
    #[serde(default)]
    pub icon: String,
    #[serde(default)]
    pub collapsed: bool,
    #[serde(default)]
    pub workspace: Option<String>,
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
    #[serde(default)]
    pub icon_original_type: Option<String>,
    #[serde(default)]
    pub icon_original_value: Option<String>,
    pub open_in_new_tab: Option<bool>,
    #[serde(default)]
    pub healthcheck_enabled: bool,
    #[serde(default = "default_hc_interval")]
    pub healthcheck_interval_secs: i64,
    #[serde(default)]
    pub healthcheck_expected_status: Option<u16>,
    #[serde(default)]
    pub healthcheck_keyword: String,
}
