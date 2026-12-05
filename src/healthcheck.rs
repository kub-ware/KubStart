use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, Instant};

use chrono::{DateTime, NaiveDate, NaiveDateTime, NaiveTime, Utc};
use reqwest::Client;
use rustls::client::danger::{HandshakeSignatureValid, ServerCertVerified, ServerCertVerifier};
use rustls::{DigitallySignedStruct, Error as RustlsError, SignatureScheme};
use rustls_pki_types::{CertificateDer, ServerName, UnixTime};
use tokio::net::TcpStream;
use tokio::sync::{Notify, Semaphore};
use tokio_rustls::TlsConnector;
use url::Url;

use crate::db::Database;
use crate::models::{HealthcheckTarget, LinkHealthStatus};

const TICK_INTERVAL: Duration = Duration::from_secs(5);
const SSL_RECHECK_INTERVAL: Duration = Duration::from_secs(6 * 3600);
const HTTP_TIMEOUT: Duration = Duration::from_secs(4);
const TCP_TIMEOUT: Duration = Duration::from_secs(3);
const MAX_CONCURRENCY: usize = 8;
const MAX_KEYWORD_BODY_BYTES: usize = 128 * 1024;

#[derive(Clone)]
struct SslCacheEntry {
    url: String,
    days_left: i64,
    expires_at: String,
    checked_at: Instant,
}

#[derive(Clone, Default)]
pub struct HealthChecker {
    statuses: Arc<RwLock<HashMap<i64, LinkHealthStatus>>>,
    last_checked: Arc<RwLock<HashMap<i64, Instant>>>,
    ssl_cache: Arc<RwLock<HashMap<i64, SslCacheEntry>>>,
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

    pub fn preload_from_db(&self, db: &Database) {
        if let Ok(targets) = db.list_healthcheck_links() {
            let ids: Vec<i64> = targets.into_iter().map(|t| t.id).collect();
            if let Ok(summaries) = db.load_healthcheck_summaries(&ids) {
                if let Ok(mut guard) = self.statuses.write() {
                    *guard = summaries;
                }
            }
        }
    }

    pub fn spawn_background(&self, db: Database) {
        self.preload_from_db(&db);
        let checker = self.clone();
        tokio::spawn(async move {
            checker.run_cycle(&db, true).await;

            loop {
                let forced = tokio::select! {
                    _ = tokio::time::sleep(TICK_INTERVAL) => false,
                    _ = checker.notify.notified() => true,
                };
                checker.run_cycle(&db, forced).await;
            }
        });
    }

    pub async fn run_once(&self, db: &Database) {
        self.run_cycle(db, true).await;
    }

    pub async fn run_cycle(&self, db: &Database, force_all: bool) {
        let targets = match db.list_healthcheck_links() {
            Ok(list) => list,
            Err(err) => {
                tracing::warn!("Healthcheck-Links konnten nicht geladen werden: {err:?}");
                return;
            }
        };

        let active_ids_vec: Vec<i64> = targets.iter().map(|t| t.id).collect();
        let active_ids: HashSet<i64> = active_ids_vec.iter().copied().collect();

        if let Ok(mut guard) = self.statuses.write() {
            guard.retain(|id, _| active_ids.contains(id));
        }
        if let Ok(mut guard) = self.last_checked.write() {
            guard.retain(|id, _| active_ids.contains(id));
        }
        if let Ok(mut guard) = self.ssl_cache.write() {
            guard.retain(|id, _| active_ids.contains(id));
        }

        if targets.is_empty() {
            return;
        }

        let now = Instant::now();
        let due_targets: Vec<HealthcheckTarget> = {
            let last_map = self.last_checked.read().ok();
            targets
                .into_iter()
                .filter(|t| {
                    if force_all {
                        return true;
                    }
                    let Some(last) = last_map.as_ref().and_then(|m| m.get(&t.id)) else {
                        return true;
                    };
                    now.duration_since(*last) >= Duration::from_secs(t.interval_secs.max(15) as u64)
                })
                .collect()
        };

        if due_targets.is_empty() {
            return;
        }

        let Ok(client) = Client::builder()
            .timeout(HTTP_TIMEOUT)
            .connect_timeout(TCP_TIMEOUT)
            .danger_accept_invalid_certs(true)
            .redirect(reqwest::redirect::Policy::limited(5))
            .user_agent("KubStart-Healthcheck/0.2")
            .build()
        else {
            return;
        };

        let sem = Arc::new(Semaphore::new(MAX_CONCURRENCY));
        let mut handles = Vec::with_capacity(due_targets.len());

        for target in due_targets {
            let client = client.clone();
            let sem = sem.clone();
            let needs_ssl = target.url.to_ascii_lowercase().starts_with("https://")
                && self
                    .ssl_cache
                    .read()
                    .ok()
                    .and_then(|m| m.get(&target.id).cloned())
                    .map(|c| {
                        c.url != target.url
                            || now.duration_since(c.checked_at) >= SSL_RECHECK_INTERVAL
                    })
                    .unwrap_or(true);

            handles.push(tokio::spawn(async move {
                let _permit = sem.acquire_owned().await;
                let sample = check_single_link(&client, &target).await;
                let ssl = if needs_ssl {
                    check_ssl_cert_expiry(&target.url).await.map(|(days, exp)| SslCacheEntry {
                        url: target.url.clone(),
                        days_left: days,
                        expires_at: exp,
                        checked_at: Instant::now(),
                    })
                } else {
                    None
                };
                (sample, ssl)
            }));
        }

        let mut samples = Vec::with_capacity(handles.len());
        let mut ssl_updates: Vec<(i64, SslCacheEntry)> = Vec::new();
        for handle in handles {
            if let Ok((res, ssl)) = handle.await {
                if active_ids.contains(&res.0) {
                    if let Some(entry) = ssl {
                        ssl_updates.push((res.0, entry));
                    }
                    samples.push(res);
                }
            }
        }

        if let Ok(mut last_map) = self.last_checked.write() {
            let done_now = Instant::now();
            for s in &samples {
                last_map.insert(s.0, done_now);
            }
        }
        if !ssl_updates.is_empty() {
            if let Ok(mut ssl_map) = self.ssl_cache.write() {
                for (id, entry) in ssl_updates {
                    ssl_map.insert(id, entry);
                }
            }
        }

        if let Err(err) = db.record_healthcheck_samples(&samples) {
            tracing::warn!("Healthcheck-Samples konnten nicht gespeichert werden: {err:?}");
        }

        match db.load_healthcheck_summaries(&active_ids_vec) {
            Ok(mut summaries) => {
                if let Ok(ssl_map) = self.ssl_cache.read() {
                    for (id, status) in summaries.iter_mut() {
                        if let Some(cert) = ssl_map.get(id) {
                            status.ssl_days_left = Some(cert.days_left);
                            status.ssl_expires_at = Some(cert.expires_at.clone());
                        }
                    }
                }
                if let Ok(mut guard) = self.statuses.write() {
                    *guard = summaries;
                }
            }
            Err(err) => {
                tracing::warn!("Healthcheck-Historie konnte nicht geladen werden: {err:?}");
            }
        }
    }
}

async fn check_single_link(
    client: &Client,
    target: &HealthcheckTarget,
) -> (i64, String, Option<u64>, Option<u16>, i64) {
    let link_id = target.id;
    let checked_at = Utc::now().timestamp();
    let Ok(parsed) = Url::parse(&target.url) else {
        return (link_id, "down".to_string(), None, None, checked_at);
    };

    let keyword = target.keyword.trim();
    let needs_body = !keyword.is_empty();
    let start = Instant::now();

    let http_res = if needs_body {
        client.get(parsed.clone()).send().await
    } else {
        match client.head(parsed.clone()).send().await {
            Ok(resp) if matches!(resp.status().as_u16(), 405 | 501) => {
                client.get(parsed.clone()).send().await
            }
            other => other,
        }
    };

    if let Ok(resp) = http_res {
        let code = resp.status().as_u16();
        let status_ok = match target.expected_status {
            Some(expected) => code == expected,
            None => code < 500,
        };

        let mut is_up = status_ok;
        if is_up && needs_body {
            match read_response_limited(resp, MAX_KEYWORD_BODY_BYTES).await {
                Ok(bytes) => {
                    let body_str = String::from_utf8_lossy(&bytes);
                    is_up = body_str.to_lowercase().contains(&keyword.to_lowercase());
                }
                Err(_) => {
                    is_up = false;
                }
            }
        }

        let elapsed = start.elapsed().as_millis().max(1) as u64;
        let status = if is_up { "up" } else { "down" }.to_string();
        return (link_id, status, Some(elapsed), Some(code), checked_at);
    }

    // Fallback: reiner TCP-Connect auf Host:Port (nur wenn kein expliziter HTTP-Status/Keyword gefordert)
    if target.expected_status.is_none() && !needs_body {
        if let (Some(host), Some(port)) = (parsed.host_str(), parsed.port_or_known_default()) {
            let tcp_start = Instant::now();
            let addr = format!("{host}:{port}");
            if let Ok(Ok(_stream)) =
                tokio::time::timeout(TCP_TIMEOUT, TcpStream::connect(&addr)).await
            {
                let elapsed = tcp_start.elapsed().as_millis().max(1) as u64;
                return (link_id, "up".to_string(), Some(elapsed), None, checked_at);
            }
        }
    }

    (link_id, "down".to_string(), None, None, checked_at)
}

async fn read_response_limited(
    mut resp: reqwest::Response,
    max_bytes: usize,
) -> Result<Vec<u8>, reqwest::Error> {
    let mut buf = Vec::with_capacity(max_bytes.min(16 * 1024));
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
    Ok(buf)
}

// ==================== HTTPS SSL CERTIFICATE EXPIRY CHECK ====================

#[derive(Debug)]
struct CaptureLeafCertVerifier {
    captured: Arc<Mutex<Option<Vec<u8>>>>,
}

impl ServerCertVerifier for CaptureLeafCertVerifier {
    fn verify_server_cert(
        &self,
        end_entity: &CertificateDer<'_>,
        _intermediates: &[CertificateDer<'_>],
        _server_name: &ServerName<'_>,
        _ocsp_response: &[u8],
        _now: UnixTime,
    ) -> Result<ServerCertVerified, RustlsError> {
        if let Ok(mut guard) = self.captured.lock() {
            *guard = Some(end_entity.as_ref().to_vec());
        }
        Ok(ServerCertVerified::assertion())
    }

    fn verify_tls12_signature(
        &self,
        _message: &[u8],
        _cert: &CertificateDer<'_>,
        _dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, RustlsError> {
        Ok(HandshakeSignatureValid::assertion())
    }

    fn verify_tls13_signature(
        &self,
        _message: &[u8],
        _cert: &CertificateDer<'_>,
        _dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, RustlsError> {
        Ok(HandshakeSignatureValid::assertion())
    }

    fn supported_verify_schemes(&self) -> Vec<SignatureScheme> {
        vec![
            SignatureScheme::RSA_PKCS1_SHA256,
            SignatureScheme::RSA_PKCS1_SHA384,
            SignatureScheme::RSA_PKCS1_SHA512,
            SignatureScheme::ECDSA_NISTP256_SHA256,
            SignatureScheme::ECDSA_NISTP384_SHA384,
            SignatureScheme::ECDSA_NISTP521_SHA512,
            SignatureScheme::RSA_PSS_SHA256,
            SignatureScheme::RSA_PSS_SHA384,
            SignatureScheme::RSA_PSS_SHA512,
            SignatureScheme::ED25519,
        ]
    }
}

async fn check_ssl_cert_expiry(url_str: &str) -> Option<(i64, String)> {
    let parsed = Url::parse(url_str).ok()?;
    if parsed.scheme() != "https" {
        return None;
    }
    let host = parsed.host_str()?.to_string();
    let port = parsed.port_or_known_default().unwrap_or(443);
    let server_name = ServerName::try_from(host.clone()).ok()?;

    let captured = Arc::new(Mutex::new(None::<Vec<u8>>));
    let verifier = Arc::new(CaptureLeafCertVerifier {
        captured: captured.clone(),
    });

    let config = rustls::ClientConfig::builder()
        .dangerous()
        .with_custom_certificate_verifier(verifier)
        .with_no_client_auth();
    let connector = TlsConnector::from(Arc::new(config));

    let addr = format!("{host}:{port}");
    let tcp = tokio::time::timeout(TCP_TIMEOUT, TcpStream::connect(&addr))
        .await
        .ok()?
        .ok()?;
    let _tls = tokio::time::timeout(TCP_TIMEOUT, connector.connect(server_name, tcp))
        .await
        .ok()?
        .ok()?;

    let der = captured.lock().ok()?.clone()?;
    let not_after = parse_x509_not_after_der(&der)?;
    let days_left = (not_after - Utc::now()).num_days();
    Some((days_left, not_after.to_rfc3339()))
}

fn read_der_tlv(input: &[u8]) -> Option<(u8, &[u8], &[u8])> {
    if input.len() < 2 {
        return None;
    }
    let tag = input[0];
    let len_byte = input[1];
    let (len, header_len) = if len_byte & 0x80 == 0 {
        (len_byte as usize, 2usize)
    } else {
        let num_bytes = (len_byte & 0x7f) as usize;
        if num_bytes == 0 || num_bytes > 4 || input.len() < 2 + num_bytes {
            return None;
        }
        let mut len = 0usize;
        for &b in &input[2..2 + num_bytes] {
            len = (len << 8) | (b as usize);
        }
        (len, 2 + num_bytes)
    };
    if input.len() < header_len + len {
        return None;
    }
    let value = &input[header_len..header_len + len];
    let rest = &input[header_len + len..];
    Some((tag, value, rest))
}

fn parse_asn1_time(tag: u8, bytes: &[u8]) -> Option<DateTime<Utc>> {
    let s = std::str::from_utf8(bytes).ok()?;
    let trimmed = s.strip_suffix('Z')?;
    let (year, rest) = if tag == 0x17 && trimmed.len() == 12 {
        // UTCTime: YYMMDDHHMMSSZ (RFC 5280: >=50 => 19xx, <50 => 20xx)
        let yy: i32 = trimmed[0..2].parse().ok()?;
        let y = if yy >= 50 { 1900 + yy } else { 2000 + yy };
        (y, &trimmed[2..])
    } else if tag == 0x18 && trimmed.len() == 14 {
        // GeneralizedTime: YYYYMMDDHHMMSSZ
        let y: i32 = trimmed[0..4].parse().ok()?;
        (y, &trimmed[4..])
    } else {
        return None;
    };

    let month: u32 = rest[0..2].parse().ok()?;
    let day: u32 = rest[2..4].parse().ok()?;
    let hour: u32 = rest[4..6].parse().ok()?;
    let min: u32 = rest[6..8].parse().ok()?;
    let sec: u32 = rest[8..10].parse().ok()?;

    let date = NaiveDate::from_ymd_opt(year, month, day)?;
    let time = NaiveTime::from_hms_opt(hour, min, sec)?;
    Some(DateTime::from_naive_utc_and_offset(
        NaiveDateTime::new(date, time),
        Utc,
    ))
}

/// Extrahiert `Validity.notAfter` aus einem DER-kodierten X.509-Zertifikat (RFC 5280).
pub fn parse_x509_not_after_der(der: &[u8]) -> Option<DateTime<Utc>> {
    // Certificate ::= SEQUENCE { tbsCertificate SEQUENCE { ... } }
    let (cert_tag, cert_val, _) = read_der_tlv(der)?;
    if cert_tag != 0x30 {
        return None;
    }
    let (tbs_tag, mut cursor, _) = read_der_tlv(cert_val)?;
    if tbs_tag != 0x30 {
        return None;
    }

    // Optional [0] EXPLICIT version (tag 0xA0)
    if cursor.first().copied() == Some(0xA0) {
        let (_, _, rest) = read_der_tlv(cursor)?;
        cursor = rest;
    }
    // Skip serialNumber, signature, issuer (3 TLVs)
    for _ in 0..3 {
        let (_, _, rest) = read_der_tlv(cursor)?;
        cursor = rest;
    }
    // Validity ::= SEQUENCE { notBefore Time, notAfter Time }
    let (val_tag, val_content, _) = read_der_tlv(cursor)?;
    if val_tag != 0x30 {
        return None;
    }
    let (_, _, rest) = read_der_tlv(val_content)?; // skip notBefore
    let (not_after_tag, not_after_bytes, _) = read_der_tlv(rest)?;
    parse_asn1_time(not_after_tag, not_after_bytes)
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::Datelike;

    fn der_tlv(tag: u8, content: &[u8]) -> Vec<u8> {
        let mut out = vec![tag];
        if content.len() < 128 {
            out.push(content.len() as u8);
        } else {
            out.push(0x81);
            out.push(content.len() as u8);
        }
        out.extend_from_slice(content);
        out
    }

    #[test]
    fn parses_x509_utctime_and_generalizedtime() {
        let build_cert = |time_tag: u8, not_after: &[u8]| {
            let mut tbs = Vec::new();
            tbs.extend(der_tlv(0xA0, &[0x02, 0x01, 0x02])); // v3
            tbs.extend(der_tlv(0x02, &[0x01])); // serial
            tbs.extend(der_tlv(0x30, &[])); // signature
            tbs.extend(der_tlv(0x30, &[])); // issuer
            let mut validity = Vec::new();
            validity.extend(der_tlv(0x17, b"260101000000Z"));
            validity.extend(der_tlv(time_tag, not_after));
            tbs.extend(der_tlv(0x30, &validity));
            der_tlv(0x30, &der_tlv(0x30, &tbs))
        };

        let cert_utc = build_cert(0x17, b"270615123000Z");
        let dt_utc = parse_x509_not_after_der(&cert_utc).unwrap();
        assert_eq!((dt_utc.year(), dt_utc.month(), dt_utc.day()), (2027, 6, 15));

        let cert_gen = build_cert(0x18, b"20510320180000Z");
        let dt_gen = parse_x509_not_after_der(&cert_gen).unwrap();
        assert_eq!((dt_gen.year(), dt_gen.month(), dt_gen.day()), (2051, 3, 20));
    }
}
