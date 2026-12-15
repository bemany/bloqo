# Bloqo: eigene Notizblöcke mit Logo

Eigene Notizblöcke gestalten, zum Beispiel als Firmengeschenk, und als druckfertiges PDF exportieren: als Einlage für Ringbücher mit [Atoma](https://www.atoma.be)- oder Discbound-System, Spiralblock, abheftgelocht, als Abreißblock oder lose Blätter.

**Live:** https://bloqo.de

![Screenshot](docs/screenshot.png)

## Was die App kann

- **Assistent (`/app/`):** drei Schritte Logo, Block, Fertig mit großer Block-Vorschau (Mockup mit Atoma-Scheiben), Farbschemata aus der Website, Druckanfrage mit Logo und Druck-PDF im Anhang
- **Experten-Editor (`/editor/`):** alle Einstellungen, Seiten einzeln zusammenstellen, alle Bindungen
- **Rezepte:** Klassischer Notizblock, Meeting-Block, To-do-Block, Ideenbuch, Bullet Journal, Wochenplaner, Lernblock, frei
- **Block aus Bausteinen:** z. B. 1 Deckblatt, 12 Monatsseiten, 40 Tagesseiten; jede Lineatur mit eigener Anzahl, Reihenfolge frei
- **Druck und Lochung auf Anfrage:** Preisrechner mit Papierwahl und Mengenrabatt (`public/pricing.js`), Anfrage mit Design-Link
- **Marke von Website:** Adresse eintragen, die App liest Logo, Farben und Schriften aus
- **Formate:** A4, A5, A6, A7, DIN lang, Quadrat 100 × 100 oder eigenes Maß, Hoch- oder Querformat
- **Bindungen:** Atoma und Discbound (Pilzschnitte), Spirale (Wire-O 3:1 und 2:1), Abheftlochung 2- und 4-fach (ISO 838), Abreißblock (verleimt), lose; Bindekante links oder oben, Rückseite gespiegelt
- **Lineatur:** liniert, kariert, Punktraster, To-do, Cornell, Besprechung, blanko
- **Bullet Journal:** Tagesseite mit Zeichen-Legende, Woche, Monat, Habit-Tracker, Future Log
- **Gestaltung:** Logo, Titel, Untertitel, Datumsfeld, Fußzeile, Akzentfarbe, Farbkante, Papierton, Logo als Wasserzeichen
- **Vorlagen:** zwölf Stile zum Übernehmen, Texte und Logo bleiben erhalten
- **Export:**
  - PDF für die Druckerei: Endformat mit Beschnitt und Schnittmarken, TrimBox und BleedBox, echte Schrift, Linien als Vektoren
  - PDF zum Selbstdrucken: mehrere Blätter pro A4-Bogen mit Schnittlinien
  - SVG der aktuellen Seite
  - Messblatt mit Millimeterlineal, um den eigenen Locher auszumessen
- **Teilen:** Link mit dem Design in der Adresse (`/app/#d=...`) oder JSON-Datei
- **Mobil:** Vorschau oben angeheftet, Einstellungen darunter

## MCP-Schnittstelle für KI-Assistenten

Öffentlich, ohne Anmeldung, zustandslos: `https://bloqo.de/mcp` (Streamable HTTP).

| Werkzeug | Zweck |
|---|---|
| `list_presets` | Stilvorlagen auflisten |
| `get_design_options` | alle Felder mit Standardwerten und erlaubten Werten |
| `extract_brand` | Logo-Kandidaten, Farben und Schriften einer Website |
| `create_design` | geprüftes Design aus Rezept, Vorlage und Änderungen, mit Link zur App und JSON |
| `price_quote` | Richtpreis für Druck und Lochung auf Anfrage |
| `render_preview` | Vorder- oder Rückseite eines Bausteins als SVG |

Claude Code: `claude mcp add --transport http bloqo https://bloqo.de/mcp`
Claude (Web, App): Einstellungen, Konnektoren, eigenen Konnektor mit dieser Adresse hinzufügen.

## Datenschutz

Es gibt keinen Server, kein Konto und keine Datenbank. Die App ist eine statische Seite ohne Abhängigkeiten und ohne Tracking.
Der Zwischenstand liegt nur im Browser (localStorage). Gesichert und weitergegeben wird ein Design als JSON-Datei oder als Link.

Drei kleine Cloudflare Pages Functions arbeiten ohne Speicher: `/api/brand` liest eine öffentliche Website aus, `/api/image` reicht ein Logo-Bild durch (der Browser darf fremde Seiten nicht direkt lesen), `/mcp` ist die MCP-Schnittstelle. Private Adressen und Nicht-Standard-Ports werden abgelehnt, SVG-Logos werden von Skripten befreit.

## Löcher

Löcher und Leimrand werden **nicht gedruckt**. Die App hält an der Bindekante einen Lochrand frei und blendet die Löcher nur in der Vorschau ein. Gelocht wird nach dem Druck mit dem Atoma Locher an der Anschlagschiene.

Atoma veröffentlicht keine Lochmaße. Die Startwerte (11 Löcher bei A4, 8 bei A5, 25,4 mm Abstand) sind Schätzwerte. Genauer geht es so: Messblatt drucken, lochen, nachmessen und die Werte unter „Löcher“ eintragen.

## Lokal starten

```bash
python3 -m http.server 8765 -d public
```

Dann http://localhost:8765 öffnen. Es gibt keinen Build-Schritt. Für die Functions (`/api/*`, `/mcp`) lokal `npx wrangler pages dev public` verwenden.

## Aufbau

| Datei | Inhalt |
|---|---|
| `public/index.html`, `public/landing.css` | Landingpage |
| `public/app/index.html`, `public/wizard.js`, `public/wizard.css` | Assistent |
| `public/editor/index.html`, `public/app.js`, `public/app.css` | Experten-Editor |
| `public/brandkit.js`, `public/exporter.js` | Marke im Browser (Logo-Auswertung, Farbschemata) und PDF-Export |
| `public/engine.js` | Layout-Kern (Formate, Vorlagen, Prüfung, Szene, SVG, Teilen-Link), genutzt von App und MCP |
| `public/pricing.js`, `public/landing.js` | Preisrechner und Preistabelle (alle Annahmen zentral anpassbar) |
| `public/pdf.js` | kleiner PDF-Schreiber ohne Abhängigkeiten |
| `public/_headers` | Sicherheits-Header |
| `functions/mcp.js` | MCP-Server |
| `functions/api/brand.js`, `functions/api/image.js`, `lib/brand.js` | Marken-Erkennung und Bild-Durchreichung |

## Mitmachen

Ideen, Fehler und Lochmaße bitte als [Issue](https://github.com/bemany/bloqo/issues). Pull Requests sind willkommen: Es gibt keinen Build, keine Abhängigkeiten, nur HTML und JavaScript. Neue Lineaturen entstehen in `public/engine.js` (`buildScene` und `PRESETS`).

## Deployment

Cloudflare Pages ist direkt mit diesem GitHub-Repository verbunden. Jeder Push auf `main` veröffentlicht den Inhalt von `public/` und die Functions aus `functions/` im Projekt [bloqo](https://bloqo.pages.dev). Der Build-Befehl bleibt leer.

Atoma ist eine Marke von Atoma NV. Dieses Projekt ist unabhängig und steht in keiner Verbindung zu Atoma.
