use std::collections::HashMap;
use std::sync::{Arc, RwLock};
use std::time::{Duration, Instant};

use chrono::{DateTime, Datelike, Duration as ChronoDuration, Local, NaiveDate, NaiveDateTime, TimeZone, Utc};
use reqwest::Client;
use serde_json::Value;
use url::Url;

use crate::models::{
    CalendarEventItem, CalendarWidgetData, FreshRssSubscription, PublicSettings, RssFeedItem,
    RssWidgetData, WeatherDay, WeatherWidgetData, WidgetsDataResponse,
};

const WEATHER_TTL: Duration = Duration::from_secs(15 * 60);
const FEED_TTL: Duration = Duration::from_secs(10 * 60);
const CALENDAR_TTL: Duration = Duration::from_secs(10 * 60);
const FORCE_REFRESH_COOLDOWN: Duration = Duration::from_secs(10);
const FETCH_TIMEOUT: Duration = Duration::from_secs(6);
const MAX_WIDGET_BODY_BYTES: usize = 2 * 1024 * 1024;
const MAX_FEEDS: usize = 8;
const MAX_CALENDARS: usize = 6;

#[derive(Clone, Default)]
pub struct WidgetService {
    weather_cache: Arc<RwLock<Option<(String, Instant, WeatherWidgetData)>>>,
    rss_cache: Arc<RwLock<Option<(String, Instant, RssWidgetData)>>>,
    calendar_cache: Arc<RwLock<Option<(String, Instant, CalendarWidgetData)>>>,
    geocode_cache: Arc<RwLock<HashMap<String, (f64, f64, String)>>>,
    last_forced_refresh: Arc<RwLock<Option<Instant>>>,
}

impl WidgetService {
    pub fn new() -> Self {
        Self::default()
    }

    pub async fn fetch_all(
        &self,
        settings: &PublicSettings,
        freshrss_password: &str,
        force_refresh: bool,
    ) -> WidgetsDataResponse {
        let effective_refresh = if force_refresh {
            let now = Instant::now();
            if let Ok(mut guard) = self.last_forced_refresh.write() {
                if guard
                    .map(|last| now.duration_since(last) < FORCE_REFRESH_COOLDOWN)
                    .unwrap_or(false)
                {
                    false
                } else {
                    *guard = Some(now);
                    true
                }
            } else {
                false
            }
        } else {
            false
        };

        let client = Client::builder()
            .timeout(FETCH_TIMEOUT)
            .danger_accept_invalid_certs(true)
            .user_agent("KubStart-Widgets/0.2")
            .build()
            .ok();

        let (weather, rss, calendar) = tokio::join!(
            self.get_weather(client.as_ref(), settings, effective_refresh),
            self.get_rss(client.as_ref(), settings, freshrss_password, effective_refresh),
            self.get_calendar(client.as_ref(), settings, effective_refresh),
        );

        WidgetsDataResponse {
            weather,
            rss,
            calendar,
        }
    }

    // ==================== 1. WEATHER (OPEN-METEO) ====================

    async fn get_weather(
        &self,
        client: Option<&Client>,
        settings: &PublicSettings,
        force_refresh: bool,
    ) -> Option<WeatherWidgetData> {
        if !settings.weather_enabled {
            return None;
        }
        let loc = settings.weather_location.trim();
        let unit = if settings.weather_unit == "fahrenheit" {
            "fahrenheit"
        } else {
            "celsius"
        };
        let cache_key = format!("{}|{}", loc.to_lowercase(), unit);

        if !force_refresh {
            if let Ok(guard) = self.weather_cache.read() {
                if let Some((k, ts, data)) = guard.as_ref() {
                    if k == &cache_key && ts.elapsed() < WEATHER_TTL {
                        return Some(data.clone());
                    }
                }
            }
        }

        let now_str = Utc::now().to_rfc3339();
        if loc.is_empty() {
            return Some(weather_error(
                "Kein Ort konfiguriert (Einstellungen → Widgets)",
                unit,
                now_str,
            ));
        }
        let Some(client) = client else {
            return Some(weather_error("HTTP-Client nicht verfügbar", unit, now_str));
        };

        let data = match self.fetch_open_meteo(client, loc, unit).await {
            Ok(w) => w,
            Err(msg) => weather_error(&msg, unit, now_str),
        };

        if data.error.is_none() {
            if let Ok(mut guard) = self.weather_cache.write() {
                *guard = Some((cache_key, Instant::now(), data.clone()));
            }
        }
        Some(data)
    }

    async fn resolve_location(
        &self,
        client: &Client,
        raw: &str,
    ) -> Result<(f64, f64, String), String> {
        // Direkte Koordinaten: "52.52, 13.40"
        if let Some((a, b)) = raw.split_once(',') {
            if let (Ok(lat), Ok(lon)) = (a.trim().parse::<f64>(), b.trim().parse::<f64>()) {
                if (-90.0..=90.0).contains(&lat) && (-180.0..=180.0).contains(&lon) {
                    return Ok((lat, lon, format!("{lat:.2}°, {lon:.2}°")));
                }
            }
        }

        let key = raw.trim().to_lowercase();
        if let Ok(guard) = self.geocode_cache.read() {
            if let Some(hit) = guard.get(&key) {
                return Ok(hit.clone());
            }
        }

        let mut geo_url = Url::parse("https://geocoding-api.open-meteo.com/v1/search")
            .map_err(|_| "Ungültige Geocoding-URL".to_string())?;
        geo_url
            .query_pairs_mut()
            .append_pair("name", raw)
            .append_pair("count", "1")
            .append_pair("language", "de")
            .append_pair("format", "json");

        let resp = client
            .get(geo_url)
            .send()
            .await
            .map_err(|_| "Open-Meteo Geocoding nicht erreichbar".to_string())?;
        let text = resp
            .text()
            .await
            .map_err(|_| "Ungültige Geocoding-Antwort".to_string())?;
        let json: Value =
            serde_json::from_str(&text).map_err(|_| "Ungültige Geocoding-Antwort".to_string())?;

        let first = json
            .get("results")
            .and_then(|r| r.as_array())
            .and_then(|arr| arr.first())
            .ok_or_else(|| format!("Ort „{raw}“ nicht gefunden"))?;

        let lat = first
            .get("latitude")
            .and_then(|v| v.as_f64())
            .ok_or_else(|| "Breitengrad fehlt".to_string())?;
        let lon = first
            .get("longitude")
            .and_then(|v| v.as_f64())
            .ok_or_else(|| "Längengrad fehlt".to_string())?;
        let name = first
            .get("name")
            .and_then(|v| v.as_str())
            .unwrap_or(raw);
        let country = first.get("country_code").and_then(|v| v.as_str());
        let label = match country {
            Some(cc) if !cc.is_empty() => format!("{name}, {cc}"),
            _ => name.to_string(),
        };

        if let Ok(mut guard) = self.geocode_cache.write() {
            guard.insert(key, (lat, lon, label.clone()));
        }
        Ok((lat, lon, label))
    }

    async fn fetch_open_meteo(
        &self,
        client: &Client,
        raw_loc: &str,
        unit: &str,
    ) -> Result<WeatherWidgetData, String> {
        let (lat, lon, location_name) = self.resolve_location(client, raw_loc).await?;

        let mut url = Url::parse("https://api.open-meteo.com/v1/forecast")
            .map_err(|_| "Ungültige Open-Meteo URL".to_string())?;
        url.query_pairs_mut()
            .append_pair("latitude", &format!("{lat:.4}"))
            .append_pair("longitude", &format!("{lon:.4}"))
            .append_pair(
                "current",
                "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m",
            )
            .append_pair("daily", "weather_code,temperature_2m_max,temperature_2m_min")
            .append_pair("forecast_days", "4")
            .append_pair("timezone", "auto")
            .append_pair("temperature_unit", unit);

        let resp = client
            .get(url)
            .send()
            .await
            .map_err(|_| "Open-Meteo API nicht erreichbar".to_string())?;
        if !resp.status().is_success() {
            return Err(format!("Open-Meteo HTTP {}", resp.status().as_u16()));
        }
        let text = resp
            .text()
            .await
            .map_err(|_| "Ungültige Wetter-Antwort".to_string())?;
        let json: Value =
            serde_json::from_str(&text).map_err(|_| "Ungültige Wetter-Antwort".to_string())?;

        let cur = json
            .get("current")
            .ok_or_else(|| "Aktuelle Wetterdaten fehlen".to_string())?;
        let temperature = cur
            .get("temperature_2m")
            .and_then(|v| v.as_f64())
            .unwrap_or(0.0);
        let apparent_temperature = cur
            .get("apparent_temperature")
            .and_then(|v| v.as_f64())
            .unwrap_or(temperature);
        let humidity = cur
            .get("relative_humidity_2m")
            .and_then(|v| v.as_i64())
            .unwrap_or(0) as i32;
        let wind_kmh = cur
            .get("wind_speed_10m")
            .and_then(|v| v.as_f64())
            .unwrap_or(0.0);
        let weather_code = cur
            .get("weather_code")
            .and_then(|v| v.as_i64())
            .unwrap_or(0) as i32;

        let mut daily = Vec::new();
        if let Some(d) = json.get("daily") {
            let dates = d.get("time").and_then(|v| v.as_array());
            let codes = d.get("weather_code").and_then(|v| v.as_array());
            let mins = d.get("temperature_2m_min").and_then(|v| v.as_array());
            let maxs = d.get("temperature_2m_max").and_then(|v| v.as_array());
            if let (Some(dates), Some(codes), Some(mins), Some(maxs)) = (dates, codes, mins, maxs) {
                for i in 0..dates.len().min(4) {
                    let code = codes.get(i).and_then(|v| v.as_i64()).unwrap_or(0) as i32;
                    daily.push(WeatherDay {
                        date: dates[i].as_str().unwrap_or("").to_string(),
                        weather_code: code,
                        condition: wmo_condition_de(code).to_string(),
                        temp_min: mins.get(i).and_then(|v| v.as_f64()).unwrap_or(0.0),
                        temp_max: maxs.get(i).and_then(|v| v.as_f64()).unwrap_or(0.0),
                    });
                }
            }
        }

        Ok(WeatherWidgetData {
            location_name,
            temperature,
            apparent_temperature,
            unit: if unit == "fahrenheit" {
                "°F".to_string()
            } else {
                "°C".to_string()
            },
            weather_code,
            condition: wmo_condition_de(weather_code).to_string(),
            wind_kmh,
            humidity,
            daily,
            updated_at: Utc::now().to_rfc3339(),
            error: None,
        })
    }

    // ==================== 2. RSS / ATOM FEEDS + FRESHRSS ====================

    async fn get_rss(
        &self,
        client: Option<&Client>,
        settings: &PublicSettings,
        freshrss_password: &str,
        force_refresh: bool,
    ) -> Option<RssWidgetData> {
        if !settings.rss_enabled {
            return None;
        }
        let max_items = settings.rss_max_items.clamp(1, 20) as usize;
        let cache_key = format!(
            "{}|{}|{}|{}|{}|{}|{}",
            settings.rss_feeds.trim(),
            max_items,
            settings.freshrss_enabled,
            settings.freshrss_url.trim(),
            settings.freshrss_username.trim(),
            settings.freshrss_unread_only,
            settings.freshrss_feed_ids.join(","),
        );

        if !force_refresh {
            if let Ok(guard) = self.rss_cache.read() {
                if let Some((k, ts, data)) = guard.as_ref() {
                    if k == &cache_key && ts.elapsed() < FEED_TTL {
                        return Some(data.clone());
                    }
                }
            }
        }

        let now_str = Utc::now().to_rfc3339();
        let sources = parse_labeled_urls(&settings.rss_feeds, MAX_FEEDS);
        let use_freshrss = settings.freshrss_enabled;

        if sources.is_empty() && !use_freshrss {
            return Some(RssWidgetData {
                items: Vec::new(),
                updated_at: now_str,
                error: Some(
                    "Keine Feed-URLs oder FreshRSS konfiguriert (Einstellungen → Widgets)"
                        .to_string(),
                ),
            });
        }
        let Some(client) = client else {
            return Some(RssWidgetData {
                items: Vec::new(),
                updated_at: now_str,
                error: Some("HTTP-Client nicht verfügbar".to_string()),
            });
        };

        let mut all_items: Vec<(i64, RssFeedItem)> = Vec::new();
        let mut success_sources = 0usize;
        let mut last_error: Option<String> = None;

        // 2a. Manuelle RSS/Atom-Feeds
        if !sources.is_empty() {
            let mut handles = Vec::with_capacity(sources.len());
            for (label, url) in sources {
                let client = client.clone();
                handles.push(tokio::spawn(async move {
                    let resp = client.get(&url).send().await.ok()?;
                    if !resp.status().is_success() {
                        return None;
                    }
                    let text = read_text_limited(resp, MAX_WIDGET_BODY_BYTES).await.ok()?;
                    Some(parse_feed_xml(&text, &label))
                }));
            }
            for h in handles {
                if let Ok(Some(items)) = h.await {
                    success_sources += 1;
                    all_items.extend(items);
                }
            }
        }

        // 2b. FreshRSS (Google Reader API)
        if use_freshrss {
            match fetch_freshrss_items(client, settings, freshrss_password, max_items).await {
                Ok(items) => {
                    success_sources += 1;
                    all_items.extend(items);
                }
                Err(msg) => {
                    last_error = Some(msg);
                }
            }
        }

        all_items.sort_by(|a, b| b.0.cmp(&a.0));
        let mut seen = std::collections::HashSet::new();
        let items: Vec<RssFeedItem> = all_items
            .into_iter()
            .filter(|(_, item)| seen.insert((item.title.clone(), item.link.clone())))
            .take(max_items)
            .map(|(_, item)| item)
            .collect();

        let error = if success_sources == 0 {
            last_error.or_else(|| Some("Feeds konnten nicht geladen werden".to_string()))
        } else {
            None
        };

        let data = RssWidgetData {
            items,
            updated_at: now_str,
            error,
        };
        if data.error.is_none() {
            if let Ok(mut guard) = self.rss_cache.write() {
                *guard = Some((cache_key, Instant::now(), data.clone()));
            }
        }
        Some(data)
    }

    // ==================== 3. ICS CALENDAR ====================

    async fn get_calendar(
        &self,
        client: Option<&Client>,
        settings: &PublicSettings,
        force_refresh: bool,
    ) -> Option<CalendarWidgetData> {
        if !settings.calendar_enabled {
            return None;
        }
        let max_events = settings.calendar_max_events.clamp(1, 15) as usize;
        let cache_key = format!("{}|{}", settings.calendar_ics_urls.trim(), max_events);

        if !force_refresh {
            if let Ok(guard) = self.calendar_cache.read() {
                if let Some((k, ts, data)) = guard.as_ref() {
                    if k == &cache_key && ts.elapsed() < CALENDAR_TTL {
                        return Some(data.clone());
                    }
                }
            }
        }

        let now_str = Utc::now().to_rfc3339();
        let sources = parse_labeled_urls(&settings.calendar_ics_urls, MAX_CALENDARS);
        if sources.is_empty() {
            return Some(CalendarWidgetData {
                events: Vec::new(),
                updated_at: now_str,
                error: Some("Keine ICS-URLs konfiguriert (Einstellungen → Widgets)".to_string()),
            });
        }
        let Some(client) = client else {
            return Some(CalendarWidgetData {
                events: Vec::new(),
                updated_at: now_str,
                error: Some("HTTP-Client nicht verfügbar".to_string()),
            });
        };

        let mut handles = Vec::with_capacity(sources.len());
        for (label, url) in sources {
            let client = client.clone();
            handles.push(tokio::spawn(async move {
                let resp = client.get(&url).send().await.ok()?;
                if !resp.status().is_success() {
                    return None;
                }
                let text = read_text_limited(resp, MAX_WIDGET_BODY_BYTES).await.ok()?;
                Some(parse_ics_upcoming(&text, &label, Utc::now()))
            }));
        }

        let mut all_events: Vec<(i64, CalendarEventItem)> = Vec::new();
        let mut success_cals = 0usize;
        for h in handles {
            if let Ok(Some(evts)) = h.await {
                success_cals += 1;
                all_events.extend(evts);
            }
        }

        all_events.sort_by_key(|(ts, _)| *ts);
        let events: Vec<CalendarEventItem> = all_events
            .into_iter()
            .take(max_events)
            .map(|(_, ev)| ev)
            .collect();

        let error = if success_cals == 0 {
            Some("ICS-Kalender konnten nicht geladen werden".to_string())
        } else {
            None
        };

        let data = CalendarWidgetData {
            events,
            updated_at: now_str,
            error,
        };
        if data.error.is_none() {
            if let Ok(mut guard) = self.calendar_cache.write() {
                *guard = Some((cache_key, Instant::now(), data.clone()));
            }
        }
        Some(data)
    }
}

fn weather_error(msg: &str, unit: &str, updated_at: String) -> WeatherWidgetData {
    WeatherWidgetData {
        location_name: String::new(),
        temperature: 0.0,
        apparent_temperature: 0.0,
        unit: if unit == "fahrenheit" {
            "°F".to_string()
        } else {
            "°C".to_string()
        },
        weather_code: 0,
        condition: String::new(),
        wind_kmh: 0.0,
        humidity: 0,
        daily: Vec::new(),
        updated_at,
        error: Some(msg.to_string()),
    }
}

fn wmo_condition_de(code: i32) -> &'static str {
    match code {
        0 => "Klar",
        1 => "Überwiegend klar",
        2 => "Teilweise bewölkt",
        3 => "Bewölkt",
        45 | 48 => "Nebel",
        51 | 53 | 55 => "Nieselregen",
        56 | 57 => "Gefrierender Niesel",
        61 | 63 => "Regen",
        65 => "Starker Regen",
        66 | 67 => "Gefrierender Regen",
        71 | 73 => "Schneefall",
        75 | 77 => "Starker Schnee",
        80..=82 => "Regenschauer",
        85 | 86 => "Schneeschauer",
        95 => "Gewitter",
        96 | 99 => "Starkes Gewitter",
        _ => "Wechselhaft",
    }
}

fn parse_labeled_urls(raw: &str, max_count: usize) -> Vec<(String, String)> {
    let mut out = Vec::new();
    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        let (label_opt, url_str) = if let Some((l, r)) = trimmed.split_once('|') {
            (Some(l.trim()), r.trim())
        } else {
            (None, trimmed)
        };
        let Ok(parsed) = Url::parse(url_str) else {
            continue;
        };
        if !matches!(parsed.scheme(), "http" | "https") {
            continue;
        }
        let label = label_opt
            .filter(|s| !s.is_empty())
            .map(|s| s.to_string())
            .unwrap_or_else(|| parsed.host_str().unwrap_or("Feed").to_string());
        out.push((label, url_str.to_string()));
        if out.len() >= max_count {
            break;
        }
    }
    out
}

// ==================== FRESHRSS (GOOGLE READER API) ====================

pub fn normalize_freshrss_api_base(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        return Err("FreshRSS-URL fehlt".to_string());
    }
    let parsed = Url::parse(trimmed).map_err(|_| "Ungültige FreshRSS-URL".to_string())?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err("FreshRSS-URL muss mit http:// oder https:// beginnen".to_string());
    }
    if trimmed.to_ascii_lowercase().ends_with("/api/greader.php") {
        Ok(trimmed.to_string())
    } else {
        Ok(format!("{trimmed}/api/greader.php"))
    }
}

async fn freshrss_client_login(
    client: &Client,
    api_base: &str,
    username: &str,
    password: &str,
) -> Result<String, String> {
    if username.trim().is_empty() || password.trim().is_empty() {
        return Err("FreshRSS-Benutzername und API-Passwort erforderlich".to_string());
    }
    let login_url = format!("{api_base}/accounts/ClientLogin");
    let body = url::form_urlencoded::Serializer::new(String::new())
        .append_pair("Email", username.trim())
        .append_pair("Passwd", password.trim())
        .finish();

    let resp = client
        .post(&login_url)
        .header(
            reqwest::header::CONTENT_TYPE,
            "application/x-www-form-urlencoded",
        )
        .body(body)
        .send()
        .await
        .map_err(|_| "FreshRSS-Server nicht erreichbar".to_string())?;

    if !resp.status().is_success() {
        return Err(
            "FreshRSS-Anmeldung fehlgeschlagen (Benutzername/API-Passwort prüfen & API in FreshRSS aktivieren)"
                .to_string(),
        );
    }
    let text = resp
        .text()
        .await
        .map_err(|_| "Ungültige FreshRSS-Login-Antwort".to_string())?;

    for line in text.lines() {
        if let Some(token) = line.trim().strip_prefix("Auth=") {
            if !token.is_empty() {
                return Ok(token.to_string());
            }
        }
    }
    Err("FreshRSS lieferte kein Auth-Token zurück (API-Passwort prüfen)".to_string())
}

pub fn parse_freshrss_subscriptions_json(text: &str) -> Result<Vec<FreshRssSubscription>, String> {
    let json: Value =
        serde_json::from_str(text).map_err(|_| "Ungültige FreshRSS-Feed-Antwort".to_string())?;
    let subs = json
        .get("subscriptions")
        .and_then(|v| v.as_array())
        .ok_or_else(|| "FreshRSS-Antwort enthält keine subscriptions".to_string())?;

    let mut out = Vec::with_capacity(subs.len());
    for s in subs {
        let Some(id) = s.get("id").and_then(|v| v.as_str()) else {
            continue;
        };
        let title = s
            .get("title")
            .and_then(|v| v.as_str())
            .unwrap_or(id)
            .trim()
            .to_string();
        let category = s
            .get("categories")
            .and_then(|v| v.as_array())
            .and_then(|arr| arr.first())
            .and_then(|c| c.get("label"))
            .and_then(|v| v.as_str())
            .unwrap_or("Allgemein")
            .trim()
            .to_string();
        let url = s
            .get("url")
            .or_else(|| s.get("htmlUrl"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();

        out.push(FreshRssSubscription {
            id: id.to_string(),
            title,
            category,
            url,
        });
    }

    out.sort_by(|a, b| {
        a.category
            .to_lowercase()
            .cmp(&b.category.to_lowercase())
            .then_with(|| a.title.to_lowercase().cmp(&b.title.to_lowercase()))
    });
    Ok(out)
}

pub async fn fetch_freshrss_subscriptions(
    raw_url: &str,
    username: &str,
    password: &str,
) -> Result<Vec<FreshRssSubscription>, String> {
    let api_base = normalize_freshrss_api_base(raw_url)?;
    let client = Client::builder()
        .timeout(FETCH_TIMEOUT)
        .danger_accept_invalid_certs(true)
        .user_agent("KubStart-Widgets/0.2")
        .build()
        .map_err(|_| "HTTP-Client konnte nicht erstellt werden".to_string())?;

    let token = freshrss_client_login(&client, &api_base, username, password).await?;
    let list_url = format!("{api_base}/reader/api/0/subscription/list?output=json");
    let resp = client
        .get(&list_url)
        .header(
            reqwest::header::AUTHORIZATION,
            format!("GoogleLogin auth={token}"),
        )
        .send()
        .await
        .map_err(|_| "FreshRSS-Feedliste konnte nicht geladen werden".to_string())?;

    if !resp.status().is_success() {
        return Err(format!(
            "FreshRSS-Feedliste fehlgeschlagen (HTTP {})",
            resp.status().as_u16()
        ));
    }
    let text = read_text_limited(resp, MAX_WIDGET_BODY_BYTES)
        .await
        .map_err(|_| "FreshRSS-Antwort konnte nicht gelesen werden".to_string())?;
    parse_freshrss_subscriptions_json(&text)
}

pub fn parse_freshrss_stream_json(text: &str) -> Result<Vec<(i64, RssFeedItem)>, String> {
    let json: Value =
        serde_json::from_str(text).map_err(|_| "Ungültige FreshRSS-Artikel-Antwort".to_string())?;
    let Some(items) = json.get("items").and_then(|v| v.as_array()) else {
        return Ok(Vec::new());
    };

    let mut out = Vec::with_capacity(items.len());
    for item in items {
        let Some(raw_title) = item.get("title").and_then(|v| v.as_str()) else {
            continue;
        };
        let title = decode_xml_entities(&strip_xml_tags(raw_title));
        if title.is_empty() {
            continue;
        }
        let raw_link = item
            .get("alternate")
            .and_then(|v| v.as_array())
            .and_then(|arr| arr.first())
            .and_then(|a| a.get("href"))
            .and_then(|v| v.as_str())
            .or_else(|| {
                item.get("canonical")
                    .and_then(|v| v.as_array())
                    .and_then(|arr| arr.first())
                    .and_then(|a| a.get("href"))
                    .and_then(|v| v.as_str())
            })
            .unwrap_or("");
        let link = sanitize_http_url(raw_link);
        let source = item
            .get("origin")
            .and_then(|o| o.get("title"))
            .and_then(|v| v.as_str())
            .unwrap_or("FreshRSS")
            .trim()
            .to_string();
        let ts = item
            .get("published")
            .and_then(|v| v.as_i64())
            .or_else(|| item.get("crawlTimeMsec").and_then(|v| v.as_str()).and_then(|s| s.parse::<i64>().ok()).map(|ms| ms / 1000))
            .unwrap_or(0);
        let published_at = if ts > 0 {
            DateTime::from_timestamp(ts, 0).map(|d| d.to_rfc3339())
        } else {
            None
        };
        out.push((
            ts,
            RssFeedItem {
                title,
                link,
                source,
                published_at,
            },
        ));
    }
    Ok(out)
}

async fn fetch_freshrss_items(
    client: &Client,
    settings: &PublicSettings,
    password: &str,
    max_items: usize,
) -> Result<Vec<(i64, RssFeedItem)>, String> {
    let api_base = normalize_freshrss_api_base(&settings.freshrss_url)?;
    let token = freshrss_client_login(client, &api_base, &settings.freshrss_username, password).await?;
    let auth_header = format!("GoogleLogin auth={token}");

    let streams: Vec<String> = if settings.freshrss_feed_ids.is_empty() {
        vec!["user/-/state/com.google/reading-list".to_string()]
    } else {
        settings
            .freshrss_feed_ids
            .iter()
            .take(15)
            .cloned()
            .collect()
    };

    let mut handles = Vec::with_capacity(streams.len());
    for stream_id in streams {
        let client = client.clone();
        let auth_header = auth_header.clone();
        let api_base = api_base.clone();
        let unread_only = settings.freshrss_unread_only;
        handles.push(tokio::spawn(async move {
            let encoded_stream = url::form_urlencoded::byte_serialize(stream_id.as_bytes())
                .collect::<String>();
            let mut url_str = format!(
                "{api_base}/reader/api/0/stream/contents/{encoded_stream}?output=json&n={max_items}"
            );
            if unread_only {
                url_str.push_str("&xt=user/-/state/com.google/read");
            }
            let resp = client
                .get(&url_str)
                .header(reqwest::header::AUTHORIZATION, auth_header)
                .send()
                .await
                .ok()?;
            if !resp.status().is_success() {
                return None;
            }
            let text = read_text_limited(resp, MAX_WIDGET_BODY_BYTES).await.ok()?;
            parse_freshrss_stream_json(&text).ok()
        }));
    }

    let mut out = Vec::new();
    let mut ok_count = 0usize;
    for h in handles {
        if let Ok(Some(items)) = h.await {
            ok_count += 1;
            out.extend(items);
        }
    }
    if ok_count == 0 {
        return Err("FreshRSS-Artikel konnten nicht geladen werden".to_string());
    }
    Ok(out)
}

// ==================== LIGHTWEIGHT RSS 2.0 & ATOM PARSER ====================

async fn read_text_limited(
    mut resp: reqwest::Response,
    max_bytes: usize,
) -> Result<String, reqwest::Error> {
    let mut buf = Vec::with_capacity(max_bytes.min(32 * 1024));
    while let Some(chunk) = resp.chunk().await? {
        let remaining = max_bytes.saturating_sub(buf.len());
        if remaining == 0 {
            break;
        }
        buf.extend_from_slice(&chunk[..chunk.len().min(remaining)]);
        if buf.len() >= max_bytes {
            break;
        }
    }
    Ok(String::from_utf8_lossy(&buf).into_owned())
}

fn sanitize_http_url(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    match Url::parse(trimmed) {
        Ok(parsed) if matches!(parsed.scheme(), "http" | "https") => trimmed.to_string(),
        _ => String::new(),
    }
}

fn decode_xml_entities(input: &str) -> String {
    let mut s = input
        .replace("<![CDATA[", "")
        .replace("]]>", "")
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
        .replace("&#39;", "'")
        .replace("&nbsp;", " ");

    // Numerische Entities &#x...; / &#...; (ohne bei ungültigen Entities abzubrechen)
    let mut search_from = 0;
    while let Some(rel_start) = s[search_from..].find("&#") {
        let start = search_from + rel_start;
        let Some(rel_end) = s[start + 2..].find(';') else {
            break;
        };
        let end = start + 2 + rel_end;
        let body = &s[start + 2..end];
        let code_opt = if let Some(hex) = body.strip_prefix('x').or_else(|| body.strip_prefix('X'))
        {
            u32::from_str_radix(hex, 16).ok()
        } else {
            body.parse::<u32>().ok()
        };
        if let Some(ch) = code_opt.and_then(char::from_u32) {
            let ch_str = ch.to_string();
            s.replace_range(start..=end, &ch_str);
            search_from = start + ch_str.len();
        } else {
            search_from = start + 2;
        }
    }
    s.trim().to_string()
}

fn strip_xml_tags(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut in_tag = false;
    for ch in input.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => in_tag = false,
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    out
}

fn extract_blocks<'a>(xml: &'a str, tag: &str) -> Vec<&'a str> {
    let mut blocks = Vec::new();
    let lower = xml.to_ascii_lowercase();
    let open_prefix = format!("<{tag}");
    let close_tag = format!("</{tag}>");
    let mut pos = 0;

    while let Some(rel_start) = lower[pos..].find(&open_prefix) {
        let start = pos + rel_start;
        let after_name = start + open_prefix.len();
        let next_ch = lower.as_bytes().get(after_name).copied();
        if !matches!(next_ch, Some(b'>' | b' ' | b'\t' | b'\r' | b'\n')) {
            pos = after_name;
            continue;
        }
        let Some(rel_gt) = lower[after_name..].find('>') else {
            break;
        };
        let content_start = after_name + rel_gt + 1;
        let Some(rel_close) = lower[content_start..].find(&close_tag) else {
            break;
        };
        let content_end = content_start + rel_close;
        blocks.push(&xml[content_start..content_end]);
        pos = content_end + close_tag.len();
    }
    blocks
}

fn extract_tag_text(block: &str, tag: &str) -> Option<String> {
    let inner = extract_blocks(block, tag).into_iter().next()?;
    let without_cdata = inner.replace("<![CDATA[", "").replace("]]>", "");
    let decoded = decode_xml_entities(&strip_xml_tags(&without_cdata));
    if decoded.is_empty() {
        None
    } else {
        Some(decoded)
    }
}

fn extract_atom_link(block: &str) -> Option<String> {
    let lower = block.to_ascii_lowercase();
    let mut pos = 0;
    let mut fallback: Option<String> = None;

    while let Some(rel) = lower[pos..].find("<link") {
        let start = pos + rel;
        let Some(rel_gt) = lower[start..].find('>') else {
            break;
        };
        let tag_str = &block[start..start + rel_gt + 1];
        let tag_lower = &lower[start..start + rel_gt + 1];
        if let Some(href) = extract_attr(tag_str, "href") {
            if tag_lower.contains("rel=\"alternate\"") || tag_lower.contains("rel='alternate'") {
                return Some(decode_xml_entities(&href));
            }
            if fallback.is_none() {
                fallback = Some(decode_xml_entities(&href));
            }
        }
        pos = start + rel_gt + 1;
    }
    fallback
}

fn extract_attr(tag: &str, attr: &str) -> Option<String> {
    let lower = tag.to_ascii_lowercase();
    let needle_dq = format!("{attr}=\"");
    if let Some(i) = lower.find(&needle_dq) {
        let start = i + needle_dq.len();
        if let Some(end) = tag[start..].find('"') {
            return Some(tag[start..start + end].to_string());
        }
    }
    let needle_sq = format!("{attr}='");
    if let Some(i) = lower.find(&needle_sq) {
        let start = i + needle_sq.len();
        if let Some(end) = tag[start..].find('\'') {
            return Some(tag[start..start + end].to_string());
        }
    }
    None
}

fn parse_feed_date(raw: &str) -> Option<DateTime<Utc>> {
    let s = raw.trim();
    if let Ok(dt) = DateTime::parse_from_rfc3339(s) {
        return Some(dt.with_timezone(&Utc));
    }
    if let Ok(dt) = DateTime::parse_from_rfc2822(s) {
        return Some(dt.with_timezone(&Utc));
    }
    if let Ok(ndt) = NaiveDateTime::parse_from_str(s, "%Y-%m-%d %H:%M:%S") {
        return Some(DateTime::from_naive_utc_and_offset(ndt, Utc));
    }
    if let Ok(nd) = NaiveDate::parse_from_str(s, "%Y-%m-%d") {
        return nd
            .and_hms_opt(0, 0, 0)
            .map(|ndt| DateTime::from_naive_utc_and_offset(ndt, Utc));
    }
    None
}

pub fn parse_feed_xml(xml: &str, source_label: &str) -> Vec<(i64, RssFeedItem)> {
    let mut out = Vec::new();

    // RSS 2.0 <item>
    let rss_items = extract_blocks(xml, "item");
    if !rss_items.is_empty() {
        for block in rss_items {
            let Some(title) = extract_tag_text(block, "title") else {
                continue;
            };
            let link = sanitize_http_url(&extract_tag_text(block, "link").unwrap_or_default());
            let date_raw = extract_tag_text(block, "pubdate")
                .or_else(|| extract_tag_text(block, "dc:date"))
                .or_else(|| extract_tag_text(block, "date"));
            let dt = date_raw.as_deref().and_then(parse_feed_date);
            let ts = dt.map(|d| d.timestamp()).unwrap_or(0);
            out.push((
                ts,
                RssFeedItem {
                    title,
                    link,
                    source: source_label.to_string(),
                    published_at: dt.map(|d| d.to_rfc3339()),
                },
            ));
        }
        return out;
    }

    // Atom <entry>
    for block in extract_blocks(xml, "entry") {
        let Some(title) = extract_tag_text(block, "title") else {
            continue;
        };
        let link = sanitize_http_url(
            &extract_atom_link(block)
                .or_else(|| extract_tag_text(block, "id"))
                .unwrap_or_default(),
        );
        let date_raw = extract_tag_text(block, "updated")
            .or_else(|| extract_tag_text(block, "published"));
        let dt = date_raw.as_deref().and_then(parse_feed_date);
        let ts = dt.map(|d| d.timestamp()).unwrap_or(0);
        out.push((
            ts,
            RssFeedItem {
                title,
                link,
                source: source_label.to_string(),
                published_at: dt.map(|d| d.to_rfc3339()),
            },
        ));
    }
    out
}

// ==================== LIGHTWEIGHT ICS (RFC 5545) PARSER ====================

fn unfold_ics_lines(raw: &str) -> Vec<String> {
    let mut lines: Vec<String> = Vec::new();
    for line in raw.replace("\r\n", "\n").split('\n') {
        if (line.starts_with(' ') || line.starts_with('\t')) && !lines.is_empty() {
            if let Some(last) = lines.last_mut() {
                last.push_str(&line[1..]);
            }
        } else {
            lines.push(line.to_string());
        }
    }
    lines
}

fn unescape_ics_text(raw: &str) -> String {
    raw.replace("\\n", " ")
        .replace("\\N", " ")
        .replace("\\,", ",")
        .replace("\\;", ";")
        .replace("\\\\", "\\")
        .trim()
        .to_string()
}

fn parse_ics_datetime(params: &str, value: &str) -> Option<(DateTime<Utc>, bool)> {
    let v = value.trim();
    let is_date = params.to_ascii_uppercase().contains("VALUE=DATE")
        || (v.len() == 8 && v.bytes().all(|b| b.is_ascii_digit()));

    if is_date && v.len() >= 8 {
        let nd = NaiveDate::parse_from_str(&v[..8], "%Y%m%d").ok()?;
        let ndt = nd.and_hms_opt(0, 0, 0)?;
        let dt = Local
            .from_local_datetime(&ndt)
            .earliest()
            .map(|d| d.with_timezone(&Utc))
            .unwrap_or_else(|| DateTime::from_naive_utc_and_offset(ndt, Utc));
        return Some((dt, true));
    }

    if let Some(stripped) = v.strip_suffix('Z') {
        let ndt = NaiveDateTime::parse_from_str(stripped, "%Y%m%dT%H%M%S").ok()?;
        return Some((DateTime::from_naive_utc_and_offset(ndt, Utc), false));
    }

    if v.len() >= 15 {
        let ndt = NaiveDateTime::parse_from_str(&v[..15], "%Y%m%dT%H%M%S").ok()?;
        let dt = Local
            .from_local_datetime(&ndt)
            .earliest()
            .map(|d| d.with_timezone(&Utc))
            .unwrap_or_else(|| DateTime::from_naive_utc_and_offset(ndt, Utc));
        return Some((dt, false));
    }

    None
}

fn days_in_month(year: i32, month: u32) -> u32 {
    let (next_y, next_m) = if month == 12 {
        (year + 1, 1)
    } else {
        (year, month + 1)
    };
    NaiveDate::from_ymd_opt(next_y, next_m, 1)
        .and_then(|d| d.pred_opt())
        .map(|d| d.day())
        .unwrap_or(28)
}

fn next_rrule_occurrence(
    start: DateTime<Utc>,
    rrule: &str,
    now: DateTime<Utc>,
) -> Option<DateTime<Utc>> {
    let mut freq = "";
    let mut interval: i64 = 1;
    let mut until: Option<DateTime<Utc>> = None;

    for part in rrule.split(';') {
        if let Some((k, v)) = part.split_once('=') {
            match k.trim().to_ascii_uppercase().as_str() {
                "FREQ" => freq = v.trim(),
                "INTERVAL" => interval = v.trim().parse::<i64>().unwrap_or(1).max(1),
                "UNTIL" => until = parse_ics_datetime("", v.trim()).map(|(d, _)| d),
                _ => {}
            }
        }
    }

    let mut cur = start;
    let horizon = now + ChronoDuration::days(180);

    for _ in 0..2000 {
        if let Some(u) = until {
            if cur > u {
                return None;
            }
        }
        if cur >= now {
            return if cur <= horizon { Some(cur) } else { None };
        }
        cur = match freq.to_ascii_uppercase().as_str() {
            "DAILY" => cur + ChronoDuration::days(interval),
            "WEEKLY" => cur + ChronoDuration::weeks(interval),
            "MONTHLY" => {
                let total_months = (cur.year() * 12 + (cur.month() as i32 - 1)) + interval as i32;
                let y = total_months.div_euclid(12);
                let m = (total_months.rem_euclid(12) + 1) as u32;
                let d = start.day().min(days_in_month(y, m));
                let nd = NaiveDate::from_ymd_opt(y, m, d)?;
                DateTime::from_naive_utc_and_offset(nd.and_time(cur.time()), Utc)
            }
            "YEARLY" => {
                let y = cur.year() + interval as i32;
                let d = start.day().min(days_in_month(y, cur.month()));
                let nd = NaiveDate::from_ymd_opt(y, cur.month(), d)?;
                DateTime::from_naive_utc_and_offset(nd.and_time(cur.time()), Utc)
            }
            _ => return None,
        };
    }
    None
}

pub fn parse_ics_upcoming(
    raw: &str,
    source_label: &str,
    now: DateTime<Utc>,
) -> Vec<(i64, CalendarEventItem)> {
    let lines = unfold_ics_lines(raw);
    let mut out = Vec::new();

    let mut in_event = false;
    let mut summary = String::new();
    let mut location: Option<String> = None;
    let mut dtstart: Option<(DateTime<Utc>, bool)> = None;
    let mut dtend: Option<DateTime<Utc>> = None;
    let mut rrule: Option<String> = None;

    for line in lines {
        let trimmed = line.trim();
        if trimmed.eq_ignore_ascii_case("BEGIN:VEVENT") {
            in_event = true;
            summary.clear();
            location = None;
            dtstart = None;
            dtend = None;
            rrule = None;
            continue;
        }
        if trimmed.eq_ignore_ascii_case("END:VEVENT") {
            if in_event {
                if let Some((mut start_dt, all_day)) = dtstart {
                    if !summary.is_empty() {
                        let duration = dtend.map(|e| e - start_dt);
                        let cutoff = if all_day {
                            now - ChronoDuration::hours(24)
                        } else {
                            now - ChronoDuration::minutes(15)
                        };

                        let valid_start = if start_dt >= cutoff {
                            Some(start_dt)
                        } else if let Some(ref rr) = rrule {
                            next_rrule_occurrence(start_dt, rr, cutoff)
                        } else {
                            None
                        };

                        if let Some(next_start) = valid_start {
                            start_dt = next_start;
                            let next_end = duration.map(|d| start_dt + d);
                            out.push((
                                start_dt.timestamp(),
                                CalendarEventItem {
                                    summary: summary.clone(),
                                    start: start_dt.to_rfc3339(),
                                    end: next_end.map(|e| e.to_rfc3339()),
                                    all_day,
                                    location: location.clone(),
                                    source: source_label.to_string(),
                                },
                            ));
                        }
                    }
                }
            }
            in_event = false;
            continue;
        }

        if !in_event {
            continue;
        }

        let Some((lhs, rhs)) = line.split_once(':') else {
            continue;
        };
        let (prop_name, prop_params) = match lhs.split_once(';') {
            Some((n, p)) => (n.trim().to_ascii_uppercase(), p),
            None => (lhs.trim().to_ascii_uppercase(), ""),
        };

        match prop_name.as_str() {
            "SUMMARY" => summary = unescape_ics_text(rhs),
            "LOCATION" => {
                let loc = unescape_ics_text(rhs);
                if !loc.is_empty() {
                    location = Some(loc);
                }
            }
            "DTSTART" => dtstart = parse_ics_datetime(prop_params, rhs),
            "DTEND" => dtend = parse_ics_datetime(prop_params, rhs).map(|(d, _)| d),
            "RRULE" => rrule = Some(rhs.trim().to_string()),
            _ => {}
        }
    }

    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_rss_and_atom_feeds() {
        let rss = r#"<?xml version="1.0"?>
        <rss version="2.0"><channel>
          <item>
            <title><![CDATA[Proxmox VE 8.3 &amp; ZFS]]></title>
            <link>https://proxmox.com/news</link>
            <pubDate>Tue, 03 Dec 2026 18:00:00 +0000</pubDate>
          </item>
        </channel></rss>"#;
        let items = parse_feed_xml(rss, "Heise");
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].1.title, "Proxmox VE 8.3 & ZFS");
        assert_eq!(items[0].1.link, "https://proxmox.com/news");
        assert_eq!(items[0].1.source, "Heise");

        let atom = r#"<?xml version="1.0"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <entry>
            <title>v1.4.0 Release</title>
            <link rel="alternate" href="https://github.com/example/releases/v1.4.0"/>
            <updated>2026-12-04T12:00:00Z</updated>
          </entry>
        </feed>"#;
        let entries = parse_feed_xml(atom, "GitHub");
        assert_eq!(entries.len(), 1);
        assert_eq!(entries[0].1.title, "v1.4.0 Release");
        assert_eq!(
            entries[0].1.link,
            "https://github.com/example/releases/v1.4.0"
        );
    }

    #[test]
    fn parses_ics_upcoming_and_rrule() {
        let ics = "BEGIN:VCALENDAR\r\n\
BEGIN:VEVENT\r\n\
SUMMARY:Server Wartung\r\n\
LOCATION:Rack 1\r\n\
DTSTART:20261210T090000Z\r\n\
DTEND:20261210T100000Z\r\n\
END:VEVENT\r\n\
BEGIN:VEVENT\r\n\
SUMMARY:Wöchentliches Backup\r\n\
DTSTART:20261101T030000Z\r\n\
RRULE:FREQ=WEEKLY;INTERVAL=1\r\n\
END:VEVENT\r\n\
END:VCALENDAR\r\n";

        let now = DateTime::parse_from_rfc3339("2026-12-04T20:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let events = parse_ics_upcoming(ics, "Privat", now);
        assert_eq!(events.len(), 2);
        assert!(events.iter().any(|(_, e)| e.summary == "Server Wartung" && e.location.as_deref() == Some("Rack 1")));
        assert!(events.iter().any(|(_, e)| e.summary == "Wöchentliches Backup"));
    }

    #[test]
    fn parses_freshrss_api_responses() {
        assert_eq!(
            normalize_freshrss_api_base("https://rss.local/").unwrap(),
            "https://rss.local/api/greader.php"
        );
        assert_eq!(
            normalize_freshrss_api_base("https://rss.local/api/greader.php/").unwrap(),
            "https://rss.local/api/greader.php"
        );

        let subs_json = r#"{
            "subscriptions": [
                {"id": "feed/12", "title": "Heise Online", "categories": [{"label": "Tech"}], "url": "https://heise.de/rss"},
                {"id": "feed/3", "title": "Rust Blog", "categories": [{"label": "Dev"}], "url": "https://blog.rust-lang.org/feed.xml"}
            ]
        }"#;
        let subs = parse_freshrss_subscriptions_json(subs_json).unwrap();
        assert_eq!(subs.len(), 2);
        assert_eq!(subs[0].category, "Dev");
        assert_eq!(subs[0].id, "feed/3");
        assert_eq!(subs[1].title, "Heise Online");

        let stream_json = r#"{
            "items": [
                {
                    "title": "FreshRSS &amp; KubStart",
                    "published": 1796400000,
                    "alternate": [{"href": "https://example.com/post"}],
                    "origin": {"title": "Heise Online"}
                }
            ]
        }"#;
        let items = parse_freshrss_stream_json(stream_json).unwrap();
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].1.title, "FreshRSS & KubStart");
        assert_eq!(items[0].1.source, "Heise Online");
        assert_eq!(items[0].1.link, "https://example.com/post");
    }

    #[test]
    fn sanitizes_non_http_feed_links_and_fixes_entities_and_rrule_31st() {
        // XSS-Schutz: javascript:-URL darf nicht durchkommen, gültige numerische Entity nach ungültiger muss dekodiert werden
        let rss = r#"<rss><channel><item>
            <title>Test &#bad; &#x2013; OK</title>
            <link>javascript:alert(1)</link>
        </item></channel></rss>"#;
        let items = parse_feed_xml(rss, "Test");
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].1.link, "");
        assert_eq!(items[0].1.title, "Test &#bad; – OK");

        // RRULE am 31. Oktober bleibt am 31. (nicht auf den 28. verschoben)
        let ics = "BEGIN:VCALENDAR\r\n\
BEGIN:VEVENT\r\n\
SUMMARY:Halloween\r\n\
DTSTART:20251031T180000Z\r\n\
RRULE:FREQ=YEARLY;INTERVAL=1\r\n\
END:VEVENT\r\n\
END:VCALENDAR\r\n";
        let now = DateTime::parse_from_rfc3339("2026-10-01T00:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let events = parse_ics_upcoming(ics, "Privat", now);
        assert_eq!(events.len(), 1);
        assert!(events[0].1.start.starts_with("2026-10-31"));
    }
}
