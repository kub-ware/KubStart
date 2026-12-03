use std::collections::{HashMap, HashSet};
use std::sync::{Arc, RwLock};
use std::time::{Duration, Instant};

use chrono::Utc;
use reqwest::Client;
use tokio::net::TcpStream;
use tokio::sync::{Notify, Semaphore};
use url::Url;

use crate::db::Database;
use crate::models::LinkHealthStatus;

const CHECK_INTERVAL: Duration = Duration::from_secs(45);
const HTTP_TIMEOUT: Duration = Duration::from_secs(4);
const TCP_TIMEOUT: Duration = Duration::from_secs(3);
const MAX_CONCURRENCY: usize = 8;

#[derive(Clone, Default)]
pub struct HealthChecker {
    statuses: Arc<RwLock<HashMap<i64, LinkHealthStatus>>>,
    notify: Arc<Notify>,
}

impl HealthChecker {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn trigger_refresh(&self) {
        self.notify.notify_one();
    }

    pub fn snapshot(&self) -> HashMap<i64, LinkHealthStatus> {
        self.statuses
            .read()
            .map(|guard| guard.clone())
            .unwrap_or_default()
    }

    pub fn spawn_background(&self, db: Database) {
        let checker = self.clone();
        tokio::spawn(async move {
            // Kleiner Initial-Run direkt nach dem Start
            checker.run_once(&db).await;

            loop {
                tokio::select! {
                    _ = tokio::time::sleep(CHECK_INTERVAL) => {}
                    _ = checker.notify.notified() => {}
                }
                checker.run_once(&db).await;
            }
        });
    }

    pub async fn run_once(&self, db: &Database) {
        let targets = match db.list_healthcheck_links() {
            Ok(list) => list,
            Err(err) => {
                tracing::warn!("Healthcheck-Links konnten nicht geladen werden: {err:?}");
                return;
            }
        };

        let active_ids: HashSet<i64> = targets.iter().map(|(id, _)| *id).collect();
        if let Ok(mut guard) = self.statuses.write() {
            guard.retain(|id, _| active_ids.contains(id));
        }

        if targets.is_empty() {
            return;
        }

        let Ok(client) = Client::builder()
            .timeout(HTTP_TIMEOUT)
            .connect_timeout(TCP_TIMEOUT)
            .danger_accept_invalid_certs(true)
            .redirect(reqwest::redirect::Policy::limited(5))
            .user_agent("KubStart-Healthcheck/0.1")
            .build()
        else {
            return;
        };

        let sem = Arc::new(Semaphore::new(MAX_CONCURRENCY));
        let mut handles = Vec::with_capacity(targets.len());

        for (id, url_str) in targets {
            let client = client.clone();
            let sem = sem.clone();
            handles.push(tokio::spawn(async move {
                let _permit = sem.acquire_owned().await;
                check_single_link(&client, id, &url_str).await
            }));
        }

        let mut updates = Vec::with_capacity(handles.len());
        for handle in handles {
            if let Ok(res) = handle.await {
                updates.push(res);
            }
        }

        if let Ok(mut guard) = self.statuses.write() {
            for item in updates {
                if active_ids.contains(&item.link_id) {
                    guard.insert(item.link_id, item);
                }
            }
        }
    }
}

async fn check_single_link(client: &Client, link_id: i64, url_str: &str) -> LinkHealthStatus {
    let checked_at = Utc::now().to_rfc3339();
    let Ok(parsed) = Url::parse(url_str) else {
        return LinkHealthStatus {
            link_id,
            status: "down".to_string(),
            latency_ms: None,
            status_code: None,
            checked_at,
        };
    };

    let start = Instant::now();
    let http_res = match client.head(parsed.clone()).send().await {
        Ok(resp) if matches!(resp.status().as_u16(), 405 | 501) => {
            client.get(parsed.clone()).send().await
        }
        other => other,
    };

    if let Ok(resp) = http_res {
        let code = resp.status().as_u16();
        let elapsed = start.elapsed().as_millis().max(1) as u64;
        // 1xx-4xx (inkl. 401/403 bei Auth-geschützten Homelab-Diensten) gelten als erreichbar
        let is_up = code < 500;
        return LinkHealthStatus {
            link_id,
            status: if is_up { "up" } else { "down" }.to_string(),
            latency_ms: Some(elapsed),
            status_code: Some(code),
            checked_at,
        };
    }

    // Fallback: reiner TCP-Connect auf Host:Port
    if let (Some(host), Some(port)) = (parsed.host_str(), parsed.port_or_known_default()) {
        let tcp_start = Instant::now();
        let addr = format!("{host}:{port}");
        if let Ok(Ok(_stream)) = tokio::time::timeout(TCP_TIMEOUT, TcpStream::connect(&addr)).await
        {
            let elapsed = tcp_start.elapsed().as_millis().max(1) as u64;
            return LinkHealthStatus {
                link_id,
                status: "up".to_string(),
                latency_ms: Some(elapsed),
                status_code: None,
                checked_at,
            };
        }
    }

    LinkHealthStatus {
        link_id,
        status: "down".to_string(),
        latency_ms: None,
        status_code: None,
        checked_at,
    }
}
