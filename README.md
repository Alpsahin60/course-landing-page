# Zapfen & Zeile

Kurskatalog und Anmeldung für einen erfundenen Weiterbildungsanbieter mit Kursen in Handwerk, IT und Gestaltung. Statisches HTML, CSS und JavaScript, ohne Build-Schritt, lauffähig auf GitHub Pages.

![Startseite mit der Werkbank-Szene](docs/startseite.webp)

Der Anbieter, die Kurse, Termine und Preise sind frei erfunden. Die Anmeldung ist eine Demo: Sie prüft Eingaben im Browser, zeigt eine Zusammenfassung und verwirft danach alles.

## Starten

ES-Module laden nicht über `file://`, daher braucht es einen kleinen Webserver:

```sh
python3 -m http.server 8000
```

Dann <http://localhost:8000> öffnen. Für GitHub Pages reicht der Ordner so, wie er ist.

## Seiten

| Adresse | Inhalt |
| --- | --- |
| `index.html` | Einführung mit 3D-Szene, Suche, Programmübersicht |
| `Kurse.html` | Alle Kurse mit Suche, Filter, Sortierung und Zeitleiste. Der Zustand steht in der Adresse, etwa `?bereich=it&zeit=abend` |
| `Kursdetails.html?kurs=…` | Ein Kurs mit Wochenplan. Ohne Angabe erscheint der Web-Kurs, unbekannte Kurse bekommen eine Hinweisseite mit Vorschlägen |
| `Anmelden.html?kurs=…` | Formular in drei Schritten: ausfüllen, prüfen, fertig |

![Katalog, gefiltert nach Handwerk](docs/katalog.webp)

## Aufbau

```
daten/kurse.js       alle Kurse, einzige Quelle für Texte und Termine
skript/katalog.js    Suche, Filter, Sortierung, Adresse    (ohne DOM)
skript/anmeldung.js  Prüfregeln des Formulars              (ohne DOM)
skript/format.js     Datum, Preis, Kursende                (ohne DOM)
skript/knoten.js     Form und Montagereihenfolge der Stäbe (ohne DOM)
skript/stabnetz.js   Dreiecksnetz mit gebrochenen Kanten   (ohne DOM)
skript/werkstoffe.js Holz, Aluminium, Lack als Shader
skript/szene.js      Licht, Kamera, Bewegung, Rendern
skript/seite-*.js    verbinden die Logik mit je einer Seite
skript/frueh.js      entscheidet vor dem ersten Bild über Szene oder Standbild
stil/                ein Grundstil und je Seite eine Datei
vendor/three/        three.js 0.185.1, unverändert aus dem npm-Paket
schrift/             Besley und Schibsted Grotesk, lokal
```

Der Katalog steht vollständig im HTML und funktioniert deshalb auch ohne JavaScript, nur eben ohne Filter. Der Preis dafür ist eine zweite Stelle, die gepflegt werden muss. `npm test` vergleicht beide und nennt die Zeile, die nicht mehr passt.

## Die Szene

![Vier Momente der Szene](docs/szene.webp)

Auf der Werkbank liegt ein Teufelsknoten: sechs gekerbte Stäbe, die ohne Leim halten. Je zwei stehen für einen Kursbereich. Beim Scrollen gehen sie an ihren Platz, während die Sonne weiterwandert. Der letzte Stab hat keine Kerbe und passt nur, wenn alle anderen sitzen.

**Der Knoten ist echt.** Die Stäbe sind so gekerbt, dass sie sich in genau dieser Reihenfolge und Richtung einschieben lassen, ohne sich zu durchdringen. Ein Test fährt jede Bewegung nach.

**Kein Modell, keine Textur.** Die Körper entstehen aus Zeichenketten in `knoten.js`. Maserung und Schliff werden aus der Position im Werkstück berechnet, darum laufen Jahrringe über Kanten und in Kerben hinein.

**Licht durch Mitteln.** Während der Bewegung wird ein Bild pro Frame gerechnet. Steht alles still, werden 48 Bilder mit leicht versetzter Sonne, versetztem Himmelslicht und versetzter Linse gemittelt. So entstehen weiche Schatten und Schärfentiefe ohne zusätzliche Effektbibliothek. Danach stoppt das Rendern, bis wieder jemand scrollt oder den Zeiger bewegt.

**Rücksicht auf Gerät und Mensch.**

- Seite zuerst: three.js wird erst nach dem `load`-Ereignis geholt. Bis dahin steht dort ein Standbild aus derselben Szene.
- Ohne JavaScript, ohne WebGL, bei `prefers-reduced-motion`, im Datensparmodus oder bei reiner Software-Grafik bleibt es beim Standbild, und die vier Texte stehen normal untereinander.
- Ausserhalb des Sichtfelds und im verborgenen Tab wird nicht gerendert.
- Die Pixeldichte ist auf 1,75 und rund 2,4 Megapixel begrenzt und sinkt weiter, wenn es ruckelt.

Zum Ausprobieren: `index.html?szene=aus` zeigt die ruhige Fassung, `?szene=an` erzwingt die Szene auch bei Software-Grafik.

## Sicherheit und Datenschutz

- Content-Security-Policy per `<meta>`: nur eigene Dateien, kein `unsafe-inline`. Auf der Anmeldeseite zusätzlich `form-action 'none'`.
- Keine Anfragen an fremde Server, keine Cookies, kein Browserspeicher.
- Werte aus Formularen und Adressen landen nur als Text im Dokument, nie als HTML.
- Das Formular ist im HTML gesperrt und wird erst vom Skript freigegeben. Ohne JavaScript kann also nichts abgeschickt werden.
- `frame-ancestors` wirkt in einem `<meta>`-Tag nicht. Wer die Seite selbst hostet, sollte es als HTTP-Header setzen.

## Tests

```sh
npm test
```

Braucht Node.js ab Version 20 und keine Installation. Geprüft werden Suche und Filter, die Regeln des Formulars, Datumsrechnung, die Stimmigkeit der Kursdaten, der Abgleich von HTML und Daten, Verweise, die CSP und die Mechanik des Knotens.

## Lizenz

Code unter [MIT](LICENSE). three.js steht unter MIT ([Lizenz](vendor/three/LICENSE)), die Schriften unter der SIL Open Font License 1.1 ([Besley](schrift/LICENSE-Besley.txt), [Schibsted Grotesk](schrift/LICENSE-Schibsted-Grotesk.txt)).
