# Atoma Notizblatt Designer

Statische Web-App zum Gestalten von Notizblättern für das Atoma Ringsystem (Firmengeschenke).
Kein Server, keine Datenbank: Zwischenstand im localStorage des Browsers, Sicherung per JSON-Download und Import.

- Formate A4, A5, A6, A7, eigenes Maß; Lochung links oder oben, Rückseite gespiegelt
- Lineatur: liniert, kariert, Punktraster, To-do, Cornell, Besprechung, blanko
- Kopf mit Logo, Titel, Datumsfeld; Fußzeile; Farbkante, Papierton, Logo als Wasserzeichen
- Export: PDF für Druckerei (Beschnitt, Schnittmarken, TrimBox/BleedBox, Vektor), PDF zum Selbstdrucken (mehrere Blatt pro A4), SVG, Messblatt zum Kalibrieren des Lochers
- Löcher werden nur in der Vorschau gezeigt, gelocht wird nach dem Druck mit dem Atoma Locher

Lochmaße: Atoma veröffentlicht keine. Startwerte 25,4 mm Abstand, Anzahl automatisch (A4 11, A5 8). Mit dem Messblatt nachmessen.

## Lokal
    python3 -m http.server 8765 -d public

## Deploy (Cloudflare Pages)
    npx wrangler pages deploy public --project-name atoma-notiz
Domain: atoma.bemany.tech als Custom Domain des Pages-Projekts.
