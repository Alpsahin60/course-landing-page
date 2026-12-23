// Der Teufelsknoten aus der Startseiten-Szene als reine Daten.
//
// Sechs Stäbe, je 8 × 2 × 2 Einheiten, zwei pro Raumrichtung. Jeder Stab ist
// durch seine vier Längskanten beschrieben, ein Zeichen pro Einheit:
// '#' = Material, '.' = ausgeklinkt. Reihenfolge der Kanten:
// (quer −, tief −), (quer −, tief +), (quer +, tief −), (quer +, tief +).
//
// Die Stäbe stehen in Montagereihenfolge. `weg` zeigt, in welche Richtung der
// Stab wieder herausgezogen wird; eingesetzt wird er also gegen diese Richtung.

export const LAENGE = 8;

export const STAEBE = [
  { name: 'a', achse: 1, seite: 1, weg: null, bereich: 'gestaltung',
    kanten: ['##..####', '########', '##...###', '###..###'] },
  { name: 'b', achse: 2, seite: 0, weg: [0, 0, -1], bereich: 'it',
    kanten: ['########', '##....##', '########', '##.#..##'] },
  { name: 'c', achse: 0, seite: 0, weg: [0, 1, 0], bereich: 'handwerk',
    kanten: ['########', '##.#..##', '########', '##.#..##'] },
  { name: 'd', achse: 2, seite: 1, weg: [-1, 0, 0], bereich: 'it',
    kanten: ['##....##', '########', '##....##', '###..###'] },
  { name: 'e', achse: 1, seite: 0, weg: [0, 0, 1], bereich: 'gestaltung',
    kanten: ['########', '##....##', '###..###', '##....##'] },
  { name: 'schluessel', achse: 0, seite: 1, weg: [1, 0, 0], bereich: 'handwerk',
    kanten: ['########', '########', '########', '########'] },
];

/** Zellen eines Stabs in seinem eigenen System: x längs, y quer, z tief. */
export function lokaleZellen(stab) {
  const zellen = [];
  stab.kanten.forEach((kante, i) => {
    for (let x = 0; x < LAENGE; x++) {
      if (kante[x] === '#') zellen.push([x - LAENGE / 2, i < 2 ? -1 : 0, i % 2 ? 0 : -1]);
    }
  });
  return zellen;
}

/** Mittelpunkt des eingebauten Stabs, bezogen auf die Mitte des Knotens. */
export function einbauort(stab) {
  const ort = [0, 0, 0];
  ort[(stab.achse + 2) % 3] = stab.seite ? 1 : -1;
  return ort;
}

/** Zellen eines Stabs im zusammengesetzten Knoten. */
export function zellen(stab) {
  const { achse } = stab;
  const ort = einbauort(stab);
  return lokaleZellen(stab).map(([laengs, quer, tief]) => {
    const p = [0, 0, 0];
    p[achse] = laengs;
    p[(achse + 1) % 3] = quer;
    p[(achse + 2) % 3] = tief;
    return p.map((wert, i) => wert + ort[i]);
  });
}

/**
 * Prüft, ob `stab` entlang seiner Einschubrichtung an allen `andere` vorbeikommt.
 * Gibt die erste Kollision zurück oder null.
 */
export function kollisionBeimEinsetzen(stab, andere) {
  const belegt = new Map();
  for (const a of andere) for (const z of zellen(a)) belegt.set(z.join(), a.name);
  for (let schritt = 2 * LAENGE; schritt >= 0; schritt--) {
    for (const z of zellen(stab)) {
      const ort = z.map((wert, i) => wert + schritt * stab.weg[i]).join();
      if (belegt.has(ort)) return { schritt, ort, mit: belegt.get(ort) };
    }
  }
  return null;
}
