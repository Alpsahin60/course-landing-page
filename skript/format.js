// Datum, Preis und Laufzeit. Gerechnet wird in UTC: ein Kurstag ist ein
// Kalendertag und soll in keiner Zeitzone verrutschen.

const TAG_MS = 86_400_000;
const WOCHENTAGE = { Mo: 'montags', Di: 'dienstags', Mi: 'mittwochs', Do: 'donnerstags', Fr: 'freitags', Sa: 'samstags', So: 'sonntags' };
const FOLGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

const langesDatum = new Intl.DateTimeFormat('de-AT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const wochentag = new Intl.DateTimeFormat('de-AT', { weekday: 'long', timeZone: 'UTC' });

export function alsDatum(iso) {
  return new Date(`${iso}T00:00:00Z`);
}

export function datumLang(datum) {
  const d = typeof datum === 'string' ? alsDatum(datum) : datum;
  // Österreichisch «Jänner» ist gewollt, daher de-AT.
  return langesDatum.format(d);
}

export function datumMitWochentag(iso) {
  return `${wochentag.format(alsDatum(iso))}, ${datumLang(iso)}`;
}

/** Letzter Kurstag, ohne verschobene Feiertage. */
export function kursende(kurs) {
  const tage = kurs.tage.map((t) => FOLGE.indexOf(t));
  const letzterInWoche = Math.max(...tage) - tage[0];
  return new Date(alsDatum(kurs.start).getTime() + ((kurs.wochen - 1) * 7 + letzterInWoche) * TAG_MS);
}

export function gesamtstunden(kurs) {
  return kurs.wochen * kurs.tage.length * kurs.stunden;
}

export function preisText(betrag) {
  const tausend = String(Math.trunc(betrag)).replace(/\B(?=(\d{3})+$)/g, '’');
  return `CHF ${tausend}`;
}

export function tageText(kurs) {
  if (kurs.tage.join() === 'Mo,Di,Mi,Do,Fr') return 'montags bis freitags';
  return kurs.tage.map((t) => WOCHENTAGE[t]).join(' und ');
}

export function wochenText(abschnitt) {
  return abschnitt.von === abschnitt.bis ? `Woche ${abschnitt.von}` : `Woche ${abschnitt.von}–${abschnitt.bis}`;
}

/** 'offen' bis einschliesslich Starttag, 'laeuft' bis zum Ende, danach 'vorbei'. */
export function kursstatus(kurs, heute) {
  const tag = Date.UTC(heute.getFullYear(), heute.getMonth(), heute.getDate());
  if (tag <= alsDatum(kurs.start).getTime()) return 'offen';
  return tag <= kursende(kurs).getTime() ? 'laeuft' : 'vorbei';
}

// Zeitleiste im Katalog: Februar bis August 2027, eine Einheit je Tag.
export const LEISTE_START = '2027-02-01';
export const LEISTE_TAGE = 212;

export function laufzeitBalken(kurs) {
  const null_ = alsDatum(LEISTE_START).getTime();
  const x = (alsDatum(kurs.start).getTime() - null_) / TAG_MS;
  const breite = (kursende(kurs).getTime() - alsDatum(kurs.start).getTime()) / TAG_MS + 1;
  return { x, breite };
}
