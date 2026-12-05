const KubCalc = (() => {
  // ==================== CHEAT-SHEET EXAMPLES ====================

  const HELP_ITEMS = [
    {
      category: t("Mathe & Strom"),
      example: "= (1024 * 64) / 8",
      desc: t("Rechnen, Potenzen (2^16), Prozent (249 + 19%) & Watt-Kosten (= 35W 0.32)"),
    },
    {
      category: t("Netzwerk & Ports"),
      example: "= 192.168.10.0/24",
      desc: t("CIDR-Subnetz, Maske ↔ Prefix (= /26) & Port-Lookup (= port 8006 / ssh)"),
    },
    {
      category: t("Speicher & Speed"),
      example: "= 64 GiB in GB",
      desc: t("GiB ↔ GB, Transferzeit (= 50 GB @ 1 Gbit), Bandbreite, °C ↔ °F & Zeit"),
    },
    {
      category: t("Linux & Farben"),
      example: "= chmod 755",
      desc: "chmod (755 ↔ rwxr-xr-x), Hex/Bin (= hex 255) & Farben (= #C84B6B)",
    },
    {
      category: t("Zeit & Cron"),
      example: "= cron */15 * * * *",
      desc: t("Cron-Erklärer + nächste Läufe, Unix-Zeit (= now / = unix 1733260000)"),
    },
    {
      category: t("Krypto & Encode"),
      example: "= pw 24",
      desc: t("Passwort (= pw), Secret (= token 32), = uuid, = b64, = url & = sha256"),
    },
  ];

  // ==================== OFFLINE PORT TABLE ====================

  const PORT_LIST = [
    { port: 20, proto: "TCP", name: "FTP Data", desc: t("File Transfer Protocol (Daten)") },
    { port: 21, proto: "TCP", name: "FTP Control", desc: t("File Transfer Protocol") },
    { port: 22, proto: "TCP", name: "SSH / SFTP", desc: t("Secure Shell") },
    { port: 23, proto: "TCP", name: "Telnet", desc: t("Unverschlüsselte Remote-Shell") },
    { port: 25, proto: "TCP", name: "SMTP", desc: t("E-Mail-Versand (Server-zu-Server)") },
    { port: 53, proto: "TCP/UDP", name: "DNS", desc: t("Domain Name System (Pi-hole / Unbound)") },
    { port: 67, proto: "UDP", name: "DHCP Server", desc: t("Dynamische IP-Vergabe") },
    { port: 68, proto: "UDP", name: "DHCP Client", desc: t("Dynamische IP-Vergabe") },
    { port: 69, proto: "UDP", name: "TFTP", desc: t("Trivial FTP (PXE Boot)") },
    { port: 80, proto: "TCP", name: "HTTP", desc: t("Webserver / Reverse Proxy") },
    { port: 88, proto: "TCP/UDP", name: "Kerberos", desc: t("Authentifizierung / Active Directory") },
    { port: 110, proto: "TCP", name: "POP3", desc: t("E-Mail-Abruf") },
    { port: 111, proto: "TCP/UDP", name: "RPC / Portmapper", desc: t("NFS / SunRPC") },
    { port: 123, proto: "UDP", name: "NTP", desc: t("Network Time Protocol") },
    { port: 143, proto: "TCP", name: "IMAP", desc: t("E-Mail-Abruf") },
    { port: 161, proto: "UDP", name: "SNMP", desc: t("Netzwerk-Monitoring") },
    { port: 162, proto: "UDP", name: "SNMP Trap", desc: t("SNMP Benachrichtigungen") },
    { port: 389, proto: "TCP/UDP", name: "LDAP", desc: t("Verzeichnisdienst") },
    { port: 443, proto: "TCP/UDP", name: "HTTPS / QUIC", desc: t("Verschlüsselter Webverkehr") },
    { port: 445, proto: "TCP", name: "SMB / CIFS", desc: t("Samba / Windows-Dateifreigabe") },
    { port: 465, proto: "TCP", name: "SMTPS", desc: t("SMTP über TLS") },
    { port: 514, proto: "UDP", name: "Syslog", desc: t("Zentrale Log-Erfassung") },
    { port: 587, proto: "TCP", name: "SMTP Submission", desc: t("E-Mail-Einlieferung (STARTTLS)") },
    { port: 636, proto: "TCP", name: "LDAPS", desc: t("LDAP über TLS") },
    { port: 853, proto: "TCP/UDP", name: "DoT / DoQ", desc: t("DNS over TLS / QUIC") },
    { port: 873, proto: "TCP", name: "rsync", desc: t("Dateisynchronisation") },
    { port: 993, proto: "TCP", name: "IMAPS", desc: t("IMAP über TLS") },
    { port: 995, proto: "TCP", name: "POP3S", desc: t("POP3 über TLS") },
    { port: 1194, proto: "UDP/TCP", name: "OpenVPN", desc: t("VPN-Tunnel") },
    { port: 1433, proto: "TCP", name: "MS SQL", desc: t("Microsoft SQL Server") },
    { port: 1883, proto: "TCP", name: "MQTT", desc: t("IoT / Smart-Home Broker (Mosquitto)") },
    { port: 2049, proto: "TCP/UDP", name: "NFS", desc: t("Network File System") },
    { port: 2222, proto: "TCP", name: "SSH Alt / Git", desc: t("Alternativer SSH-Port (Gitea / Forgejo)") },
    { port: 2283, proto: "TCP", name: "Immich", desc: t("Self-Hosted Foto- & Videoverwaltung") },
    { port: 2375, proto: "TCP", name: "Docker API", desc: t("Docker Daemon (unverschlüsselt)") },
    { port: 2376, proto: "TCP", name: "Docker TLS", desc: t("Docker Daemon über TLS") },
    { port: 3000, proto: "TCP", name: "Grafana / Gitea / AdGuard", desc: t("Häufiger Web-App & KubStart Default-Port") },
    { port: 3001, proto: "TCP", name: "Uptime Kuma", desc: t("Self-Hosted Monitoring") },
    { port: 3306, proto: "TCP", name: "MySQL / MariaDB", desc: t("Relationale Datenbank") },
    { port: 3389, proto: "TCP/UDP", name: "RDP", desc: t("Remote Desktop Protocol") },
    { port: 4443, proto: "TCP", name: "HTTPS Alt", desc: t("Alternativer HTTPS-Port") },
    { port: 5000, proto: "TCP", name: "Synology DSM / Registry", desc: t("DSM HTTP oder Docker Registry") },
    { port: 5001, proto: "TCP", name: "Synology DSM HTTPS", desc: t("Synology Webinterface (HTTPS)") },
    { port: 5353, proto: "UDP", name: "mDNS / Bonjour", desc: t("Multicast DNS (.local)") },
    { port: 5432, proto: "TCP", name: "PostgreSQL", desc: t("PostgreSQL Datenbank") },
    { port: 5672, proto: "TCP", name: "RabbitMQ / AMQP", desc: t("Message Broker") },
    { port: 5900, proto: "TCP", name: "VNC", desc: t("Virtual Network Computing") },
    { port: 6379, proto: "TCP", name: "Redis / Valkey", desc: t("In-Memory Key-Value Store") },
    { port: 6443, proto: "TCP", name: "Kubernetes API", desc: t("k8s / k3s API-Server") },
    { port: 6767, proto: "TCP", name: "Bazarr", desc: t("Untertitel-Verwaltung (*arr Stack)") },
    { port: 7878, proto: "TCP", name: "Radarr", desc: t("Film-Verwaltung (*arr Stack)") },
    { port: 8000, proto: "TCP", name: "Paperless / HTTP Alt", desc: t("Paperless-ngx / Dev-Server") },
    { port: 8006, proto: "TCP", name: "Proxmox VE", desc: t("Proxmox Virtual Environment Web-UI") },
    { port: 8007, proto: "TCP", name: "Proxmox Backup Server", desc: t("PBS Web-UI") },
    { port: 8080, proto: "TCP", name: "HTTP Proxy / Traefik / qBit", desc: t("Alternativer HTTP- & Dashboard-Port") },
    { port: 8081, proto: "TCP", name: "HTTP Alt", desc: t("Web-App / Admin-UI") },
    { port: 8086, proto: "TCP", name: "InfluxDB", desc: t("Time-Series Datenbank") },
    { port: 8096, proto: "TCP", name: "Jellyfin / Emby", desc: t("Medienserver Web-UI (HTTP)") },
    { port: 8123, proto: "TCP", name: "Home Assistant", desc: t("Smart-Home Webinterface") },
    { port: 8181, proto: "TCP", name: "Tautulli", desc: t("Plex-Monitoring") },
    { port: 8443, proto: "TCP", name: "UniFi / HTTPS Alt", desc: t("UniFi Network Controller / HTTPS") },
    { port: 8883, proto: "TCP", name: "MQTTS", desc: t("MQTT über TLS") },
    { port: 8920, proto: "TCP", name: "Jellyfin / Emby HTTPS", desc: t("Medienserver Web-UI (HTTPS)") },
    { port: 8989, proto: "TCP", name: "Sonarr", desc: t("Serien-Verwaltung (*arr Stack)") },
    { port: 9000, proto: "TCP", name: "Portainer / MinIO / PHP-FPM", desc: t("Container-UI / Object Storage") },
    { port: 9001, proto: "TCP", name: "MinIO Console / Portainer Agent", desc: t("MinIO Web-Konsole / Agent") },
    { port: 9090, proto: "TCP", name: "Prometheus / Cockpit", desc: t("Metriken-Server / Linux Cockpit") },
    { port: 9100, proto: "TCP", name: "Node Exporter", desc: t("Prometheus Host-Metriken") },
    { port: 9443, proto: "TCP", name: "Portainer HTTPS", desc: t("Portainer Web-UI (HTTPS)") },
    { port: 9696, proto: "TCP", name: "Prowlarr", desc: t("Indexer-Manager (*arr Stack)") },
    { port: 11434, proto: "TCP", name: "Ollama", desc: t("Lokale LLM API") },
    { port: 27017, proto: "TCP", name: "MongoDB", desc: t("NoSQL Dokumenten-Datenbank") },
    { port: 32400, proto: "TCP", name: "Plex Media Server", desc: t("Plex Web-UI & Streaming") },
    { port: 41641, proto: "UDP", name: "Tailscale", desc: t("Tailscale Mesh-VPN (WireGuard)") },
    { port: 51820, proto: "UDP", name: "WireGuard", desc: t("Modernes Kernel-VPN") },
  ];

  // ==================== HELPERS ====================

  function fmtNum(n, maxFrac = 4) {
    if (!Number.isFinite(n)) return String(n);
    if (Math.abs(n) < 1e-12) return "0";
    const rounded = Number(n.toFixed(maxFrac));
    return String(rounded);
  }

  function fmtDe(n, maxFrac = 2) {
    if (!Number.isFinite(n)) return String(n);
    return n.toLocaleString(I18N.locale(), {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxFrac,
    });
  }

  function parseDecimal(str) {
    return parseFloat(String(str).trim().replace(",", "."));
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  // ==================== 1. PURE-JS SHA-256 (WORKS ON HTTP LAN) ====================

  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  function sha256Hex(str) {
    const bytes = new TextEncoder().encode(str);
    const bitLen = bytes.length * 8;
    const padLen = ((bytes.length + 9 + 63) >> 6) << 6;
    const buf = new Uint8Array(padLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(padLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667;
    let h1 = 0xbb67ae85;
    let h2 = 0x3c6ef372;
    let h3 = 0xa54ff53a;
    let h4 = 0x510e527f;
    let h5 = 0x9b05688c;
    let h6 = 0x1f83d9ab;
    let h7 = 0x5be0cd19;

    const w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let offset = 0; offset < padLen; offset += 64) {
      for (let i = 0; i < 16; i++) {
        w[i] = view.getUint32(offset + i * 4, false);
      }
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      let a = h0;
      let b = h1;
      let c = h2;
      let d = h3;
      let e = h4;
      let f = h5;
      let g = h6;
      let h = h7;

      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;

        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }

      h0 = (h0 + a) >>> 0;
      h1 = (h1 + b) >>> 0;
      h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0;
      h5 = (h5 + f) >>> 0;
      h6 = (h6 + g) >>> 0;
      h7 = (h7 + h) >>> 0;
    }

    return [h0, h1, h2, h3, h4, h5, h6, h7]
      .map((v) => v.toString(16).padStart(8, "0"))
      .join("");
  }

  // ==================== 2. CRYPTO / ENCODING / GENERATORS ====================

  function randomBytes(len) {
    const arr = new Uint8Array(len);
    crypto.getRandomValues(arr);
    return arr;
  }

  function generatePassword(length) {
    const clamped = Math.max(6, Math.min(128, length));
    const lower = "abcdefghijkmnopqrstuvwxyz";
    const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const digits = "23456789";
    const symbols = "!@#$%&*+-_=?";
    const all = lower + upper + digits + symbols;

    const pick = (charset) => {
      const limit = 256 - (256 % charset.length);
      let b;
      do {
        b = randomBytes(1)[0];
      } while (b >= limit);
      return charset[b % charset.length];
    };

    const chars = [pick(lower), pick(upper), pick(digits), pick(symbols)];
    while (chars.length < clamped) {
      chars.push(pick(all));
    }
    // Fisher-Yates shuffle
    for (let i = chars.length - 1; i > 0; i--) {
      const j = randomBytes(1)[0] % (i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join("");
  }

  function generateUuidV4() {
    if (typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    const b = randomBytes(16);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (v) => v.toString(16).padStart(2, "0")).join("");
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  function bytesToBase64(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin);
  }

  function tryGeneratorsAndEncoding(expr) {
    // Password: pw [len]
    const pwMatch = expr.match(/^(?:pw|pass|password)(?:\s+(\d+))?$/i);
    if (pwMatch) {
      const len = pwMatch[1] ? parseInt(pwMatch[1], 10) : 20;
      const pw = generatePassword(len);
      const entropy = Math.round(pw.length * Math.log2(71));
      return {
        category: t("PASSWORT"),
        primary: pw,
        copyValue: pw,
        subtitle: t("{p0} Zeichen · ~{entropy} Bit Entropie (CSPRNG lokal)", { p0: pw.length, entropy }),
        regenerable: true,
        details: [
          { label: t("Länge"), value: t("{p0} Zeichen", { p0: pw.length }), copy: String(pw.length) },
          { label: t("Entropie"), value: t("~{entropy} Bit", { entropy }), copy: String(entropy) },
        ],
      };
    }

    // Secret Token: token [bytes]
    const tokMatch = expr.match(/^(?:token|secret|key)(?:\s+(\d+))?$/i);
    if (tokMatch) {
      const byteLen = Math.max(4, Math.min(128, tokMatch[1] ? parseInt(tokMatch[1], 10) : 32));
      const b = randomBytes(byteLen);
      const hex = Array.from(b, (v) => v.toString(16).padStart(2, "0")).join("");
      const b64url = bytesToBase64(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      return {
        category: t("SECRET TOKEN"),
        primary: hex,
        copyValue: hex,
        subtitle: t("{byteLen} Bytes ({p1} Bit) zufälliger Hex-Key", { byteLen, p1: byteLen * 8 }),
        regenerable: true,
        details: [
          { label: "Base64URL", value: b64url, copy: b64url },
          { label: t("Länge"), value: t("{p0} Hex-Zeichen", { p0: hex.length }), copy: String(hex.length) },
        ],
      };
    }

    // UUID v4
    if (/^uuid$/i.test(expr)) {
      const id = generateUuidV4();
      const compact = id.replace(/-/g, "");
      return {
        category: t("UUID V4"),
        primary: id,
        copyValue: id,
        subtitle: t("Zufällige RFC-4122 UUID v4 (lokal generiert)"),
        regenerable: true,
        details: [
          { label: t("Ohne Bindestriche"), value: compact, copy: compact },
          { label: t("Großbuchstaben"), value: id.toUpperCase(), copy: id.toUpperCase() },
        ],
      };
    }

    // Base64 encode
    const b64Match = expr.match(/^(?:b64|base64)\s+(.+)$/i);
    if (b64Match) {
      const input = b64Match[1];
      const bytes = new TextEncoder().encode(input);
      const encoded = bytesToBase64(bytes);
      const urlSafe = encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      return {
        category: t("BASE64 ENCODE"),
        primary: encoded,
        copyValue: encoded,
        subtitle: t("{p0} Bytes UTF-8 → Base64", { p0: bytes.length }),
        details: [{ label: "Base64URL", value: urlSafe, copy: urlSafe }],
      };
    }

    // Base64 decode
    const unb64Match = expr.match(/^(?:unb64|b64d|debase64)\s+(.+)$/i);
    if (unb64Match) {
      try {
        let clean = unb64Match[1].trim().replace(/-/g, "+").replace(/_/g, "/");
        while (clean.length % 4 !== 0) clean += "=";
        const bin = atob(clean);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const decoded = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
        return {
          category: t("BASE64 DECODE"),
          primary: decoded,
          copyValue: decoded,
          subtitle: t("{p0} Bytes dekodiert", { p0: bytes.length }),
          details: [],
        };
      } catch {
        return {
          category: t("BASE64 DECODE"),
          error: t("Ungültige Base64-Zeichenkette"),
        };
      }
    }

    // URL encode
    const urlMatch = expr.match(/^(?:url|urlencode)\s+(.+)$/i);
    if (urlMatch) {
      const encoded = encodeURIComponent(urlMatch[1]);
      return {
        category: t("URL ENCODE"),
        primary: encoded,
        copyValue: encoded,
        subtitle: "RFC-3986 Percent-Encoding",
        details: [],
      };
    }

    // URL decode
    const unurlMatch = expr.match(/^(?:unurl|urldecode)\s+(.+)$/i);
    if (unurlMatch) {
      try {
        const decoded = decodeURIComponent(unurlMatch[1].replace(/\+/g, "%20"));
        return {
          category: t("URL DECODE"),
          primary: decoded,
          copyValue: decoded,
          subtitle: t("Dekodierte URL / Parameter"),
          details: [],
        };
      } catch {
        return {
          category: t("URL DECODE"),
          error: t("Ungültige Percent-Codierung"),
        };
      }
    }

    // SHA-256
    const shaMatch = expr.match(/^sha256\s+(.+)$/i);
    if (shaMatch) {
      const digest = sha256Hex(shaMatch[1]);
      return {
        category: t("SHA-256"),
        primary: digest,
        copyValue: digest,
        subtitle: t("256-Bit Digest ({p0} Zeichen Eingabe)", { p0: shaMatch[1].length }),
        details: [
          { label: t("Kurz (12)"), value: digest.slice(0, 12), copy: digest.slice(0, 12) },
          { label: t("Groß"), value: digest.toUpperCase(), copy: digest.toUpperCase() },
        ],
      };
    }

    return null;
  }

  // ==================== 3. NETWORK: CIDR, MASKS & PORTS ====================

  function parseIpv4(str) {
    const parts = str.trim().split(".");
    if (parts.length !== 4) return null;
    let num = 0;
    for (const p of parts) {
      if (!/^\d{1,3}$/.test(p)) return null;
      const v = Number(p);
      if (v < 0 || v > 255) return null;
      num = ((num << 8) | v) >>> 0;
    }
    return num;
  }

  function intToIpv4(num) {
    return [
      (num >>> 24) & 255,
      (num >>> 16) & 255,
      (num >>> 8) & 255,
      num & 255,
    ].join(".");
  }

  function prefixToMaskInt(prefix) {
    if (prefix === 0) return 0;
    return (0xffffffff << (32 - prefix)) >>> 0;
  }

  function maskIntToPrefix(maskInt) {
    const bin = maskInt.toString(2).padStart(32, "0");
    if (!/^1*0*$/.test(bin)) return null;
    return bin.indexOf("0") === -1 ? 32 : bin.indexOf("0");
  }

  function hostCountForPrefix(prefix) {
    if (prefix === 32) return 1;
    if (prefix === 31) return 2;
    return Math.pow(2, 32 - prefix) - 2;
  }

  function tryNetworkAndPorts(expr) {
    // IPv4 CIDR: 192.168.10.0/24
    const cidrMatch = expr.match(/^(\d{1,3}(?:\.\d{1,3}){3})\s*\/\s*(\d{1,2})$/);
    if (cidrMatch) {
      const ipInt = parseIpv4(cidrMatch[1]);
      const prefix = parseInt(cidrMatch[2], 10);
      if (ipInt === null || prefix < 0 || prefix > 32) {
        return { category: t("SUBNETZ / CIDR"), error: t("Ungültige IPv4-Adresse oder Prefix (0–32)") };
      }

      const maskInt = prefixToMaskInt(prefix);
      const wildcardInt = (~maskInt) >>> 0;
      const netInt = (ipInt & maskInt) >>> 0;
      const bcastInt = (netInt | wildcardInt) >>> 0;
      const total = Math.pow(2, 32 - prefix);
      const usable = hostCountForPrefix(prefix);

      const firstHost = prefix >= 31 ? netInt : (netInt + 1) >>> 0;
      const lastHost = prefix >= 31 ? bcastInt : (bcastInt - 1) >>> 0;
      const rangeStr =
        prefix === 32
          ? intToIpv4(netInt)
          : `${intToIpv4(firstHost)} – ${intToIpv4(lastHost)}`;
      const netCidr = `${intToIpv4(netInt)}/${prefix}`;

      return {
        category: t("SUBNETZ / CIDR"),
        primary: t("{netCidr} · {p1} Hosts", { netCidr, p1: usable.toLocaleString(I18N.locale()) }),
        copyValue: rangeStr,
        subtitle: t("Nutzbarer Bereich: {rangeStr}", { rangeStr }),
        details: [
          { label: t("Netz"), value: netCidr, copy: netCidr },
          { label: t("Maske"), value: intToIpv4(maskInt), copy: intToIpv4(maskInt) },
          { label: "Range", value: rangeStr, copy: rangeStr },
          { label: "Broadcast", value: intToIpv4(bcastInt), copy: intToIpv4(bcastInt) },
          { label: "Wildcard", value: intToIpv4(wildcardInt), copy: intToIpv4(wildcardInt) },
          { label: t("IPs gesamt"), value: total.toLocaleString(I18N.locale()), copy: String(total) },
        ],
      };
    }

    // Prefix only: /26
    const prefixMatch = expr.match(/^\/(\d{1,2})$/);
    if (prefixMatch) {
      const prefix = parseInt(prefixMatch[1], 10);
      if (prefix < 0 || prefix > 32) {
        return { category: t("SUBNETZMASKE"), error: t("Prefix muss zwischen /0 und /32 liegen") };
      }
      const mask = intToIpv4(prefixToMaskInt(prefix));
      const wildcard = intToIpv4((~prefixToMaskInt(prefix)) >>> 0);
      const usable = hostCountForPrefix(prefix);
      return {
        category: t("SUBNETZMASKE"),
        primary: mask,
        copyValue: mask,
        subtitle: t("/{prefix} · {p1} nutzbare Hosts", { prefix, p1: usable.toLocaleString(I18N.locale()) }),
        details: [
          { label: "Wildcard", value: wildcard, copy: wildcard },
          { label: t("Hosts"), value: usable.toLocaleString(I18N.locale()), copy: String(usable) },
        ],
      };
    }

    // Subnet mask to prefix: 255.255.240.0
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(expr)) {
      const ipInt = parseIpv4(expr);
      if (ipInt !== null) {
        const prefix = maskIntToPrefix(ipInt);
        if (prefix !== null && (expr.startsWith("255.") || expr.startsWith("254.") || expr.startsWith("252.") || expr.startsWith("248.") || expr.startsWith("240.") || expr.startsWith("224.") || expr.startsWith("192.") || expr.startsWith("128.") || expr === "0.0.0.0")) {
          const usable = hostCountForPrefix(prefix);
          const wildcard = intToIpv4((~ipInt) >>> 0);
          return {
            category: t("CIDR-PREFIX"),
            primary: `/${prefix}`,
            copyValue: `/${prefix}`,
            subtitle: t("{expr} · {p1} nutzbare Hosts", { expr, p1: usable.toLocaleString(I18N.locale()) }),
            details: [
              { label: t("Hosts"), value: usable.toLocaleString(I18N.locale()), copy: String(usable) },
              { label: "Wildcard", value: wildcard, copy: wildcard },
            ],
          };
        }
      }
    }

    // Port lookup: port 8006 | port ssh
    const portMatch = expr.match(/^ports?\s+(.+)$/i);
    if (portMatch) {
      const q = portMatch[1].trim().toLowerCase();
      if (/^\d+$/.test(q)) {
        const pNum = parseInt(q, 10);
        const exact = PORT_LIST.find((p) => p.port === pNum);
        if (exact) {
          return {
            category: `PORT ${exact.port}`,
            primary: `${exact.name} (${exact.proto})`,
            copyValue: String(exact.port),
            subtitle: exact.desc,
            details: [
              { label: "Port", value: String(exact.port), copy: String(exact.port) },
              { label: t("Protokoll"), value: exact.proto, copy: exact.proto },
            ],
          };
        }
        return {
          category: `PORT ${pNum}`,
          primary: pNum <= 1023 ? t("Well-Known Port (nicht in Liste)") : pNum <= 49151 ? t("Registered Port") : t("Dynamic / Ephemeral Port"),
          copyValue: String(pNum),
          subtitle: t("Kein bekannter Standard-Dienst in der lokalen Port-Tabelle"),
          details: [],
        };
      }

      const matches = PORT_LIST.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.desc.toLowerCase().includes(q)
      ).slice(0, 6);

      if (matches.length === 0) {
        return {
          category: t("PORT-LOOKUP"),
          error: t("Kein Dienst zu „{p0}“ gefunden", { p0: portMatch[1].trim() }),
        };
      }

      const first = matches[0];
      return {
        category: t("PORT-LOOKUP"),
        primary: `${first.port} (${first.proto}) · ${first.name}`,
        copyValue: String(first.port),
        subtitle: first.desc,
        details: matches.slice(1).map((m) => ({
          label: `${m.name}`,
          value: `${m.port}/${m.proto}`,
          copy: String(m.port),
        })),
      };
    }

    return null;
  }

  // ==================== 4. LINUX CHMOD, BASES & COLORS ====================

  const CHMOD_MAP = ["---", "--x", "-w-", "-wx", "r--", "r-x", "rw-", "rwx"];

  function rgbToHsl(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case rn:
          h = (gn - bn) / d + (gn < bn ? 6 : 0);
          break;
        case gn:
          h = (bn - rn) / d + 2;
          break;
        default:
          h = (rn - gn) / d + 4;
      }
      h /= 6;
    }
    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100),
    };
  }

  function hslToRgb(h, s, l) {
    const hn = ((h % 360) + 360) % 360 / 360;
    const sn = Math.max(0, Math.min(100, s)) / 100;
    const ln = Math.max(0, Math.min(100, l)) / 100;
    if (sn === 0) {
      const v = Math.round(ln * 255);
      return { r: v, g: v, b: v };
    }
    const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
    const p = 2 * ln - q;
    const hue2rgb = (t) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    return {
      r: Math.round(hue2rgb(hn + 1 / 3) * 255),
      g: Math.round(hue2rgb(hn) * 255),
      b: Math.round(hue2rgb(hn - 1 / 3) * 255),
    };
  }

  function buildColorResult(r, g, b, primaryMode) {
    const hex =
      "#" +
      [r, g, b].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("").toUpperCase();
    const rgbStr = `rgb(${r}, ${g}, ${b})`;
    const hsl = rgbToHsl(r, g, b);
    const hslStr = `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
    const primary = primaryMode === "hex" ? hex : rgbStr;
    return {
      category: t("FARBE"),
      primary,
      copyValue: primary,
      swatch: hex,
      subtitle: `${hex} · ${rgbStr} · ${hslStr}`,
      details: [
        { label: "HEX", value: hex, copy: hex },
        { label: "RGB", value: rgbStr, copy: rgbStr },
        { label: "HSL", value: hslStr, copy: hslStr },
      ],
    };
  }

  function tryLinuxBasesAndColors(expr) {
    // chmod octal: chmod 755 | chmod 0644 | chmod 4755
    const chmodOct = expr.match(/^chmod\s+([0-7]{3,4})$/i);
    if (chmodOct) {
      const raw = chmodOct[1];
      const special = raw.length === 4 ? parseInt(raw[0], 10) : 0;
      const digits = raw.slice(-3).split("").map((d) => parseInt(d, 10));
      let u = CHMOD_MAP[digits[0]].split("");
      let g = CHMOD_MAP[digits[1]].split("");
      let o = CHMOD_MAP[digits[2]].split("");
      if (special & 4) u[2] = u[2] === "x" ? "s" : "S";
      if (special & 2) g[2] = g[2] === "x" ? "s" : "S";
      if (special & 1) o[2] = o[2] === "x" ? "t" : "T";
      const sym = u.join("") + g.join("") + o.join("");
      const specialLabels = [];
      if (special & 4) specialLabels.push("SUID");
      if (special & 2) specialLabels.push("SGID");
      if (special & 1) specialLabels.push("Sticky");
      return {
        category: t("LINUX CHMOD"),
        primary: sym,
        copyValue: sym,
        subtitle: t("Owner: {p0} · Group: {p1} · Other: {p2}{p3}", { p0: u.join(""), p1: g.join(""), p2: o.join(""), p3: specialLabels.length ? ` · ${specialLabels.join("+")}` : "" }),
        details: [
          { label: t("Oktal"), value: raw, copy: raw },
          { label: t("Befehl"), value: `chmod ${raw}`, copy: `chmod ${raw}` },
          { label: t("Owner"), value: u.join(""), copy: u.join("") },
          { label: "Group", value: g.join(""), copy: g.join("") },
          { label: "Other", value: o.join(""), copy: o.join("") },
        ],
      };
    }

    // chmod symbolic: chmod rwxr-x--- (optional leading -/d)
    const chmodSym = expr.match(/^chmod\s+[-dl]?([r-][w-][xsStT-]{1})([r-][w-][xsStT-]{1})([r-][w-][xsStT-]{1})$/i);
    if (chmodSym) {
      const groups = [chmodSym[1], chmodSym[2], chmodSym[3]];
      let special = 0;
      const octDigits = groups.map((grp, idx) => {
        let v = 0;
        if (grp[0] === "r") v += 4;
        if (grp[1] === "w") v += 2;
        const x = grp[2];
        if (x === "x" || x === "s" || x === "t") v += 1;
        if (idx === 0 && (x === "s" || x === "S")) special += 4;
        if (idx === 1 && (x === "s" || x === "S")) special += 2;
        if (idx === 2 && (x === "t" || x === "T")) special += 1;
        return v;
      });
      const oct = (special ? String(special) : "") + octDigits.join("");
      return {
        category: t("LINUX CHMOD"),
        primary: oct,
        copyValue: oct,
        subtitle: t("Symbolisch: {p0}", { p0: groups.join("") }),
        details: [
          { label: t("Befehl"), value: `chmod ${oct}`, copy: `chmod ${oct}` },
          { label: t("Owner"), value: `${groups[0]} (${octDigits[0]})`, copy: String(octDigits[0]) },
          { label: "Group", value: `${groups[1]} (${octDigits[1]})`, copy: String(octDigits[1]) },
          { label: "Other", value: `${groups[2]} (${octDigits[2]})`, copy: String(octDigits[2]) },
        ],
      };
    }

    // Number bases: hex 255 | bin 42 | oct 493 | dec 0xFF
    const baseCmd = expr.match(/^(hex|bin|oct|dec)\s+(-?(?:0x[0-9a-f]+|0b[01]+|0o[0-7]+|\d+))$/i);
    if (baseCmd) {
      const target = baseCmd[1].toLowerCase();
      const rawNum = baseCmd[2].toLowerCase();
      const sign = rawNum.startsWith("-") ? -1 : 1;
      const body = rawNum.replace(/^-/, "");
      let n;
      if (body.startsWith("0x")) n = parseInt(body.slice(2), 16);
      else if (body.startsWith("0b")) n = parseInt(body.slice(2), 2);
      else if (body.startsWith("0o")) n = parseInt(body.slice(2), 8);
      else n = parseInt(body, 10);
      n *= sign;
      if (!Number.isSafeInteger(n)) {
        return { category: t("ZAHLENBASIS"), error: t("Zahl außerhalb des sicheren Ganzzahl-Bereichs") };
      }
      const abs = Math.abs(n);
      const pfx = n < 0 ? "-" : "";
      const hexStr = `${pfx}0x${abs.toString(16).toUpperCase()}`;
      const binStr = `${pfx}0b${abs.toString(2)}`;
      const octStr = `${pfx}0o${abs.toString(8)}`;
      const decStr = String(n);
      const primary =
        target === "hex" ? hexStr : target === "bin" ? binStr : target === "oct" ? octStr : decStr;
      return {
        category: t("BASIS → {target}", { target: target.toUpperCase() }),
        primary,
        copyValue: primary,
        subtitle: `Dec ${decStr} · Hex ${hexStr} · Bin ${binStr}`,
        details: [
          { label: t("Dezimal"), value: decStr, copy: decStr },
          { label: "Hex", value: hexStr, copy: hexStr },
          { label: t("Binär"), value: binStr, copy: binStr },
          { label: t("Oktal"), value: octStr, copy: octStr },
        ],
      };
    }

    // Direct 0x... or 0b... literal
    const litMatch = expr.match(/^(0x[0-9a-f]+|0b[01]+|0o[0-7]+)$/i);
    if (litMatch) {
      const tok = litMatch[1].toLowerCase();
      const n = tok.startsWith("0x")
        ? parseInt(tok.slice(2), 16)
        : tok.startsWith("0b")
        ? parseInt(tok.slice(2), 2)
        : parseInt(tok.slice(2), 8);
      if (Number.isSafeInteger(n)) {
        const decStr = String(n);
        const hexStr = `0x${n.toString(16).toUpperCase()}`;
        const binStr = `0b${n.toString(2)}`;
        const octStr = `0o${n.toString(8)}`;
        return {
          category: t("ZAHLENBASIS"),
          primary: decStr,
          copyValue: decStr,
          subtitle: t("{hexStr} = {decStr} (dezimal)", { hexStr, decStr }),
          details: [
            { label: "Hex", value: hexStr, copy: hexStr },
            { label: t("Binär"), value: binStr, copy: binStr },
            { label: t("Oktal"), value: octStr, copy: octStr },
          ],
        };
      }
    }

    // Hex color: #C84B6B or #fff
    const hexColor = expr.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hexColor) {
      let h = hexColor[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      const r = parseInt(h.slice(0, 2), 16);
      const g = parseInt(h.slice(2, 4), 16);
      const b = parseInt(h.slice(4, 6), 16);
      return buildColorResult(r, g, b, "rgb");
    }

    // RGB color: rgb(124, 186, 164)
    const rgbColor = expr.match(/^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})(?:\s*[,/]\s*[\d.]+%?)?\s*\)$/i);
    if (rgbColor) {
      const r = parseInt(rgbColor[1], 10);
      const g = parseInt(rgbColor[2], 10);
      const b = parseInt(rgbColor[3], 10);
      if (r <= 255 && g <= 255 && b <= 255) {
        return buildColorResult(r, g, b, "hex");
      }
    }

    // HSL color: hsl(344, 53%, 54%)
    const hslColor = expr.match(/^hsla?\(\s*(\d{1,3})°?\s*[, ]\s*(\d{1,3})%?\s*[, ]\s*(\d{1,3})%?(?:\s*[,/]\s*[\d.]+%?)?\s*\)$/i);
    if (hslColor) {
      const { r, g, b } = hslToRgb(
        parseInt(hslColor[1], 10),
        parseInt(hslColor[2], 10),
        parseInt(hslColor[3], 10)
      );
      return buildColorResult(r, g, b, "hex");
    }

    return null;
  }

  // ==================== 5. STORAGE, BANDWIDTH, POWER & UNITS ====================

  const STORAGE_BYTES = {
    b: 1,
    byte: 1,
    bytes: 1,
    kb: 1e3,
    mb: 1e6,
    gb: 1e9,
    tb: 1e12,
    pb: 1e15,
    kib: 1024,
    mib: 1024 ** 2,
    gib: 1024 ** 3,
    tib: 1024 ** 4,
    pib: 1024 ** 5,
  };

  const RATE_BITS_PER_SEC = {
    bit: 1,
    bps: 1,
    "bit/s": 1,
    kbit: 1e3,
    kbps: 1e3,
    "kbit/s": 1e3,
    mbit: 1e6,
    mbps: 1e6,
    "mbit/s": 1e6,
    gbit: 1e9,
    gbps: 1e9,
    "gbit/s": 1e9,
    tbit: 1e12,
    tbps: 1e12,
    "tbit/s": 1e12,
    "b/s": 8,
    "kb/s": 8e3,
    "mb/s": 8e6,
    "gb/s": 8e9,
    "tb/s": 8e12,
    "kib/s": 8 * 1024,
    "mib/s": 8 * 1024 ** 2,
    "gib/s": 8 * 1024 ** 3,
  };

  const TIME_SECONDS = {
    ms: 0.001,
    s: 1,
    sec: 1,
    sek: 1,
    m: 60,
    min: 60,
    h: 3600,
    std: 3600,
    hr: 3600,
    d: 86400,
    t: 86400,
    day: 86400,
    days: 86400,
    tag: 86400,
    tage: 86400,
    w: 604800,
    wk: 604800,
    woche: 604800,
    wochen: 604800,
    y: 31536000,
    yr: 31536000,
    jahr: 31536000,
    jahre: 31536000,
  };

  function formatDuration(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "—";
    if (sec < 1) return `${Math.round(sec * 1000)} ms`;
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.round(sec % 60);
    const parts = [];
    if (d) parts.push(`${d}d`);
    if (h) parts.push(`${h}h`);
    if (m) parts.push(`${m}m`);
    if (s || parts.length === 0) parts.push(`${s}s`);
    return parts.join(" ");
  }

  function tryUnitsAndPower(expr) {
    // Homelab Power Cost: 35W [0.32] or 35W @ 0.32
    const wattMatch = expr.match(/^(\d+(?:[.,]\d+)?)\s*W(?:\s*(?:@|a|bei)?\s*(\d+(?:[.,]\d+)?)\s*(?:€|eur|ct)?)?$/i);
    if (wattMatch) {
      const watts = parseDecimal(wattMatch[1]);
      let pricePerKwh = wattMatch[2] ? parseDecimal(wattMatch[2]) : 0.35;
      // If user typed cents like 32 instead of 0.32
      if (pricePerKwh > 5) pricePerKwh /= 100;
      const kwhDay = (watts * 24) / 1000;
      const kwhYear = (watts * 24 * 365) / 1000;
      const costYear = kwhYear * pricePerKwh;
      const costMonth = costYear / 12;
      const primary = t("{p0} €/Jahr", { p0: fmtDe(costYear, 2) });
      return {
        category: t("STROMKOSTEN (24/7)"),
        primary,
        copyValue: t("{p0} EUR/Jahr", { p0: fmtNum(costYear, 2) }),
        subtitle: t("{p0} W bei {p1} €/kWh → {p2} €/Monat", { p0: fmtDe(watts, 1), p1: fmtDe(pricePerKwh, 2), p2: fmtDe(costMonth, 2) }),
        details: [
          { label: t("Monat"), value: `${fmtDe(costMonth, 2)} €`, copy: fmtNum(costMonth, 2) },
          { label: t("Jahr"), value: `${fmtDe(costYear, 2)} €`, copy: fmtNum(costYear, 2) },
          { label: t("kWh/Jahr"), value: `${fmtDe(kwhYear, 1)} kWh`, copy: fmtNum(kwhYear, 1) },
          { label: t("kWh/Tag"), value: `${fmtDe(kwhDay, 2)} kWh`, copy: fmtNum(kwhDay, 2) },
        ],
      };
    }

    // Transfer time: 50 GB @ 1 Gbit
    const xferMatch = expr.match(/^(\d+(?:[.,]\d+)?)\s*([a-zA-Z]+)\s*@\s*(\d+(?:[.,]\d+)?)\s*([a-zA-Z/]+)$/);
    if (xferMatch) {
      const sizeVal = parseDecimal(xferMatch[1]);
      const sizeUnit = xferMatch[2].toLowerCase();
      const rateVal = parseDecimal(xferMatch[3]);
      const rateUnit = xferMatch[4].toLowerCase();
      const sizeBytes = STORAGE_BYTES[sizeUnit];
      const rateBps = RATE_BITS_PER_SEC[rateUnit];
      if (sizeBytes && rateBps && rateVal > 0) {
        const totalBits = sizeVal * sizeBytes * 8;
        const speedBps = rateVal * rateBps;
        const seconds = totalBits / speedBps;
        const mbPerSec = speedBps / 8e6;
        const mibPerSec = speedBps / (8 * 1024 ** 2);
        const dur = formatDuration(seconds);
        return {
          category: t("TRANSFERZEIT"),
          primary: dur,
          copyValue: dur,
          subtitle: t("{p0} {p1} bei {p2} {p3} (~{p4} MB/s)", { p0: xferMatch[1], p1: xferMatch[2], p2: xferMatch[3], p3: xferMatch[4], p4: fmtDe(mbPerSec, 2) }),
          details: [
            { label: "MB/s", value: `${fmtDe(mbPerSec, 2)} MB/s`, copy: fmtNum(mbPerSec, 2) },
            { label: "MiB/s", value: `${fmtDe(mibPerSec, 2)} MiB/s`, copy: fmtNum(mibPerSec, 2) },
            { label: t("Sekunden"), value: `${fmtDe(seconds, 1)} s`, copy: fmtNum(seconds, 1) },
          ],
        };
      }
    }

    // Unit conversion: <val> <from> (in|to|->) <to>
    const convMatch = expr.match(/^(-?\d+(?:[.,]\d+)?)\s*°?\s*([a-zA-Z/]+)\s+(?:in|to|->|=>)\s+°?\s*([a-zA-Z/]+)$/i);
    if (convMatch) {
      const val = parseDecimal(convMatch[1]);
      const rawFrom = convMatch[2];
      const rawTo = convMatch[3];
      const from = rawFrom.toLowerCase();
      const to = rawTo.toLowerCase();

      // Temperature
      const tempUnits = new Set(["c", "f", "k", "celsius", "fahrenheit", "kelvin"]);
      if (tempUnits.has(from) && tempUnits.has(to)) {
        const fKey = from[0];
        const tKey = to[0];
        let celsius = val;
        if (fKey === "f") celsius = (val - 32) * (5 / 9);
        else if (fKey === "k") celsius = val - 273.15;

        let out = celsius;
        let sym = "°C";
        if (tKey === "f") {
          out = celsius * (9 / 5) + 32;
          sym = "°F";
        } else if (tKey === "k") {
          out = celsius + 273.15;
          sym = "K";
        }
        const primary = `${fmtDe(out, 2)} ${sym}`;
        return {
          category: t("TEMPERATUR"),
          primary,
          copyValue: fmtNum(out, 2),
          subtitle: `${fmtDe(val, 2)} °${fKey.toUpperCase()} → ${primary}`,
          details: [
            { label: "°C", value: `${fmtDe(celsius, 2)} °C`, copy: fmtNum(celsius, 2) },
            { label: "°F", value: `${fmtDe(celsius * 1.8 + 32, 2)} °F`, copy: fmtNum(celsius * 1.8 + 32, 2) },
            { label: "K", value: `${fmtDe(celsius + 273.15, 2)} K`, copy: fmtNum(celsius + 273.15, 2) },
          ],
        };
      }

      // Storage conversion
      if (STORAGE_BYTES[from] && STORAGE_BYTES[to]) {
        const bytes = val * STORAGE_BYTES[from];
        const out = bytes / STORAGE_BYTES[to];
        const primary = `${fmtDe(out, 4)} ${rawTo}`;
        return {
          category: t("SPEICHER"),
          primary,
          copyValue: `${fmtNum(out, 4)} ${rawTo}`,
          subtitle: t("{p0} {rawFrom} = {p2} Bytes", { p0: convMatch[1], rawFrom, p2: fmtDe(bytes, 0) }),
          details: [
            { label: "GiB", value: `${fmtDe(bytes / 1024 ** 3, 3)} GiB`, copy: fmtNum(bytes / 1024 ** 3, 3) },
            { label: "GB", value: `${fmtDe(bytes / 1e9, 3)} GB`, copy: fmtNum(bytes / 1e9, 3) },
            { label: t("Bytes"), value: Math.round(bytes).toLocaleString(I18N.locale()), copy: String(Math.round(bytes)) },
          ],
        };
      }

      // Bandwidth conversion
      if (RATE_BITS_PER_SEC[from] && RATE_BITS_PER_SEC[to]) {
        const bps = val * RATE_BITS_PER_SEC[from];
        const out = bps / RATE_BITS_PER_SEC[to];
        const primary = `${fmtDe(out, 4)} ${rawTo}`;
        return {
          category: t("BANDBREITE"),
          primary,
          copyValue: `${fmtNum(out, 4)} ${rawTo}`,
          subtitle: `${convMatch[1]} ${rawFrom} → ${primary}`,
          details: [
            { label: "MB/s", value: `${fmtDe(bps / 8e6, 2)} MB/s`, copy: fmtNum(bps / 8e6, 2) },
            { label: "MiB/s", value: `${fmtDe(bps / (8 * 1024 ** 2), 2)} MiB/s`, copy: fmtNum(bps / (8 * 1024 ** 2), 2) },
            { label: "Mbit/s", value: `${fmtDe(bps / 1e6, 2)} Mbit/s`, copy: fmtNum(bps / 1e6, 2) },
          ],
        };
      }

      // Time conversion
      if (TIME_SECONDS[from] && TIME_SECONDS[to]) {
        const secs = val * TIME_SECONDS[from];
        const out = secs / TIME_SECONDS[to];
        const primary = `${fmtDe(out, 4)} ${rawTo}`;
        return {
          category: t("ZEIT"),
          primary,
          copyValue: `${fmtNum(out, 4)} ${rawTo}`,
          subtitle: `${convMatch[1]} ${rawFrom} = ${formatDuration(secs)}`,
          details: [
            { label: t("Lesbar"), value: formatDuration(secs), copy: formatDuration(secs) },
            { label: t("Sekunden"), value: fmtDe(secs, 2), copy: fmtNum(secs, 2) },
          ],
        };
      }
    }

    return null;
  }

  // ==================== 6. TIMESTAMPS & CRON ====================

  const CRON_PRESETS = {
    "@yearly": "0 0 1 1 *",
    "@annually": "0 0 1 1 *",
    "@monthly": "0 0 1 * *",
    "@weekly": "0 0 * * 0",
    "@daily": "0 0 * * *",
    "@midnight": "0 0 * * *",
    "@hourly": "0 * * * *",
  };

  const DOW_NAMES = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

  function parseCronField(field, min, max, isDow = false) {
    const set = new Set();
    const parts = field.split(",");
    for (const part of parts) {
      const m = part.match(/^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/);
      if (!m) return null;
      const step = m[2] ? parseInt(m[2], 10) : 1;
      if (step <= 0) return null;

      let start;
      let end;
      if (m[1] === "*") {
        start = min;
        end = max;
      } else if (m[1].includes("-")) {
        const [a, b] = m[1].split("-").map((v) => parseInt(v, 10));
        start = a;
        end = b;
      } else {
        start = parseInt(m[1], 10);
        end = m[2] ? max : start;
      }

      if (start < min || end > (isDow ? 7 : max) || start > end) return null;
      for (let v = start; v <= end; v += step) {
        set.add(isDow && v === 7 ? 0 : v);
      }
    }
    return set.size > 0 ? set : null;
  }

  function describeCron(minF, hourF, domF, monF, dowF) {
    if (minF === "*" && hourF === "*" && domF === "*" && monF === "*" && dowF === "*") {
      return t("Jede Minute");
    }
    const minStep = minF.match(/^\*\/(\d+)$/);
    if (minStep && hourF === "*" && domF === "*" && monF === "*" && dowF === "*") {
      return t("Alle {p0} Minuten", { p0: minStep[1] });
    }
    const hourStep = hourF.match(/^\*\/(\d+)$/);
    if (minF === "0" && hourStep && domF === "*" && monF === "*" && dowF === "*") {
      return t("Alle {p0} Stunden (zur vollen Stunde)", { p0: hourStep[1] });
    }
    if (/^\d+$/.test(minF) && hourF === "*" && domF === "*" && monF === "*" && dowF === "*") {
      return t("Jede Stunde um :{p0}", { p0: pad2(minF) });
    }
    if (/^\d+$/.test(minF) && /^\d+$/.test(hourF)) {
      const timeStr = `${pad2(hourF)}:${pad2(minF)}`;
      if (domF === "*" && monF === "*" && dowF === "*") {
        return t("Jeden Tag um {timeStr}", { timeStr });
      }
      if (domF === "*" && monF === "*" && /^\d$/.test(dowF)) {
        const dowIdx = parseInt(dowF, 10) % 7;
        return t("Jeden {p0} um {timeStr}", { p0: t(DOW_NAMES[dowIdx]), timeStr });
      }
      if (domF === "*" && monF === "*" && (dowF === "1-5" || dowF === "1,2,3,4,5")) {
        return t("Montag bis Freitag um {timeStr}", { timeStr });
      }
      if (domF === "*" && monF === "*" && (dowF === "0,6" || dowF === "6,0" || dowF === "6-7")) {
        return t("Am Wochenende um {timeStr}", { timeStr });
      }
      if (/^\d+$/.test(domF) && monF === "*" && dowF === "*") {
        return t("Am {domF}. jeden Monats um {timeStr}", { domF, timeStr });
      }
      if (/^\d+$/.test(domF) && /^\d+$/.test(monF) && dowF === "*") {
        return t("Jährlich am {domF}.{monF}. um {timeStr}", { domF, monF, timeStr });
      }
    }
    return t("Min {minF} · Std {hourF} · Tag {domF} · Mon {monF} · Wochentag {dowF}", { minF, hourF, domF, monF, dowF });
  }

  function nextCronRuns(minSet, hourSet, domSet, monSet, dowSet, domWild, dowWild, count = 3) {
    const results = [];
    const cur = new Date();
    cur.setSeconds(0, 0);
    cur.setMinutes(cur.getMinutes() + 1);

    const maxIter = 525600 * 2; // up to ~2 years of jumps
    let iter = 0;

    while (results.length < count && iter < maxIter) {
      iter++;
      const mon = cur.getMonth() + 1;
      if (!monSet.has(mon)) {
        cur.setMonth(cur.getMonth() + 1, 1);
        cur.setHours(0, 0, 0, 0);
        continue;
      }

      const dom = cur.getDate();
      const dow = cur.getDay();
      const dayMatches =
        domWild && dowWild
          ? true
          : domWild
          ? dowSet.has(dow)
          : dowWild
          ? domSet.has(dom)
          : domSet.has(dom) || dowSet.has(dow);

      if (!dayMatches) {
        cur.setDate(cur.getDate() + 1);
        cur.setHours(0, 0, 0, 0);
        continue;
      }

      if (!hourSet.has(cur.getHours())) {
        cur.setHours(cur.getHours() + 1, 0, 0, 0);
        continue;
      }

      if (!minSet.has(cur.getMinutes())) {
        cur.setMinutes(cur.getMinutes() + 1, 0, 0);
        continue;
      }

      results.push(new Date(cur.getTime()));
      cur.setMinutes(cur.getMinutes() + 1, 0, 0);
    }

    return results;
  }

  function formatRelativeTime(msDiff) {
    const abs = Math.abs(msDiff);
    const future = msDiff > 0;
    const sec = Math.round(abs / 1000);
    let label;
    if (sec < 60) label = t("{sec} Sek.", { sec });
    else if (sec < 3600) label = t("{p0} Min.", { p0: Math.round(sec / 60) });
    else if (sec < 86400) label = t("{p0} Std.", { p0: Math.round(sec / 3600) });
    else label = t("{p0} Tagen", { p0: Math.round(sec / 86400) });
    return future ? t("in {label}", { label }) : t("vor {label}", { label });
  }

  function tryTimeAndCron(expr) {
    // Current timestamp: now | unix | ts
    if (/^(?:now|unix|ts|epoch)$/i.test(expr)) {
      const d = new Date();
      const sec = Math.floor(d.getTime() / 1000);
      const iso = d.toISOString();
      const local = d.toLocaleString(I18N.locale(), {
        dateStyle: "medium",
        timeStyle: "medium",
      });
      return {
        category: t("UNIX-ZEIT"),
        primary: String(sec),
        copyValue: String(sec),
        subtitle: `${local} · ${iso}`,
        regenerable: true,
        details: [
          { label: "ISO-8601", value: iso, copy: iso },
          { label: t("Lokal"), value: local, copy: local },
          { label: t("Millisekunden"), value: String(d.getTime()), copy: String(d.getTime()) },
        ],
      };
    }

    // Unix timestamp decode: unix 1733260000 | ts 1733260000
    const unixMatch = expr.match(/^(?:unix|ts|epoch)\s+(-?\d{9,13})$/i);
    if (unixMatch) {
      const raw = unixMatch[1];
      const isMs = raw.replace("-", "").length >= 12;
      const ms = isMs ? Number(raw) : Number(raw) * 1000;
      const d = new Date(ms);
      if (Number.isNaN(d.getTime())) {
        return { category: t("UNIX-ZEIT"), error: t("Ungültiger Zeitstempel") };
      }
      const local = d.toLocaleString(I18N.locale(), { dateStyle: "medium", timeStyle: "medium" });
      const iso = d.toISOString();
      const rel = formatRelativeTime(d.getTime() - Date.now());
      return {
        category: t("UNIX-ZEIT"),
        primary: local,
        copyValue: iso,
        subtitle: `${rel} · ${isMs ? t("Millisekunden") : t("Sekunden")}`,
        details: [
          { label: "ISO / UTC", value: iso, copy: iso },
          { label: t("Lokal"), value: local, copy: local },
          { label: t("Relativ"), value: rel, copy: rel },
        ],
      };
    }

    // Cron explainer: cron */15 * * * *
    const cronMatch = expr.match(/^cron\s+(.+)$/i);
    if (cronMatch) {
      let raw = cronMatch[1].trim();
      const preset = CRON_PRESETS[raw.toLowerCase()];
      if (preset) raw = preset;
      const fields = raw.split(/\s+/);
      if (fields.length !== 5) {
        return {
          category: t("CRON"),
          error: t("Bitte 5 Cron-Felder angeben (Min Std Tag Mon Wochentag), z. B. */15 * * * *"),
        };
      }
      const [minF, hourF, domF, monF, dowF] = fields;
      const minSet = parseCronField(minF, 0, 59);
      const hourSet = parseCronField(hourF, 0, 23);
      const domSet = parseCronField(domF, 1, 31);
      const monSet = parseCronField(monF, 1, 12);
      const dowSet = parseCronField(dowF, 0, 6, true);
      if (!minSet || !hourSet || !domSet || !monSet || !dowSet) {
        return { category: t("CRON"), error: t("Ungültige Cron-Syntax") };
      }

      const desc = describeCron(minF, hourF, domF, monF, dowF);
      const runs = nextCronRuns(
        minSet,
        hourSet,
        domSet,
        monSet,
        dowSet,
        domF === "*",
        dowF === "*",
        3
      );
      const fmtRun = (dt) =>
        dt.toLocaleString(I18N.locale(), {
          weekday: "short",
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        });

      return {
        category: t("CRON"),
        primary: desc,
        copyValue: raw,
        subtitle: runs.length ? t("Nächster Lauf: {p0}", { p0: fmtRun(runs[0]) }) : t("Keine Ausführung in den nächsten 2 Jahren"),
        details: runs.map((dt, idx) => ({
          label: t("Lauf #{p0}", { p0: idx + 1 }),
          value: fmtRun(dt),
          copy: dt.toISOString(),
        })),
      };
    }

    return null;
  }

  // ==================== 7. SAFE MATH & PERCENTAGE PARSER ====================

  const MATH_FUNCS = {
    sqrt: (a) => Math.sqrt(a),
    abs: (a) => Math.abs(a),
    round: (a) => Math.round(a),
    floor: (a) => Math.floor(a),
    ceil: (a) => Math.ceil(a),
    log: (a) => Math.log(a),
    ln: (a) => Math.log(a),
    log2: (a) => Math.log2(a),
    log10: (a) => Math.log10(a),
    sin: (a) => Math.sin(a),
    cos: (a) => Math.cos(a),
    tan: (a) => Math.tan(a),
    pow: (a, b) => Math.pow(a, b),
    min: (...args) => Math.min(...args),
    max: (...args) => Math.max(...args),
  };

  function tokenizeMath(input) {
    const hasMultiArgFn = /\b(?:pow|min|max)\s*\(/i.test(input);
    const cleaned = hasMultiArgFn
      ? input
      : input.replace(/(\d),(\d)/g, "$1.$2");

    const tokens = [];
    let i = 0;
    while (i < cleaned.length) {
      const ch = cleaned[i];
      if (/\s/.test(ch)) {
        i++;
        continue;
      }
      if (/[0-9.]/.test(ch)) {
        let numStr = "";
        while (i < cleaned.length && /[0-9._]/.test(cleaned[i])) {
          if (cleaned[i] !== "_") numStr += cleaned[i];
          i++;
        }
        const val = Number(numStr);
        if (!Number.isFinite(val)) return null;
        tokens.push({ type: "num", value: val });
        continue;
      }
      if (/[a-zA-Z]/.test(ch)) {
        let id = "";
        while (i < cleaned.length && /[a-zA-Z0-9]/.test(cleaned[i])) {
          id += cleaned[i];
          i++;
        }
        tokens.push({ type: "id", value: id.toLowerCase() });
        continue;
      }
      if (ch === "*" && cleaned[i + 1] === "*") {
        tokens.push({ type: "op", value: "^" });
        i += 2;
        continue;
      }
      if ("+-*/%^(),".includes(ch)) {
        tokens.push({ type: ch === "(" || ch === ")" || ch === "," ? ch : "op", value: ch });
        i++;
        continue;
      }
      return null;
    }
    return tokens;
  }

  function evaluateMathExpression(input) {
    const tokens = tokenizeMath(input);
    if (!tokens || tokens.length === 0) return null;
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    function parseExpr() {
      let left = parseTerm();
      while (peek() && peek().type === "op" && (peek().value === "+" || peek().value === "-")) {
        const op = consume().value;
        const right = parseTerm();
        left = op === "+" ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parsePower();
      while (peek() && peek().type === "op" && (peek().value === "*" || peek().value === "/" || peek().value === "%")) {
        const op = consume().value;
        const right = parsePower();
        if (op === "*") left *= right;
        else if (op === "/") left /= right;
        else left %= right;
      }
      return left;
    }

    function parsePower() {
      let base = parseUnary();
      if (peek() && peek().type === "op" && peek().value === "^") {
        consume();
        const exp = parsePower();
        return Math.pow(base, exp);
      }
      return base;
    }

    function parseUnary() {
      if (peek() && peek().type === "op" && (peek().value === "+" || peek().value === "-")) {
        const op = consume().value;
        const val = parseUnary();
        return op === "-" ? -val : val;
      }
      return parsePrimary();
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) throw new Error(t("Unerwartetes Ende"));

      if (tok.type === "num") {
        consume();
        return tok.value;
      }

      if (tok.type === "id") {
        consume();
        if (tok.value === "pi") return Math.PI;
        if (tok.value === "e") return Math.E;
        const fn = MATH_FUNCS[tok.value];
        if (!fn) throw new Error(t("Unbekannte Funktion: {p0}", { p0: tok.value }));
        if (!peek() || peek().type !== "(") throw new Error(t("Klammer erwartet"));
        consume();
        const args = [];
        if (peek() && peek().type !== ")") {
          args.push(parseExpr());
          while (peek() && peek().type === ",") {
            consume();
            args.push(parseExpr());
          }
        }
        if (!peek() || peek().type !== ")") throw new Error(t("Schließende Klammer fehlt"));
        consume();
        return fn(...args);
      }

      if (tok.type === "(") {
        consume();
        const val = parseExpr();
        if (!peek() || peek().type !== ")") throw new Error(t("Schließende Klammer fehlt"));
        consume();
        return val;
      }

      throw new Error(t("Ungültiger Ausdruck"));
    }

    try {
      const result = parseExpr();
      if (pos !== tokens.length || !Number.isFinite(result)) return null;
      return result;
    } catch {
      return null;
    }
  }

  function tryMathAndPercent(expr) {
    // "19% von 249" / "19% of 249"
    const pctOf = expr.match(/^(-?\d+(?:[.,]\d+)?)\s*%\s*(?:von|of)\s*(-?\d+(?:[.,]\d+)?)$/i);
    if (pctOf) {
      const pct = parseDecimal(pctOf[1]);
      const base = parseDecimal(pctOf[2]);
      const val = (base * pct) / 100;
      const plus = base + val;
      const minus = base - val;
      return {
        category: t("PROZENT"),
        primary: fmtDe(val, 4),
        copyValue: fmtNum(val, 4),
        subtitle: t("{p0}% von {p1}", { p0: fmtDe(pct, 2), p1: fmtDe(base, 2) }),
        details: [
          { label: `+${fmtDe(pct, 2)}%`, value: fmtDe(plus, 2), copy: fmtNum(plus, 2) },
          { label: `−${fmtDe(pct, 2)}%`, value: fmtDe(minus, 2), copy: fmtNum(minus, 2) },
        ],
      };
    }

    // "249 + 19%" or "249 - 15%"
    const pctAddSub = expr.match(/^(-?\d+(?:[.,]\d+)?)\s*([+-])\s*(\d+(?:[.,]\d+)?)\s*%$/);
    if (pctAddSub) {
      const base = parseDecimal(pctAddSub[1]);
      const op = pctAddSub[2];
      const pct = parseDecimal(pctAddSub[3]);
      const delta = (base * pct) / 100;
      const result = op === "+" ? base + delta : base - delta;
      return {
        category: t("PROZENT"),
        primary: fmtDe(result, 4),
        copyValue: fmtNum(result, 4),
        subtitle: `${fmtDe(base, 2)} ${op} ${fmtDe(pct, 2)}% (${op}${fmtDe(delta, 2)})`,
        details: [
          { label: t("Differenz"), value: `${op}${fmtDe(delta, 2)}`, copy: fmtNum(delta, 2) },
        ],
      };
    }

    // Standard math expression
    const val = evaluateMathExpression(expr);
    if (val !== null) {
      const cleanStr = fmtNum(val, 8);
      const displayStr = Number.isInteger(val) && Math.abs(val) < 1e15
        ? val.toLocaleString(I18N.locale())
        : fmtDe(val, 6);
      const details = [];
      if (Number.isInteger(val) && val >= 0 && val <= 0xffffffff) {
        details.push({
          label: "Hex",
          value: `0x${val.toString(16).toUpperCase()}`,
          copy: `0x${val.toString(16).toUpperCase()}`,
        });
        if (val <= 65535) {
          details.push({
            label: t("Binär"),
            value: `0b${val.toString(2)}`,
            copy: `0b${val.toString(2)}`,
          });
        }
      }
      return {
        category: t("RECHNER"),
        primary: displayStr,
        copyValue: cleanStr,
        subtitle: `${expr} = ${cleanStr}`,
        details,
      };
    }

    return null;
  }

  // ==================== PUBLIC EVALUATE ====================

  function evaluate(rawInput) {
    if (!rawInput || !rawInput.trimStart().startsWith("=")) return null;
    const expr = rawInput.trimStart().slice(1).trim();

    if (!expr) {
      return {
        mode: "help",
        category: t("DEV-UTILITIES"),
        items: HELP_ITEMS,
      };
    }

    const res =
      tryGeneratorsAndEncoding(expr) ||
      tryNetworkAndPorts(expr) ||
      tryLinuxBasesAndColors(expr) ||
      tryUnitsAndPower(expr) ||
      tryTimeAndCron(expr) ||
      tryMathAndPercent(expr);

    if (res) {
      return { mode: res.error ? "error" : "result", ...res };
    }

    return {
      mode: "hint",
      category: t("RECHNER"),
      message: t("Ausdruck weiter eintippen… (z. B. 1024*48, 192.168.10.0/24, 64 GiB in GB, chmod 755, pw 24)"),
    };
  }

  return {
    evaluate,
    HELP_ITEMS,
  };
})();
