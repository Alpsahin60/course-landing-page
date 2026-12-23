import test from 'node:test';
import assert from 'node:assert/strict';
import { LAENGE, STAEBE, kollisionBeimEinsetzen, lokaleZellen, zellen } from '../skript/knoten.js';
import { stabnetz } from '../skript/stabnetz.js';

test('kein Raum ist doppelt belegt und der Kern ist lückenlos', () => {
  const alle = STAEBE.flatMap((s) => zellen(s).map((z) => z.join()));
  assert.equal(new Set(alle).size, alle.length);
  // Umriss aller sechs vollen Stäbe zusammen: jede dieser Zellen gehört jemandem.
  const umriss = new Set(STAEBE.flatMap((s) => zellen({ ...s, kanten: Array(4).fill('#'.repeat(LAENGE)) }).map((z) => z.join())));
  assert.equal(alle.length, umriss.size);
});

test('jeder Stab lässt sich in der gezeigten Reihenfolge und Richtung einschieben', () => {
  STAEBE.forEach((stab, i) => {
    if (i > 0) assert.equal(kollisionBeimEinsetzen(stab, STAEBE.slice(0, i)), null, stab.name);
  });
});

test('der Schlüssel ist unversehrt und kommt nicht zu früh', () => {
  const schluessel = STAEBE.at(-1);
  assert.ok(schluessel.kanten.every((k) => k === '#'.repeat(LAENGE)));
  // Liegt er schon drin, passt der vorletzte Stab nicht mehr hinein.
  assert.notEqual(kollisionBeimEinsetzen(STAEBE[4], [...STAEBE.slice(0, 4), schluessel]), null);
});

test('jeder Stab ist ein zusammenhängendes Stück', () => {
  for (const stab of STAEBE) {
    const offen = new Set(lokaleZellen(stab).map((z) => z.join()));
    const stapel = [[...offen][0]];
    offen.delete(stapel[0]);
    while (stapel.length) {
      const [x, y, z] = stapel.pop().split(',').map(Number);
      for (const n of [[x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z], [x, y, z + 1], [x, y, z - 1]]) {
        if (offen.delete(n.join())) stapel.push(n.join());
      }
    }
    assert.equal(offen.size, 0, stab.name);
  }
});

test('das Netz bleibt im Körper, hat Einheitsnormalen und die richtige Grösse', () => {
  for (const stab of STAEBE) {
    const { position, normale, index } = stabnetz(lokaleZellen(stab), 0.08);
    assert.equal(position.length, normale.length);
    assert.ok(index.every((i) => i < position.length / 3));
    for (let i = 0; i < position.length; i += 3) {
      assert.ok(Math.abs(position[i]) <= LAENGE / 2 + 1e-5);
      assert.ok(Math.abs(position[i + 1]) <= 1 + 1e-5 && Math.abs(position[i + 2]) <= 1 + 1e-5);
      assert.ok(Math.abs(Math.hypot(normale[i], normale[i + 1], normale[i + 2]) - 1) < 1e-4);
    }
  }
});
