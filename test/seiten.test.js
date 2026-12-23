// Hält Daten und handgeschriebenes HTML zusammen und bewacht die Regeln,
// die man beim nächsten Umbau leicht vergisst.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { BEREICHE, KURSE, STANDARDKURS, ZEITEN, findeKurs } from '../daten/kurse.js';
import { datumLang, laufzeitBalken, preisText, tageText } from '../skript/format.js';

const wurzel = new URL('../', import.meta.url);
const lies = (pfad) => readFileSync(new URL(pfad, wurzel), 'utf8');
const SEITEN = ['index.html', 'Kurse.html', 'Kursdetails.html', 'Anmelden.html'];
const WOCHENTAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

test('Kursdaten sind in sich stimmig', () => {
  assert.equal(new Set(KURSE.map((k) => k.slug)).size, KURSE.length);
  assert.ok(findeKurs(STANDARDKURS));
  for (const k of KURSE) {
    assert.match(k.slug, /^[a-z0-9-]+$/);
    assert.ok(Object.hasOwn(BEREICHE, k.bereich) && Object.hasOwn(ZEITEN, k.zeit), k.slug);
    assert.equal(WOCHENTAGE[new Date(`${k.start}T00:00Z`).getUTCDay()], k.tage[0], `${k.slug}: Wochentag des Starts`);
    const [von, bis] = k.uhrzeit.split('–').map((t) => { const [h, m] = t.split(':').map(Number); return h + m / 60; });
    assert.equal(bis - von, k.stunden + (k.pause ?? 0), `${k.slug}: Uhrzeit und Stunden`);
    let naechste = 1;
    for (const p of k.plan) { assert.equal(p.von, naechste, `${k.slug}: Lücke im Plan`); assert.ok(p.bis >= p.von); naechste = p.bis + 1; }
    assert.equal(naechste - 1, k.wochen, `${k.slug}: Plan und Laufzeit`);
    for (const p of k.passtZu) assert.ok(findeKurs(p) && p !== k.slug, `${k.slug} verweist auf ${p}`);
  }
});

test('der Katalog im HTML entspricht den Daten', () => {
  const html = lies('Kurse.html').replaceAll('&amp;', '&');
  const zeilen = [...html.matchAll(/<li data-kurs="([^"]+)" data-bereich="([^"]+)">([\s\S]*?)<\/li>/g)];
  assert.deepEqual(zeilen.map((z) => z[1]).sort(), KURSE.map((k) => k.slug).sort());
  for (const [, slug, bereich, inhalt] of zeilen) {
    const k = findeKurs(slug);
    const { x, breite } = laufzeitBalken(k);
    assert.equal(bereich, k.bereich, slug);
    for (const teil of [k.titel, k.kurz, k.start, `Ab ${datumLang(k.start)}`, `${k.wochen} Wochen`, k.uhrzeit, preisText(k.preis),
      `Kursdetails.html?kurs=${slug}`, `<rect x="${x}" y="5" width="${breite}"`]) {
      assert.ok(inhalt.includes(teil), `${slug}: «${teil}» fehlt in Kurse.html`);
    }
    assert.ok(inhalt.toLowerCase().includes(tageText(k)), `${slug}: Wochentage`);
  }
});

test('die Startseite nennt jeden Kurs mit richtigem Titel und Datum', () => {
  const html = lies('index.html').replaceAll('&amp;', '&');
  for (const k of KURSE) {
    assert.ok(html.includes(`<a href="Kursdetails.html?kurs=${k.slug}">${k.titel}</a> <time datetime="${k.start}">`), k.slug);
  }
});

test('interne Verweise zeigen auf vorhandene Dateien, keiner auf #', () => {
  for (const seite of SEITEN) {
    const html = lies(seite);
    for (const [, ziel] of html.matchAll(/(?:href|src|srcset|action)="([^"]+)"/g)) {
      assert.ok(!/^(https?:)?\/\//.test(ziel), `${seite}: fremde Adresse ${ziel}`);
      assert.notEqual(ziel, '#', seite);
      if (ziel.startsWith('#')) assert.ok(html.includes(`id="${ziel.slice(1)}"`), `${seite}: ${ziel}`);
      else assert.ok(existsSync(new URL(ziel.split(/[?#]/)[0], wurzel)), `${seite}: ${ziel}`);
    }
  }
});

test('strenge CSP auf jeder Seite, nichts Eingebettetes', () => {
  for (const seite of SEITEN) {
    const html = lies(seite);
    const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)?.[1] ?? '';
    assert.match(csp, /default-src 'none'/, seite);
    assert.doesNotMatch(csp, /unsafe|\*|https?:|data:/, seite);
    assert.doesNotMatch(html, /\sstyle="|<style|\son[a-z]+="|<script(?![^>]*\ssrc=)/, seite);
  }
  assert.match(lies('Anmelden.html'), /form-action 'none'/);
});

test('die Anmeldung kennt kein Passwort und keinen Weg nach draussen', () => {
  assert.doesNotMatch(lies('Anmelden.html'), /type="password"|method=|action=/i);
  assert.match(lies('Anmelden.html'), /<fieldset id="felder" class="felder" disabled>/);
  for (const datei of readdirSync(new URL('skript/', wurzel))) {
    const code = lies(`skript/${datei}`).replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(code, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/, datei);
    assert.doesNotMatch(code, /\bfetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie/, datei);
  }
});
