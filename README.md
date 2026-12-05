# KubStart

Eine schlanke, vollständig anpassbare Homelab-Startseite in **Rust** (Axum + SQLite) als einzelne ausführbare Datei.

## Funktionen

- **Kategorien & Links**: Beliebig viele Kategorien und Anwendungs-Links anlegen, bearbeiten, löschen und per **Drag-and-Drop** (auch zwischen Kategorien) sortieren.
- **Eigene Anwendungs-Icons pro Link**:
  - Eigene Icons hochladen (PNG, SVG, WebP, JPG, GIF, ICO) per Datei-Auswahl oder Drag-and-Drop
  - Automatisches Abrufen des Favicons direkt von der Ziel-URL (auch mit selbstsignierten Homelab-Zertifikaten)
  - Icon-Bibliothek zum Wiederverwenden bereits hochgeladener Icons
  - Externe Icon-URL oder automatische Initialen-Badges
- **Suchleiste**: Live-Filterung deiner Homelab-Links (`/` oder `Strg+K`) mit direkter Websuche (DuckDuckGo, Google, Startpage, Brave, Kagi oder eigene Such-URL).
- **Design-Anpassung**: Titel, Untertitel, Dark/Light/System-Theme, Akzentfarbe, Kachelgröße, Spaltenanzahl, Farbverläufe oder eigenes Hintergrundbild mit Unschärfe & Abdunklung, optionale Uhrzeit.
- **Passwortschutz & Backup**: Optionaler Passwortschutz (Argon2 + HttpOnly-Session-Cookie) für die Einstellungsseite sowie JSON-Export/Import.
- **Bearbeitungsmodus im Dashboard** (Taste `e`, Stift-Icon oder `!edit`): Kacheln per Drag-and-Drop verschieben (auch zwischen Kategorien), Links und Kategorien umbenennen, anlegen und löschen – ohne Umweg über die Einstellungen.
- **Kachel-Kontextmenü** (Rechtsklick bzw. Long-Press): Öffnen, in neuem Tab öffnen, URL kopieren, **QR-Code anzeigen** (zum schnellen Öffnen auf dem Handy), bearbeiten und löschen. Shift+Rechtsklick öffnet weiterhin das Browser-Menü.
- **Eigenes CSS**: Zusätzliche Styles für die Startseite (max. 64 KB). Bei Problemen hilft `/?nocss`.
- **Export als Browser-Lesezeichen**: Alle Links als HTML-Lesezeichendatei (Netscape-Format) exportieren – als Notfall-Zugang, falls KubStart nicht erreichbar ist.
- **Sprache Deutsch/Englisch**: Umschaltbar unter *Design → Allgemein* (Standard: Browser-Sprache).
- **SQLite-Speicherung**: Alle Daten liegen lokal in `data/kubstart.db`, hochgeladene Icons und Hintergründe in `data/uploads/`.

## Starten

```bash
cargo run --release
```

Danach im Browser öffnen:
- Startseite: `http://localhost:8080`
- Einstellungen: `http://localhost:8080/settings`

### Mit Docker Compose

Das Image wird bei jedem Push auf `main` als `ghcr.io/kub-ware/kubstart:latest` gebaut (Basis: Debian 13 „trixie“). Eine Beispiel-Konfiguration liegt in [`docker-compose.example.yml`](docker-compose.example.yml):

```bash
cp docker-compose.example.yml docker-compose.yml
docker compose up -d
```

Die Daten liegen im Volume `kubstart-data` (im Container unter `/data`). Der Container läuft als UID `10001` – bei einem Bind-Mount muss das Verzeichnis diesem Benutzer gehören.

## Konfiguration (Umgebungsvariablen)

| Variable | Standard | Beschreibung |
| --- | --- | --- |
| `KUBSTART_HOST` | `0.0.0.0` | Bind-Adresse |
| `KUBSTART_PORT` | `8080` | HTTP-Port |
| `KUBSTART_DATA_DIR` | `./data` | Verzeichnis für SQLite-Datenbank und Uploads |
| `KUBSTART_ADMIN_PASSWORD` | *(leer)* | Optionales Initial-Passwort beim ersten Start |
| `RUST_LOG` | `kubstart=info,tower_http=info` | Log-Level |
