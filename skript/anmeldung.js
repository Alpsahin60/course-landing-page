// Prüfregeln der Anmeldung. Rückgabe ist je Feld eine Meldung oder nichts.

export const VORKENNTNISSE = {
  keine: 'Noch keine',
  etwas: 'Etwas ausprobiert',
  beruf: 'Arbeite damit',
};

const NAME = /^[\p{L}][\p{L}\p{M}'’. -]*$/u;
// Absichtlich grosszügig: Text, @, Domain mit Punkt. Alles Weitere klärt nur eine echte Mail.
const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export function bereinige(roh) {
  const text = (wert) => String(wert ?? '').replace(/\s+/g, ' ').trim();
  return {
    kurs: text(roh.kurs),
    vorname: text(roh.vorname),
    nachname: text(roh.nachname),
    email: text(roh.email),
    telefon: text(roh.telefon),
    vorkenntnisse: text(roh.vorkenntnisse),
    nachricht: String(roh.nachricht ?? '').replace(/\r\n/g, '\n').trim(),
  };
}

export function pruefe(angaben, kursSlugs) {
  const a = bereinige(angaben);
  const fehler = {};

  if (!a.kurs) fehler.kurs = 'Wählen Sie einen Kurs aus.';
  else if (!kursSlugs.includes(a.kurs)) fehler.kurs = 'Diesen Kurs gibt es nicht. Wählen Sie einen aus der Liste.';

  for (const [feld, wort] of [['vorname', 'Vornamen'], ['nachname', 'Nachnamen']]) {
    if (!a[feld]) fehler[feld] = `Geben Sie Ihren ${wort} ein.`;
    else if (a[feld].length > 60) fehler[feld] = 'Höchstens 60 Zeichen.';
    else if (!NAME.test(a[feld])) fehler[feld] = 'Bitte nur Buchstaben, Bindestrich, Punkt und Apostroph.';
  }

  if (!a.email) fehler.email = 'Geben Sie eine E-Mail-Adresse ein.';
  else if (a.email.length > 254 || !EMAIL.test(a.email)) fehler.email = 'Die Adresse braucht ein @ und eine Domain, zum Beispiel name@beispiel.at.';

  if (a.telefon) {
    const ziffern = a.telefon.replace(/\D/g, '');
    if (!/^\+?[\d\s()/-]+$/.test(a.telefon) || ziffern.length < 6 || ziffern.length > 15) {
      fehler.telefon = 'Bitte 6 bis 15 Ziffern, zum Beispiel +43 660 0000000. Das Feld darf auch leer bleiben.';
    }
  }

  if (!Object.hasOwn(VORKENNTNISSE, a.vorkenntnisse)) fehler.vorkenntnisse = 'Geben Sie Ihre Vorkenntnisse an.';
  if (a.nachricht.length > 500) fehler.nachricht = `Höchstens 500 Zeichen, es sind ${a.nachricht.length}.`;

  return fehler;
}
