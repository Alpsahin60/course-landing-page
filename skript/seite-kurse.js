// Katalog: filtert die Zeilen, die schon im HTML stehen.
import { KURSE } from '../daten/kurse.js';
import { alsAdresse, ausAdresse, filtere, trefferText } from './katalog.js';

const formular = document.querySelector('#filter');
const liste = document.querySelector('#kursliste');
const anzahl = document.querySelector('#anzahl');
const leer = document.querySelector('#leer');
const zeilen = new Map([...liste.children].map((zeile) => [zeile.dataset.kurs, zeile]));

function lies() {
  const daten = new FormData(formular);
  return ausAdresse(new URLSearchParams(daten).toString());
}

function fuelle(zustand) {
  formular.elements.suche.value = zustand.suche;
  formular.elements.sortierung.value = zustand.sortierung;
  for (const feld of formular.querySelectorAll('input[type=checkbox]')) {
    const gewaehlt = feld.name === 'bereich' ? zustand.bereiche : zustand.zeiten;
    feld.checked = gewaehlt.includes(feld.value);
  }
}

function zeige(zustand) {
  const treffer = filtere(KURSE, zustand);
  const sichtbar = new Set(treffer.map((k) => k.slug));
  // Nur umhängen, wenn sich die Reihenfolge ändert; sonst geht der Fokus verloren.
  const ziel = [...treffer, ...KURSE.filter((k) => !sichtbar.has(k.slug))].map((k) => zeilen.get(k.slug));
  if (ziel.some((zeile, i) => liste.children[i] !== zeile)) liste.append(...ziel);
  for (const [slug, zeile] of zeilen) zeile.hidden = !sichtbar.has(slug);
  anzahl.textContent = trefferText(treffer.length, KURSE.length);
  leer.hidden = treffer.length > 0;
}

function uebernimm() {
  const zustand = lies();
  zeige(zustand);
  history.replaceState(null, '', `${location.pathname}${alsAdresse(zustand)}`);
}

formular.addEventListener('input', uebernimm);
formular.addEventListener('submit', (ereignis) => {
  ereignis.preventDefault();
  uebernimm();
});
document.querySelector('#zuruecksetzen').addEventListener('click', () => {
  fuelle(ausAdresse(''));
  uebernimm();
  formular.elements.suche.focus();
});
window.addEventListener('popstate', () => {
  const zustand = ausAdresse(location.search);
  fuelle(zustand);
  zeige(zustand);
});

const anfang = ausAdresse(location.search);
fuelle(anfang);
zeige(anfang);
