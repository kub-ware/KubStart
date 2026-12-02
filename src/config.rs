use std::net::SocketAddr;
use std::path::PathBuf;

#[derive(Debug, Clone)]
pub struct AppConfig {
    pub bind_addr: SocketAddr,
    pub data_dir: PathBuf,
    pub initial_admin_password: Option<String>,
}

impl AppConfig {
    pub fn from_env() -> Self {
        let host = std::env::var("KUBSTART_HOST").unwrap_or_else(|_| "0.0.0.0".to_string());
        let port: u16 = std::env::var("KUBSTART_PORT")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(8080);

        let bind_addr: SocketAddr = format!("{host}:{port}")
            .parse()
            .expect("Ungültige Bind-Adresse (KUBSTART_HOST / KUBSTART_PORT)");

        let data_dir = std::env::var("KUBSTART_DATA_DIR")
            .map(PathBuf::from)
            .unwrap_or_else(|_| PathBuf::from("./data"));

        let initial_admin_password = std::env::var("KUBSTART_ADMIN_PASSWORD")
            .ok()
            .filter(|s| !s.trim().is_empty());

        Self {
            bind_addr,
            data_dir,
            initial_admin_password,
        }
    }

    pub fn db_path(&self) -> PathBuf {
        self.data_dir.join("kubstart.db")
    }

    pub fn icons_dir(&self) -> PathBuf {
        self.data_dir.join("uploads").join("icons")
    }

    pub fn backgrounds_dir(&self) -> PathBuf {
        self.data_dir.join("uploads").join("backgrounds")
    }
}
