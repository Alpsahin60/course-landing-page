import test from 'node:test';
import assert from 'node:assert/strict';
import { findeKurs } from '../daten/kurse.js';
import { datumLang, datumMitWochentag, gesamtstunden, kursende, kursstatus, preisText, tageText, wochenText } from '../skript/format.js';

test('Preis und Datum', () => {
  assert.equal(preisText(390), 'CHF 390');
  assert.equal(preisText(8250), 'CHF 8’250');
  assert.equal(preisText(1234567), 'CHF 1’234’567');
  assert.equal(datumLang('2027-03-06'), '6. März 2027');
  assert.equal(datumMitWochentag('2027-04-05'), 'Montag, 5. April 2027');
});

test('Kursende zählt den letzten Wochentag mit', () => {
  assert.equal(datumLang(kursende(findeKurs('web-entwicklung'))), '20. August 2027');
  assert.equal(datumLang(kursende(findeKurs('netzwerktechnik'))), '21. April 2027');
  assert.equal(datumLang(kursende(findeKurs('produktfotografie'))), '3. April 2027');
});

test('Umfang, Tage und Wochen', () => {
  assert.equal(gesamtstunden(findeKurs('web-entwicklung')), 400);
  assert.equal(tageText(findeKurs('web-entwicklung')), 'montags bis freitags');
  assert.equal(tageText(findeKurs('linux-server')), 'dienstags und donnerstags');
  assert.equal(wochenText({ von: 3, bis: 3 }), 'Woche 3');
  assert.equal(wochenText({ von: 6, bis: 10 }), 'Woche 6–10');
});

test('Status wechselt am Tag nach dem Start und nach dem Ende', () => {
  const kurs = findeKurs('produktfotografie');
  assert.equal(kursstatus(kurs, new Date(2027, 2, 13, 23, 59)), 'offen');
  assert.equal(kursstatus(kurs, new Date(2027, 2, 14)), 'laeuft');
  assert.equal(kursstatus(kurs, new Date(2027, 3, 3, 12)), 'laeuft');
  assert.equal(kursstatus(kurs, new Date(2027, 3, 4)), 'vorbei');
});
