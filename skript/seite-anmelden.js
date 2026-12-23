// Anmeldung als Demo: Eingaben prüfen, zusammenfassen, verwerfen.
// Es gibt hier absichtlich kein fetch, kein localStorage und kein action-Ziel.
import { BEREICHE, KURSE, findeKurs } from '../daten/kurse.js';
import { VORKENNTNISSE, bereinige, pruefe } from './anmeldung.js';
import { datumMitWochentag, kursstatus, preisText, tageText } from './format.js';
import { el } from './dom.js';

const formular = document.querySelector('#anmeldung');
const huelle = document.querySelector('#felder');
const schrittEingabe = document.querySelector('#schritt-eingabe');
const schrittPruefen = document.querySelector('#schritt-pruefen');
const schrittFertig = document.querySelector('#schritt-fertig');
const kursinfo = document.querySelector('#kursinfo');
const uebersicht = document.querySelector('#uebersicht');
const fehlerliste = document.querySelector('#fehlerliste');
const slugs = KURSE.map((k) => k.slug);
const FELDER = ['kurs', 'vorname', 'nachname', 'email', 'telefon', 'vorkenntnisse', 'nachricht'];
const beruehrt = new Set();

// Kursliste füllen, nach Bereich gruppiert
for (const [schluessel, bereich] of Object.entries(BEREICHE)) {
  formular.elements.kurs.append(el('optgroup', { label: bereich.name },
    ...KURSE.filter((k) => k.bereich === schluessel).map((k) => el('option', { value: k.slug }, k.titel))));
}
const vorauswahl = findeKurs(new URLSearchParams(location.search).get('kurs'));
if (vorauswahl) formular.elements.kurs.value = vorauswahl.slug;
zeigeKursinfo();
huelle.disabled = false;

function lies() {
  return Object.fromEntries(new FormData(formular));
}

function ersterFeldknoten(name) {
  const feld = formular.elements[name];
  return feld instanceof RadioNodeList ? feld[0] : feld;
}

function zeigeFehler(name, meldung) {
  const ausgabe = document.querySelector(`#fehler-${name}`);
  ausgabe.textContent = meldung ?? '';
  ausgabe.hidden = !meldung;
  const feld = formular.elements[name];
  const knoten = feld instanceof RadioNodeList ? [feld[0].closest('fieldset')] : [feld];
  for (const k of knoten) {
    if (meldung) k.setAttribute('aria-invalid', 'true');
    else k.removeAttribute('aria-invalid');
  }
}

function zeigeKursinfo() {
  const kurs = findeKurs(formular.elements.kurs.value);
  kursinfo.replaceChildren();
  if (!kurs) return;
  kursinfo.append(`Start am ${datumMitWochentag(kurs.start)}, ${tageText(kurs)} ${kurs.uhrzeit} Uhr, ${preisText(kurs.preis)}.`);
  if (kursstatus(kurs, new Date()) !== 'offen') kursinfo.append(' Dieser Durchgang hat bereits begonnen.');
}

function wechsle(sichtbar) {
  for (const teil of [schrittEingabe, schrittPruefen, schrittFertig]) teil.hidden = teil !== sichtbar;
  const titel = sichtbar.querySelector('h2');
  titel.focus();
  titel.scrollIntoView({ block: 'nearest' });
}

// Gemeldet wird erst beim Verlassen eines Feldes, zurückgenommen sofort.
formular.addEventListener('focusout', ({ target }) => {
  if (!FELDER.includes(target.name) || (!target.value && !beruehrt.has(target.name))) return;
  if (target.type === 'radio') return;
  beruehrt.add(target.name);
  zeigeFehler(target.name, pruefe(lies(), slugs)[target.name]);
});
formular.addEventListener('input', ({ target }) => {
  if (target.name === 'kurs') zeigeKursinfo();
  const ausgabe = document.querySelector(`#fehler-${target.name}`);
  if (ausgabe && !ausgabe.hidden) zeigeFehler(target.name, pruefe(lies(), slugs)[target.name]);
});

formular.addEventListener('submit', (ereignis) => {
  ereignis.preventDefault();
  const fehler = pruefe(lies(), slugs);
  FELDER.forEach((name) => { beruehrt.add(name); zeigeFehler(name, fehler[name]); });
  const namen = FELDER.filter((name) => fehler[name]);
  fehlerliste.hidden = namen.length === 0;
  if (namen.length) {
    fehlerliste.querySelector('ul').replaceChildren(...namen.map((name) => {
      const link = el('a', { href: `#${ersterFeldknoten(name).id}` }, fehler[name]);
      link.addEventListener('click', (e) => { e.preventDefault(); ersterFeldknoten(name).focus(); });
      return el('li', {}, link);
    }));
    fehlerliste.querySelector('h3').textContent = namen.length === 1 ? 'Eine Angabe fehlt noch oder passt nicht' : `${namen.length} Angaben fehlen noch oder passen nicht`;
    fehlerliste.focus();
    return;
  }
  zeigeUebersicht(bereinige(lies()));
  wechsle(schrittPruefen);
});

function zeigeUebersicht(a) {
  const kurs = findeKurs(a.kurs);
  const zeilen = [
    ['Kurs', kurs.titel],
    ['Start', `${datumMitWochentag(kurs.start)}, ${kurs.uhrzeit} Uhr`],
    ['Preis', preisText(kurs.preis)],
    ['Name', `${a.vorname} ${a.nachname}`],
    ['E-Mail', a.email],
    ['Telefon', a.telefon || 'keine Angabe'],
    ['Vorkenntnisse', VORKENNTNISSE[a.vorkenntnisse]],
    ['Nachricht', a.nachricht || 'keine'],
  ];
  uebersicht.replaceChildren(...zeilen.map(([name, wert]) => el('div', {}, el('dt', {}, name), el('dd', {}, wert))));
}

document.querySelector('#aendern').addEventListener('click', () => wechsle(schrittEingabe));
document.querySelector('#abschliessen').addEventListener('click', () => {
  formular.reset();
  beruehrt.clear();
  uebersicht.replaceChildren();
  wechsle(schrittFertig);
});
document.querySelector('#nochmal').addEventListener('click', () => {
  zeigeKursinfo();
  wechsle(schrittEingabe);
});
