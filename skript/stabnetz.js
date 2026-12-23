// Baut aus den Zellen eines Stabs ein Dreiecksnetz mit gebrochenen Kanten.
//
// Ein Würfelgitter allein sähe nach Klötzchen aus: echte Kanten fangen Licht.
// Dafür wird der Körper gedanklich um `radius` geschrumpft. Jeder Punkt der
// Oberfläche sucht den nächsten Punkt im geschrumpften Körper und wird von dort
// genau `radius` weit nach aussen gesetzt. Aussenkanten werden so rund,
// Innenkanten der Kerben bleiben scharf, wie nach Säge und Stemmeisen.

const RICHTUNGEN = [
  [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
];
const EPS = 1e-4;

export function stabnetz(zellen, radius = 0.08) {
  const voll = new Set(zellen.map((z) => z.join()));
  const innen = (p) => voll.has(p.map(Math.floor).join());
  const imKern = (p) => {
    const r = radius - EPS;
    for (let i = 0; i < 8; i++) {
      if (!innen([p[0] + (i & 1 ? r : -r), p[1] + (i & 2 ? r : -r), p[2] + (i & 4 ? r : -r)])) return false;
    }
    return true;
  };

  // Nahe der Zellränder feiner unterteilt, dazwischen eine grosse Fläche.
  const teilung = [0, radius * 0.3, radius * 0.65, radius, 1 - radius, 1 - radius * 0.65, 1 - radius * 0.3, 1];
  const n = teilung.length;
  const position = [];
  const normale = [];
  const index = [];

  const setze = (p, flaeche) => {
    const moeglich = p.map((wert) => {
      const ebene = Math.round(wert);
      return Math.abs(wert - ebene) < radius - EPS ? [wert, ebene - radius, ebene + radius] : [wert];
    });
    let best = null;
    let bestWert = Infinity;
    for (const x of moeglich[0]) for (const y of moeglich[1]) for (const z of moeglich[2]) {
      const q = [x, y, z];
      const d = [p[0] - x, p[1] - y, p[2] - z];
      const abstand = Math.hypot(...d);
      if (abstand < EPS || !imKern(q)) continue;
      // Bei Gleichstand gewinnt die Lösung, die zur eigenen Fläche gehört.
      const wert = abstand - 0.01 * (d[0] * flaeche[0] + d[1] * flaeche[1] + d[2] * flaeche[2]) / abstand;
      if (wert < bestWert) { bestWert = wert; best = { q, d, abstand }; }
    }
    for (let i = 0; i < 3; i++) {
      const nrm = best ? best.d[i] / best.abstand : flaeche[i];
      normale.push(nrm);
      position.push(best ? best.q[i] + nrm * radius : p[i]);
    }
  };

  for (const zelle of zellen) {
    for (const f of RICHTUNGEN) {
      if (voll.has(zelle.map((w, i) => w + f[i]).join())) continue;
      const a = f.findIndex((w) => w !== 0);
      const u = (a + 1) % 3;
      const v = (a + 2) % 3;
      const start = position.length / 3;
      for (const tv of teilung) for (const tu of teilung) {
        const p = [0, 0, 0];
        p[a] = zelle[a] + (f[a] > 0 ? 1 : 0);
        p[u] = zelle[u] + tu;
        p[v] = zelle[v] + tv;
        setze(p, f);
      }
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        const k = start + j * n + i;
        if (f[a] > 0) index.push(k, k + 1, k + n, k + 1, k + n + 1, k + n);
        else index.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
      }
    }
  }
  return {
    position: new Float32Array(position),
    normale: new Float32Array(normale),
    index: new Uint32Array(index),
  };
}
