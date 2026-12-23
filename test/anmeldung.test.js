import test from 'node:test';
import assert from 'node:assert/strict';
import { bereinige, pruefe } from '../skript/anmeldung.js';

const SLUGS = ['typografie', 'marketing'];
const gut = {
  kurs: 'typografie', vorname: 'Mira', nachname: "O'Dowd-Öztürk", email: 'mira@beispiel.at', telefon: '', vorkenntnisse: 'keine', nachricht: '',
};
const fehlerBei = (aenderung) => Object.keys(pruefe({ ...gut, ...aenderung }, SLUGS));

test('vollständige Angaben gehen durch', () => {
  assert.deepEqual(pruefe(gut, SLUGS), {});
  assert.deepEqual(fehlerBei({ telefon: '+43 (0)660 000-0000' }), []);
  assert.deepEqual(fehlerBei({ vorname: ' Đorđe ', nachname: 'van der Berg' }), []);
});

test('leeres Formular nennt genau die Pflichtfelder', () => {
  assert.deepEqual(Object.keys(pruefe({}, SLUGS)).sort(), ['email', 'kurs', 'nachname', 'vorkenntnisse', 'vorname']);
});

test('einzelne Regeln', () => {
  assert.deepEqual(fehlerBei({ kurs: 'gibt-es-nicht' }), ['kurs']);
  assert.deepEqual(fehlerBei({ vorname: '   ' }), ['vorname']);
  assert.deepEqual(fehlerBei({ vorname: '<b>x</b>' }), ['vorname']);
  assert.deepEqual(fehlerBei({ nachname: 'x'.repeat(61) }), ['nachname']);
  for (const email of ['mira', 'mira@', '@beispiel.at', 'mira@beispiel', 'mi ra@beispiel.at', 'a@b..at']) assert.deepEqual(fehlerBei({ email }), ['email'], email);
  for (const telefon of ['12345', 'anrufen', '+'.repeat(9), '1'.repeat(16)]) assert.deepEqual(fehlerBei({ telefon }), ['telefon'], telefon);
  assert.deepEqual(fehlerBei({ vorkenntnisse: 'toString' }), ['vorkenntnisse']);
  assert.deepEqual(fehlerBei({ nachricht: 'x'.repeat(501) }), ['nachricht']);
});

test('Leerraum wird bereinigt, Absätze in der Nachricht bleiben', () => {
  const a = bereinige({ vorname: '  Anna   Lena ', nachricht: ' eins\r\nzwei ' });
  assert.equal(a.vorname, 'Anna Lena');
  assert.equal(a.nachricht, 'eins\nzwei');
  assert.equal(a.kurs, '');
});
