# h4nn3sul · Persönlicher Schreibtisch

Ein schneller, ruhiger, werbefreier Arbeitsplatz für den Browser – als statische Website ohne Build-Schritt, ohne Konto und ohne Tracking. Alle persönlichen Daten bleiben lokal im Browser (`localStorage`).

**Live:** https://h4nn3sul.github.io/web-h4nn3sul/

## Seiten

| Seite | Datei | Inhalt |
| --- | --- | --- |
| **Start** | `index.html` | Begrüßung, Uhrzeit & Datum, Schnellaufgaben, Notizblock, Fokus-Timer, Wetter, Weltuhren, Befehlssuche |
| **Nachrichten** | `news.html` | Tages-Briefing aus frei wählbaren Quellen, Themenfilter, Lesezeichen, eigener Briefing-Prompt für KI-Assistenten |
| **Märkte** | `markets.html` | TradingView-Chart (lazy), CoinGecko-Watchlist (11 Coins + EUR/USD, 5-Min-Cache), Fear & Greed Index |
| **Mathe-Labor** | `math.html` | 10 Werkzeuge: Funktionsplotter, CAS (nerdamer), Taschenrechner, Polynom-Untersuchung, Synthetische Division, Binomialverteilung, Vektoren, Matrizen, Statistik, Quadratische Funktionen |
| **Chemie-Labor** | `chemistry.html` | Molmasse & Zusammensetzung, Stöchiometrie, Reaktionsgleichungen ausgleichen (exakt, rational), Ansatz-/Ertragsrechnung, pH-Werte, Gasgesetze, Verdünnung, interaktives Periodensystem (118 Elemente) |
| **Tools** | `ops.html` | Aufgaben, Fokus-Timer mit Statistik, Notizen mit Markdown-Vorschau, Lernkarten, Wetter, Weltuhren, Countdowns, Gewohnheiten, Rechner, Einheiten, Textanalyse, Einstellungen, Backup, Sprachbefehle, Diagnose |

## Technik

- **Kein Framework, kein Build:** klassisches HTML, CSS und JavaScript (deferred, gemeinsamer Namespace `HS`). Läuft auch direkt per `file://` (außer Service Worker & Wetter).
- **Designsystem:** `assets/css/app.css` mit Tokens, 5 Akzentfarben (Ember, Ocean, Forest, Violet, Ink), Hell/Dunkel/System, Typografie (Instrument Serif, Manrope, DM Mono – selbst gehostet in `assets/fonts/`).
- **Seitenspezifische Styles:** `assets/css/pages.css`.
- **Skripte:** `assets/js/core.js` (Storage, Migration, Timer, Wetter, Befehlspalette, Toasts, Icons, Dialoge) und je Seite ein eigenes Skript.
- **Befehlspalette:** `Strg/⌘ + K` (oder `?`) – seitenübergreifende Navigation, Theme-Wechsel und Seitenbefehle.
- **Tastenkürzel:** `t` Theme, `?` Übersicht, `Esc` schließen; im Lernen-Tab `Leertaste` umdrehen, `←` nochmal, `→` gewusst.
- **PWA / Offline:** `manifest.webmanifest` + `sw.js` (App-Shell-Cache, Network-First für Seiten, Stale-While-Revalidate für Assets).
- **Barrierefreiheit:** semantisches HTML, Skip-Link, Fokusringe, `aria-live`, Tastaturbedienung, `prefers-reduced-motion`.
- **SEO:** Canonical, Open Graph, Twitter Cards, JSON-LD, `sitemap.xml`, `robots.txt`, eigene `404.html`.

## Lokal starten

```powershell
python -m http.server 8765
# http://localhost:8765
```

## Speicher & Backup

Einstellungen und Daten liegen unter `hs:*` im `localStorage` (z. B. `hs:tasks`, `hs:notes`, `hs:deck`, `hs:habits`, `hs:clocks`, `hs:settings`). Alte Schlüssel (`h4nn3sul.*`) werden beim ersten Laden automatisch migriert. Unter **Tools → System** lassen sich alle Daten als JSON exportieren und wieder importieren (zusammenführen oder ersetzen).

## Deployment

GitHub Pages baut direkt vom Branch `main` (Verzeichnis `/`). Ein Push auf `main` genügt – kein Build nötig. Nach Änderungen an der App-Shell in `sw.js` die `VERSION` erhöhen.

## Externe Dienste (nur bei Nutzung, ohne Anmeldung)

- Wetter: [Open-Meteo](https://open-meteo.com/) (Geocoding + Forecast)
- Krypto/Kurse: CoinGecko, Fear & Greed: alternative.me
- Chart: TradingView (iframe, nur auf der Märkte-Seite geladen)
- Symbolisches Rechnen: nerdamer (nur im Mathe-Labor geladen)

## Struktur

```
.
├── index.html / news.html / markets.html / math.html / chemistry.html / ops.html
├── 404.html
├── favicon.svg · manifest.webmanifest · sw.js
├── robots.txt · sitemap.xml
└── assets/
    ├── css/   app.css · pages.css
    ├── js/    core.js · home.js · news.js · markets.js · math.js · chemistry.js · elements.js · ops.js
    ├── fonts/ (selbst gehostete WOFF2)
    └── img/   icon-192.png · icon-512.png · apple-touch-icon.png · og-image.png
```
