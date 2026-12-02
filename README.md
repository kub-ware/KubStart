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
- **SQLite-Speicherung**: Alle Daten liegen lokal in `data/kubstart.db`, hochgeladene Icons und Hintergründe in `data/uploads/`.

## Starten

```bash
cargo run --release
```

Danach im Browser öffnen:
- Startseite: `http://localhost:8080`
- Einstellungen: `http://localhost:8080/settings`

## Konfiguration (Umgebungsvariablen)

| Variable | Standard | Beschreibung |
| --- | --- | --- |
| `KUBSTART_HOST` | `0.0.0.0` | Bind-Adresse |
| `KUBSTART_PORT` | `8080` | HTTP-Port |
| `KUBSTART_DATA_DIR` | `./data` | Verzeichnis für SQLite-Datenbank und Uploads |
| `KUBSTART_ADMIN_PASSWORD` | *(leer)* | Optionales Initial-Passwort beim ersten Start |
| `RUST_LOG` | `kubstart=info,tower_http=info` | Log-Level |
