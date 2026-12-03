# Sommer 2027 – Wohin?

Die Seite, auf der wir Ideen für den Sommerurlaub 2027 zeigen und die Antworten der Gruppe einsammeln:
<https://florianmusil.github.io/sommer27/>

Neun Ziele zum Durchblättern, dazu ein Formular: Lieblingsziele, mögliche Tage, Dauer, Name.

## Wie sie gebaut ist

Reines HTML, CSS und JavaScript. Kein Framework, kein Build-Schritt, keine Abhängigkeiten.
GitHub Pages liefert den Ordner so aus, wie er hier liegt. Jeder Push auf `main` ist kurz danach live.

| Pfad | Was |
|---|---|
| `index.html` | Grundgerüst und das Formular (auch die Namensliste) |
| `css/style.css` | Das gesamte Aussehen |
| `js/app.js` | Aufbau der Folien, Blättern, Detailansicht, Kalender, Formular, Absenden |
| `js/content.js` | Texte und Fakten der Ziele. **Hier ändert man Inhalte.** |
| `js/bilder.js` | Bildnachweise und Farbtöne. Wird automatisch erzeugt, nicht von Hand ändern. |
| `js/config.js` | Adresse der Seite und des Google-Skripts, das die Antworten annimmt |
| `js/spring.js` | Feder-Physik für die Bewegungen |
| `img/<ziel>/` | Fotos je Ziel in mehreren Größen (WebP) |
| `fonts/` | Schrift Archivo, selbst gehostet (Lizenz in `OFL.txt`) |

## Lokal ansehen

Die Seite lädt JavaScript-Module und braucht deshalb einen kleinen Webserver. Ein Doppelklick auf
`index.html` reicht nicht.

```sh
python -m http.server 8000
```

Dann <http://localhost:8000> öffnen. Zum Testen der Handy-Ansicht die Gerätesimulation des Browsers
verwenden und zusätzlich immer auf einem echten Handy prüfen.

## Veröffentlichen

1. **Versionsstempel erneuern.** `index.html` lädt `css/style.css?v=…` und `js/app.js?v=…`, und
   `app.js` lädt seine Module ebenfalls mit `?v=…`. Diese Nummer muss bei jeder Änderung neu sein,
   sonst zeigen Browser bis zu zehn Minuten lang die alte Fassung. Das erledigt das Skript
   `version_setzen.py` aus unserem Arbeitsordner: `python version_setzen.py <dieser Ordner>`.
   Von Hand geht es auch: überall dieselbe neue Nummer eintragen.
2. Committen und auf `main` pushen.
3. Nach ein bis zwei Minuten die Live-Seite am Handy neu laden und einmal durchblättern.

## Was man wissen sollte

**Blättern.** Die Folien liegen übereinander und werden von `deckPager()` in `js/app.js` bewegt,
nicht vom normalen Scrollen des Browsers. Nur das Formular am Ende scrollt normal. Wer dort etwas
ändert, prüft danach Wischen am Handy sowie Mausrad, Trackpad und Pfeiltasten am Computer:
eine Geste ist genau eine Folie, nichts springt zurück, und Knöpfe reagieren sofort nach dem Wisch.

**Bilder.** Startfolie und Zielfolien verwenden dieselben Dateien (`hero-p-*` für Hochformat,
`hero-l-*` für Querformat). Weil alle Folien übereinander liegen, würde der Browser sonst alle
Bilder gleichzeitig laden. Darum lädt zuerst nur das erste Foto, danach die übrigen der Reihe nach
(`aktiviereBilder()` in `js/app.js`).

**Namen.** Im Formular stehen nur die Namen der Gruppe. Wer dazukommt, wird in `index.html` in die
Liste eingetragen und zusätzlich im Google-Skript (Liste der bekannten Namen), sonst landet die
Antwort dort unter „Prüfen“ statt in der Auswertung.

**Antworten.** Beim Abschicken gehen die Angaben an ein Google-Apps-Skript, das sie in ein privates
Google Sheet schreibt. Das Sheet sehen nur wir zwei. Das Skript selbst liegt nicht in diesem Repo.

**Datenschutz.** Keine Cookies, kein Tracking, keine fremden Schriften oder Skripte. Der Browser
merkt sich Entwurf, Favoriten und die abgeschickte Antwort lokal auf dem Gerät, damit man sie später
ändern kann. Die einzige Verbindung nach außen ist das Abschicken des Formulars. Dabei gehen neben
der Antwort auch die Art des Geräts (zum Beispiel „iPhone · Safari“), eine zufällige Gerätekennung
und die Uhrzeit mit, damit doppelte Einträge und Einträge unter fremdem Namen auffallen. Der Hinweis
auf die Geräteart steht klein beim Formular. Suchmaschinen sollen die Seite nicht aufnehmen
(`noindex`).

## Fotos

Alle Fotos stammen von Wikimedia Commons und stehen unter freien Lizenzen. Urheber und Lizenz jedes
Bildes stehen auf der Seite unter „Fotonachweise“ und in `js/bilder.js`.
