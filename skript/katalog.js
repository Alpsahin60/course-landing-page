// Suche, Filter und Sortierung. Keine DOM-Zugriffe, damit alles mit
// `node --test` prüfbar bleibt.

import { BEREICHE, ZEITEN } from '../daten/kurse.js';

export const SORTIERUNGEN = ['start', 'preis', 'titel'];
const MAX_SUCHE = 80;

/** «Schweißen», «schweissen» und «SCHWEISSEN» sollen dasselbe finden. */
export function normalisiere(text) {
  return text
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// Wer ohne Umlaute tippt, schreibt «fraesen». Beide Schreibweisen kommen in den Index.
function mitUmschrift(text) {
  const umschrift = text.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue');
  return `${normalisiere(text)} ${normalisiere(umschrift)}`;
}

const indexSpeicher = new WeakMap();

function suchindex(kurs) {
  let index = indexSpeicher.get(kurs);
  if (!index) {
    index = [
      { gewicht: 5, text: mitUmschrift(kurs.titel) },
      { gewicht: 3, text: mitUmschrift([BEREICHE[kurs.bereich].name, ...kurs.stichworte].join(' ')) },
      { gewicht: 2, text: mitUmschrift(`${kurs.kurz} ${kurs.ergebnis}`) },
      { gewicht: 1, text: mitUmschrift([kurs.beschreibung, ...kurs.plan.flatMap((p) => [p.titel, ...p.punkte])].join(' ')) },
    ];
    indexSpeicher.set(kurs, index);
  }
  return index;
}

/**
 * Bewertung eines Kurses für eine Suche: 0 = kein Treffer.
 * Jedes Wort der Suche muss vorkommen. Wortanfänge zählen mehr als Treffer
 * mitten im Wort; die sind erst ab drei Zeichen erlaubt.
 */
export function bewerte(kurs, suche) {
  const woerter = normalisiere(suche).split(' ').filter(Boolean);
  if (!woerter.length) return 1;
  let summe = 0;
  for (const wort of woerter) {
    let best = 0;
    for (const { gewicht, text } of suchindex(kurs)) {
      if (` ${text}`.includes(` ${wort}`)) best = Math.max(best, gewicht * 2);
      else if (wort.length >= 3 && text.includes(wort)) best = Math.max(best, gewicht);
    }
    if (!best) return 0;
    summe += best;
  }
  return summe;
}

const vergleiche = {
  start: (a, b) => a.start.localeCompare(b.start) || a.titel.localeCompare(b.titel, 'de'),
  preis: (a, b) => a.preis - b.preis || a.titel.localeCompare(b.titel, 'de'),
  titel: (a, b) => a.titel.localeCompare(b.titel, 'de'),
};

export function filtere(kurse, { suche = '', bereiche = [], zeiten = [], sortierung = 'start' } = {}) {
  return kurse
    .filter((k) => !bereiche.length || bereiche.includes(k.bereich))
    .filter((k) => !zeiten.length || zeiten.includes(k.zeit))
    .filter((k) => bewerte(k, suche) > 0)
    .sort(vergleiche[sortierung] ?? vergleiche.start);
}

/** Liest den Filterzustand aus der Adresse. Unbekannte Werte fallen weg. */
export function ausAdresse(suchteil) {
  const p = new URLSearchParams(suchteil);
  const sortierung = p.get('sortierung');
  return {
    suche: (p.get('suche') ?? '').trim().slice(0, MAX_SUCHE),
    bereiche: [...new Set(p.getAll('bereich'))].filter((b) => Object.hasOwn(BEREICHE, b)),
    zeiten: [...new Set(p.getAll('zeit'))].filter((z) => Object.hasOwn(ZEITEN, z)),
    sortierung: SORTIERUNGEN.includes(sortierung) ? sortierung : 'start',
  };
}

/** Gegenstück zu ausAdresse; Standardwerte bleiben weg, damit Adressen kurz sind. */
export function alsAdresse({ suche = '', bereiche = [], zeiten = [], sortierung = 'start' }) {
  const p = new URLSearchParams();
  if (suche) p.set('suche', suche);
  bereiche.forEach((b) => p.append('bereich', b));
  zeiten.forEach((z) => p.append('zeit', z));
  if (sortierung !== 'start') p.set('sortierung', sortierung);
  const text = p.toString();
  return text ? `?${text}` : '';
}

export function trefferText(anzahl, gesamt) {
  if (anzahl === 0) return 'Kein Kurs passt zu dieser Auswahl.';
  if (anzahl === gesamt) return `Alle ${gesamt} Kurse`;
  return anzahl === 1 ? `1 von ${gesamt} Kursen` : `${anzahl} von ${gesamt} Kursen`;
}
