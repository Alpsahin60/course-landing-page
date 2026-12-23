import test from 'node:test';
import assert from 'node:assert/strict';
import { KURSE } from '../daten/kurse.js';
import { alsAdresse, ausAdresse, bewerte, filtere, normalisiere, trefferText } from '../skript/katalog.js';

const slugs = (zustand) => filtere(KURSE, zustand).map((k) => k.slug);

test('Umlaute, ß und Grossschreibung spielen keine Rolle', () => {
  assert.equal(normalisiere('  Schweißen & FRÄSEN '), 'schweissen frasen');
  for (const suche of ['Schweißen', 'schweissen', 'SCHWEISSEN']) assert.deepEqual(slugs({ suche }), ['wig-schweissen'], suche);
  for (const suche of ['fräsen', 'fraesen', 'frasen']) assert.ok(slugs({ suche }).includes('cnc-fraesen'), suche);
});

test('Berufsbezeichnungen aus der ersten Fassung führen zum passenden Kurs', () => {
  const erwartet = {
    Softwareentwicklerin: 'web-entwicklung', Netzwerkadministratorin: 'netzwerktechnik', Serveradministratorin: 'linux-server',
    Projektmanagerin: 'projektleitung', Prozessmanagerin: 'prozesse', Marketingmanagerin: 'marketing',
  };
  for (const [suche, slug] of Object.entries(erwartet)) assert.ok(slugs({ suche }).includes(slug), suche);
});

test('alle Wörter müssen vorkommen, kurze nur am Wortanfang', () => {
  assert.deepEqual(slugs({ suche: 'react schweissen' }), []);
  assert.ok(slugs({ suche: 'react datenbank' }).includes('web-entwicklung'));
  assert.equal(bewerte(KURSE[0], 'zz'), 0);
  const cnc = KURSE.find((k) => k.slug === 'cnc-fraesen');
  assert.ok(bewerte(cnc, 'cnc') > bewerte(cnc, 'Bügelmessschraube'));
});

test('Sonderzeichen in der Suche sind harmlos', () => {
  for (const suche of ['.*', '(', '<script>', '\\', '%']) assert.doesNotThrow(() => slugs({ suche }));
  assert.equal(slugs({ suche: '***' }).length, KURSE.length);
});

test('Filter wirken innerhalb einer Gruppe als Oder, zwischen Gruppen als Und', () => {
  const treffer = filtere(KURSE, { bereiche: ['it', 'handwerk'], zeiten: ['wochenende'] });
  assert.deepEqual(treffer.map((k) => k.slug), ['cnc-fraesen']);
});

test('Sortierung verändert die Quelle nicht', () => {
  const vorher = KURSE.map((k) => k.slug);
  const preise = filtere(KURSE, { sortierung: 'preis' }).map((k) => k.preis);
  assert.deepEqual(preise, [...preise].sort((a, b) => a - b));
  assert.deepEqual(KURSE.map((k) => k.slug), vorher);
});

test('Adresse und Zustand lassen sich ineinander umrechnen', () => {
  const zustand = { suche: 'holz & metall', bereiche: ['handwerk', 'it'], zeiten: ['abend'], sortierung: 'preis' };
  assert.deepEqual(ausAdresse(alsAdresse(zustand)), zustand);
  assert.equal(alsAdresse(ausAdresse('')), '');
});

test('fremde Werte in der Adresse werden verworfen', () => {
  const z = ausAdresse('?bereich=__proto__&bereich=it&bereich=it&zeit=nie&sortierung=constructor');
  assert.deepEqual(z, { suche: '', bereiche: ['it'], zeiten: [], sortierung: 'start' });
  assert.equal(ausAdresse(`?suche=${'a'.repeat(500)}`).suche.length, 80);
});

test('Trefferzahl in Worten', () => {
  assert.equal(trefferText(12, 12), 'Alle 12 Kurse');
  assert.equal(trefferText(1, 12), '1 von 12 Kursen');
  assert.match(trefferText(0, 12), /Kein Kurs/);
});
