# Atoma Notizblatt Designer

Eigene Notizblätter für das [Atoma](https://www.atoma.be) Ringsystem gestalten, zum Beispiel als Firmengeschenk, und als druckfertiges PDF exportieren.

**Live:** https://atoma.bemany.tech

![Screenshot](docs/screenshot.png)

## Was die App kann

- **Formate:** A4, A5, A6, A7 oder eigenes Maß, Hoch- oder Querformat
- **Lochung:** links oder oben; die Rückseite wird gespiegelt, damit die Löcher dort rechts liegen
- **Lineatur:** liniert, kariert, Punktraster, To-do mit Kästchen, Cornell, Besprechung, blanko
- **Gestaltung:** Logo, Titel, Untertitel, Datumsfeld, Fußzeile, Akzentfarbe, Farbkante, Papierton, Logo als Wasserzeichen
- **Vorlagen:** sieben Stile zum Übernehmen, Texte und Logo bleiben erhalten
- **Export:**
  - PDF für die Druckerei: Endformat mit Beschnitt und Schnittmarken, TrimBox und BleedBox, echte Schrift, Linien als Vektoren
  - PDF zum Selbstdrucken: mehrere Blätter pro A4-Bogen mit Schnittlinien
  - SVG der aktuellen Seite
  - Messblatt mit Millimeterlineal, um den eigenen Locher auszumessen

## Datenschutz

Es gibt keinen Server, kein Konto und keine Datenbank. Die App ist eine statische Seite ohne Abhängigkeiten und ohne Tracking.
Der Zwischenstand liegt nur im Browser (localStorage). Gesichert und weitergegeben wird ein Design als JSON-Datei über Download und Import.

## Löcher

Die Löcher werden **nicht gedruckt**. Die App hält an der Bindekante einen Lochrand frei und blendet die Löcher nur in der Vorschau ein. Gelocht wird nach dem Druck mit dem Atoma Locher an der Anschlagschiene.

Atoma veröffentlicht keine Lochmaße. Die Startwerte (11 Löcher bei A4, 8 bei A5, 25,4 mm Abstand) sind Schätzwerte. Genauer geht es so: Messblatt drucken, lochen, nachmessen und die Werte unter „Löcher“ eintragen.

## Lokal starten

```bash
python3 -m http.server 8765 -d public
```

Dann http://localhost:8765 öffnen. Es gibt keinen Build-Schritt.

## Aufbau

| Datei | Inhalt |
|---|---|
| `public/index.html` | Oberfläche |
| `public/app.js` | Zustand, Layout, Vorschau (SVG), Exporte |
| `public/pdf.js` | kleiner PDF-Schreiber ohne Abhängigkeiten (Standardschriften, Vektoren, Bilder mit Transparenz) |
| `public/app.css` | Gestaltung |
| `public/_headers` | Sicherheits-Header für Cloudflare Pages |

## Deployment

Jeder Push auf `main` wird über GitHub Actions auf Cloudflare Pages (Projekt `atoma-notiz`) veröffentlicht. Dafür braucht das Repo die Secrets `CLOUDFLARE_API_TOKEN` (Recht: Cloudflare Pages bearbeiten) und `CLOUDFLARE_ACCOUNT_ID`.

Atoma ist eine Marke von Atoma NV. Dieses Projekt ist unabhängig und steht in keiner Verbindung zu Atoma.
