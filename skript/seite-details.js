// Detailseite: setzt den Kurs aus ?kurs=… ein.
import { BEREICHE, KURSE, STANDARDKURS, findeKurs } from '../daten/kurse.js';
import { bewerte } from './katalog.js';
import {
  datumLang, datumMitWochentag, gesamtstunden, kursende, kursstatus, preisText, tageText, wochenText,
} from './format.js';
import { el, kursadresse } from './dom.js';

const ziel = document.querySelector('#kurs');
const slug = new URLSearchParams(location.search).get('kurs');
// Ohne Angabe zeigt die Seite wie bisher den Web-Kurs.
const kurs = findeKurs(slug === null ? STANDARDKURS : slug);

ziel.replaceChildren(...(kurs ? kursansicht(kurs) : unbekannt(slug)));
document.title = `${kurs ? kurs.titel : 'Kurs nicht gefunden'} | Zapfen & Zeile`;

function fakt(name, ...werte) {
  return el('div', {}, el('dt', {}, name), ...werte.map((w) => el('dd', {}, w)));
}

function punkte(eintraege) {
  return el('ul', {}, ...eintraege.map((e) => el('li', {}, e)));
}

function abschnitt(id, titel, ...inhalt) {
  return el('section', { 'aria-labelledby': id, class: `abschnitt abschnitt-${id}` }, el('h2', { id }, titel), ...inhalt);
}

function hinweis(status) {
  if (status === 'laeuft') return 'Dieser Durchgang läuft bereits. Der nächste Termin steht noch nicht fest.';
  if (status === 'vorbei') return 'Dieser Durchgang ist abgeschlossen. Der nächste Termin steht noch nicht fest.';
  return null;
}

function kursansicht(k) {
  const bereich = BEREICHE[k.bereich];
  const text = hinweis(kursstatus(k, new Date()));

  const kopf = el('header', { class: 'kurskopf' },
    el('nav', { 'aria-label': 'Pfad', class: 'pfad' },
      el('a', { href: 'Kurse.html' }, 'Kurse'), el('span', { 'aria-hidden': 'true' }, '/'),
      el('a', { href: `Kurse.html?bereich=${k.bereich}` }, bereich.name)),
    el('h1', {}, k.titel),
    el('p', { class: 'einleitung' }, k.kurz));

  const eckdaten = el('aside', { class: 'eckdaten', 'aria-label': 'Eckdaten' },
    el('img', { src: `bild/stoff-${k.bereich}.webp`, width: 960, height: 600, alt: '' }),
    el('dl', {},
      fakt('Start', datumMitWochentag(k.start)),
      fakt('Dauer', `${k.wochen} Wochen, voraussichtlich bis ${datumLang(kursende(k))}`),
      fakt('Zeiten', `${tageText(k)}, ${k.uhrzeit} Uhr`),
      fakt('Umfang', `${String(gesamtstunden(k)).replace('.', ',')} Stunden${k.pause ? ', ohne Mittagspause' : ''}`),
      fakt('Gruppe', `höchstens ${k.plaetze} Personen`),
      fakt('Preis', preisText(k.preis))),
    text
      ? el('p', { class: 'durchgang' }, text)
      : el('a', { class: 'knopf', href: `Anmelden.html?kurs=${encodeURIComponent(k.slug)}` }, 'Für diesen Kurs anmelden'));

  const plan = el('ol', { class: 'plan' }, ...k.plan.map((p) => el('li', {},
    el('p', { class: 'plan-woche' }, wochenText(p)),
    el('div', {}, el('h3', {}, p.titel), punkte(p.punkte)))));

  const inhalt = el('div', { class: 'kursinhalt' },
    abschnitt('worum', 'Worum es geht', el('p', {}, k.beschreibung)),
    abschnitt('plan', 'Der Plan', plan),
    abschnitt('ergebnis', 'Was am Ende auf dem Tisch liegt', el('p', {}, k.ergebnis)),
    abschnitt('mitbringen', 'Was Sie mitbringen', punkte(k.voraussetzungen)),
    abschnitt('passt', 'Passt gut dazu', el('ul', { class: 'verwandt' },
      ...k.passtZu.map(findeKurs).map((v) => el('li', { 'data-bereich': v.bereich },
        el('a', { href: kursadresse(v.slug) }, v.titel), el('p', {}, v.kurz))))));

  return [kopf, eckdaten, inhalt];
}

function unbekannt(gesucht) {
  // Vielleicht steckt im Tippfehler noch ein brauchbares Wort.
  const woerter = gesucht.slice(0, 80).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2);
  const aehnlich = KURSE
    .map((k) => ({ k, wert: Math.max(0, ...woerter.map((w) => bewerte(k, w))) }))
    .filter((e) => e.wert > 0)
    .sort((a, b) => b.wert - a.wert)
    .slice(0, 3);

  return [el('div', { class: 'unbekannt' },
    el('h1', {}, 'Diesen Kurs gibt es hier nicht'),
    el('p', { class: 'einleitung' }, 'Die Adresse enthält einen Kurs, der nicht im Programm steht. Vielleicht wurde er umbenannt oder der Link ist unvollständig.'),
    aehnlich.length
      ? el('div', {}, el('h2', {}, 'Meinten Sie einen davon?'),
        el('ul', { class: 'verwandt' }, ...aehnlich.map(({ k }) => el('li', { 'data-bereich': k.bereich },
          el('a', { href: kursadresse(k.slug) }, k.titel), el('p', {}, k.kurz)))))
      : null,
    el('a', { class: 'knopf', href: 'Kurse.html' }, 'Alle Kurse ansehen'))];
}
