# Semester Null – Studienfächer zum Anhören

Kostenlose Web-App: Pro Studienfach eine Podcast-Folge (ca. 15 Min.), gesprochen von drei KI-Stimmen im Gespräch,
plus **Studien-O-Mat**: 24 Aussagen zu Studieninhalten, Ergebnis wie beim Wahl-O-Mat.
Fertige Folgen: Psychologie, BWL, Informatik, Medizin.

## Online stellen (GitHub Pages)
1. Neues Repository anlegen, z. B. `SemesterNull`.
2. **Den Inhalt dieses Ordners** hochladen (index.html muss direkt im Repository liegen, nicht in einem Unterordner).
3. Settings → Pages → „Deploy from branch“ → `main` und `/ (root)`.
4. Nach 1–2 Minuten erreichbar unter `https://klaasbrelage.github.io/SemesterNull/`.

## Wie die Stimmen funktionieren
Die Folge ist als fertige Audiodatei vertont (`episodes/<fach>.mp3`, ca. 15 Min.), mit drei KI-Stimmen
(Piper: Kerstin = Lena, Thorsten = Jonas, Ramona = Mira). `episodes/psychologie-audio.js` enthält die Startzeit jeder Zeile,
damit der Mitlese-Text mitläuft. Läuft auf jedem Gerät gleich, auch bei gesperrtem Bildschirm.
Fehlt die Audiodatei bei einer Folge, liest die App das Skript mit den Gerätestimmen vor (Web Speech API).

## Neue Folge hinzufügen
1. Datei `episodes/<fach>.js` nach dem Muster von `episodes/psychologie.js` anlegen (optional: MP3 + `<fach>-audio.js` wie bei Psychologie).
2. In `index.html` eine Zeile `<script src="episodes/<fach>.js"></script>` vor `app.js` einfügen.
3. In `faecher.js` beim Fach `ready: true` setzen.
4. Im Studien-O-Mat (`omat.js`) hat jedes Fach schon Positionen – bei neuen Fächern dort eine Zeile ergänzen.
5. In `sw.js` die Datei zur Liste hinzufügen und die Versionsnummer (`semesternull-v1` → `v2`) erhöhen.

## Hinweis
Inhalte beruhen auf Modulhandbüchern, Zulassungsdaten und offiziellen Stellen (Quellen in der App unter jeder Folge).
Zahlen zu NC, Gehalt und Regeln ändern sich jährlich. „Mira“ ist eine KI-Figur.
