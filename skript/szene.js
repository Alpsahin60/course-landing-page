// Die Werkbank: sechs Stäbe werden beim Scrollen zu einem Teufelsknoten.
//
// Zwei Betriebsarten:
//   Bewegung  – ein Bild pro Frame, eine Schattenprobe je Licht.
//   Ruhe      – über einige Dutzend Frames werden Bilder gemittelt, in denen
//               Sonne, Himmelslicht und Linse minimal versetzt sind. Daraus
//               entstehen weiche Schatten, Verschattung in den Fugen und
//               Schärfentiefe. Danach wird gar nicht mehr gerendert.

import * as THREE from '../vendor/three/three.module.min.js';
import { STAEBE, einbauort, lokaleZellen } from './knoten.js';
import { stabnetz } from './stabnetz.js';
import { holz, aluminium, lack, linoleum, putz, schlicht } from './werkstoffe.js';

const MITTE = new THREE.Vector3(0, 4, 0);
const RUHE_PROBEN = 48;
const MAX_PIXEL = 2_400_000;

const { smoothstep, lerp, clamp, degToRad } = THREE.MathUtils;
const weich = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// ---------------------------------------------------------------- Aufstellung

// Wo die vier losen Stäbe liegen, bevor sie an der Reihe sind. Gedacht vom
// ersten Kamerablick aus: `rechts` und `vorne` sind Abstände zum Knoten auf der
// Tischplatte. rolle: Vierteldrehungen um die Längsachse, damit man die Kerben sieht.
const ABLAGE = {
  quer: {
    c: { rechts: -10.4, vorne: 2.4, drehung: 18, rolle: 3 },
    d: { rechts: -6.8, vorne: 7.6, drehung: 37, rolle: 0 },
    e: { rechts: 1.6, vorne: 9.2, drehung: 23, rolle: 2 },
    schluessel: { rechts: 7.5, vorne: 4.6, drehung: 74, rolle: 0 },
  },
  hoch: {
    c: { rechts: -2.5, vorne: 5.6, drehung: 25, rolle: 3 },
    d: { rechts: -2, vorne: 10.6, drehung: 34, rolle: 0 },
    e: { rechts: -1.4, vorne: 15.4, drehung: 26, rolle: 2 },
    schluessel: { rechts: 5, vorne: 9, drehung: 97, rolle: 0 },
  },
};
const ERSTER_BLICK = degToRad(30);

function ablageort({ rechts, vorne }) {
  const c = Math.cos(ERSTER_BLICK); const s = Math.sin(ERSTER_BLICK);
  return new THREE.Vector3(rechts * c + vorne * s, 1, vorne * c - rechts * s);
}

const ACHSE_111 = new THREE.Vector3(1, 1, 1).normalize();
const OBEN = new THREE.Vector3(0, 1, 0);

function einbaudrehung(achse) {
  return new THREE.Quaternion().setFromAxisAngle(ACHSE_111, (achse * 2 * Math.PI) / 3);
}

function ablagedrehung({ drehung, rolle }) {
  const gier = new THREE.Quaternion().setFromAxisAngle(OBEN, degToRad(drehung));
  const roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (rolle * Math.PI) / 2);
  return gier.multiply(roll);
}

// -------------------------------------------------------------------- Aufbau

function baueStab(stab, material) {
  const netz = stabnetz(lokaleZellen(stab), stab.bereich === 'it' ? 0.055 : 0.085);
  const geometrie = new THREE.BufferGeometry();
  geometrie.setAttribute('position', new THREE.BufferAttribute(netz.position, 3));
  geometrie.setAttribute('normal', new THREE.BufferAttribute(netz.normale, 3));
  geometrie.setIndex(new THREE.BufferAttribute(netz.index, 1));
  geometrie.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometrie, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function quader(b, h, t, material, ort) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), material);
  mesh.position.set(...ort);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function baueAnschlagwinkel() {
  const gruppe = new THREE.Group();
  const stahl = schlicht({ color: 0xb9bdbd, metalness: 1, roughness: 0.34 });
  const messing = schlicht({ color: 0xc79a4b, metalness: 1, roughness: 0.3 });
  gruppe.add(quader(9.5, 0.12, 1.5, stahl, [4.4, 0.45, 0]));
  gruppe.add(quader(1.5, 0.9, 6.4, holz({ hell: 0x7a4a2c, dunkel: 0x432312, samen: 5 }), [0, 0.45, 1.9]));
  gruppe.add(quader(0.14, 0.92, 6.4, messing, [0.78, 0.45, 1.9]));
  for (const z of [0.2, 2.6, 4.4]) {
    const niet = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.94, 20), messing);
    niet.position.set(-0.1, 0.45, z);
    niet.receiveShadow = true;
    gruppe.add(niet);
  }
  return gruppe;
}

function baueBleistift() {
  const gruppe = new THREE.Group();
  const teil = (oben, unten, laenge, material, y, ecken = 6) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(oben, unten, laenge, ecken, 1), material);
    m.position.y = y;
    m.castShadow = m.receiveShadow = true;
    gruppe.add(m);
  };
  teil(0.27, 0.27, 6.4, schlicht({ color: 0x9e2b25, roughness: 0.42 }), 0);
  teil(0.08, 0.262, 0.95, schlicht({ color: 0xd8b483, roughness: 0.8 }), 3.67, 24);
  teil(0.005, 0.08, 0.3, schlicht({ color: 0x26282a, roughness: 0.5 }), 4.29, 24);
  gruppe.rotation.z = Math.PI / 2;
  const liegend = new THREE.Group();
  liegend.add(gruppe);
  return liegend;
}

// Fensterrahmen ausserhalb des Bildes. Er ist nie zu sehen, nur sein Schatten.
function baueFenster() {
  const gruppe = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const teil = (b, h, x, y) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b, h), material);
    m.position.set(x, y, 0);
    m.castShadow = true;
    gruppe.add(m);
  };
  const B = 36; const H = 20; const RAND = 60;
  teil(RAND, 2 * RAND + H, -(B + RAND) / 2, 0);
  teil(RAND, 2 * RAND + H, (B + RAND) / 2, 0);
  teil(B, RAND, 0, (H + RAND) / 2);
  teil(B, RAND, 0, -(H + RAND) / 2);
  for (const x of [-B / 4, 0, B / 4]) teil(0.9, H, x, 0);
  teil(B, 0.9, 0, 3.4);
  return gruppe;
}

// Was sich in Metall und Lack spiegelt: ein heller Raum mit einem Fenster.
function baueUmgebung(renderer) {
  const raum = new THREE.Scene();
  const flaeche = (b, h, farbe, staerke, ort) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(b, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(farbe).multiplyScalar(staerke), side: THREE.DoubleSide }),
    );
    m.position.set(...ort);
    m.lookAt(0, 0, 0);
    raum.add(m);
  };
  const huelle = new THREE.Mesh(
    new THREE.BoxGeometry(40, 24, 40),
    new THREE.MeshBasicMaterial({ color: 0x9a9c98, side: THREE.BackSide }),
  );
  raum.add(huelle);
  flaeche(9, 13, 0xfff4e0, 9, [-17, 4, 8]);
  flaeche(9, 13, 0xf4f6ff, 5, [-9, 4, 18]);
  flaeche(26, 26, 0xffffff, 1.5, [0, 11.5, 0]);
  flaeche(7, 16, 0xffffff, 2.6, [18, 2, 9]);
  flaeche(40, 40, 0x4a504b, 1, [0, -11.8, 0]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ziel = pmrem.fromScene(raum, 0.02);
  pmrem.dispose();
  raum.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return ziel.texture;
}

// ------------------------------------------------------------------ Mittelung

const VOLLBILD_VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

function vollbild(fragment, uniforms) {
  return new THREE.ShaderMaterial({
    vertexShader: VOLLBILD_VERTEX, fragmentShader: fragment, uniforms, depthTest: false, depthWrite: false,
  });
}

/** Folge mit gleichmässiger Verteilung in [0,1), Basis 2, 3, 5, … (Halton). */
function halton(i, basis) {
  let f = 1; let r = 0;
  for (let n = i; n > 0; n = Math.floor(n / basis)) { f /= basis; r += f * (n % basis); }
  return r;
}

// ----------------------------------------------------------------------- Szene

export function starteSzene(leinwand, { beiErstemBild } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas: leinwand, antialias: false, powerPreference: 'default' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;

  const szene = new THREE.Scene();
  szene.environment = baueUmgebung(renderer);
  szene.environmentIntensity = 0.62;

  // Raum: leicht gegen den Knoten gedreht, damit Wand und Tischkante ruhig liegen.
  const raum = new THREE.Group();
  raum.rotation.y = degToRad(20);
  szene.add(raum);
  const wand = new THREE.Mesh(new THREE.PlaneGeometry(160, 90), putz({ farbe: 0xb4c2b0 }));
  wand.position.set(0, 20, -15);
  wand.receiveShadow = true;
  raum.add(wand);
  const platte = new THREE.Mesh(new THREE.BoxGeometry(160, 1, 60), linoleum({ farbe: 0x3f5549 }));
  platte.position.set(0, -0.5, 15);
  platte.receiveShadow = true;
  raum.add(platte);
  raum.add(quader(160, 0.9, 0.5, holz({ hell: 0xd2b48a, dunkel: 0xa98455, samen: 9 }), [0, 0.45, -14.75]));

  const winkel = baueAnschlagwinkel();
  raum.add(winkel);
  const bleistift = baueBleistift();
  raum.add(bleistift);

  // Stäbe. Metall lebt von der Spiegelung und bekommt sie deshalb stärker.
  const spiegelung = { envMap: szene.environment, envMapIntensity: 1.25 };
  const material = {
    a: lack({ farbe: 0x1d35a6, samen: 1 }),
    b: aluminium({ samen: 2, ...spiegelung }),
    c: holz({ hell: 0xd6c2a2, dunkel: 0xa6835a, samen: 3 }),
    d: aluminium({ samen: 4, ...spiegelung }),
    e: lack({ farbe: 0x1d35a6, samen: 6 }),
    schluessel: holz({ hell: 0xd2bc9a, dunkel: 0xa17c54, samen: 7 }),
  };
  const teile = STAEBE.map((stab) => {
    const mesh = baueStab(stab, material[stab.name]);
    const ziel = new THREE.Vector3(...einbauort(stab)).add(MITTE);
    const drehung = einbaudrehung(stab.achse);
    mesh.position.copy(ziel);
    mesh.quaternion.copy(drehung);
    szene.add(mesh);
    return { stab, mesh, ziel, drehung, weg: stab.weg && new THREE.Vector3(...stab.weg) };
  });
  const beweglich = teile.slice(2);

  // Licht
  const sonne = new THREE.DirectionalLight(0xffe6c4, 5.2);
  sonne.castShadow = true;
  sonne.shadow.mapSize.set(3072, 2048);
  Object.assign(sonne.shadow.camera, { left: -50, right: 50, top: 30, bottom: -30, near: 20, far: 130 });
  sonne.shadow.bias = -0.0006;
  sonne.shadow.normalBias = 0.03;
  sonne.shadow.radius = 2.5;
  const fenster = baueFenster();
  const himmel = new THREE.DirectionalLight(0xdfe8f4, 1.75);
  himmel.castShadow = true;
  himmel.shadow.mapSize.set(1024, 1024);
  Object.assign(himmel.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 70 });
  himmel.shadow.bias = -0.001;
  himmel.shadow.normalBias = 0.06;
  himmel.shadow.radius = 9;
  szene.add(sonne, sonne.target, himmel, himmel.target, fenster);
  sonne.target.position.set(3, 3, 0);
  himmel.target.position.copy(MITTE);

  const kamera = new THREE.PerspectiveCamera(22, 1, 5, 140);

  // Zustand
  const zeiger = { x: 0, y: 0, zielX: 0, zielY: 0 };
  let fortschritt = 0; let zielFortschritt = 0;
  let anfahrt = 0;
  let breite = 1; let hoehe = 1; let hochformat = false;
  let probe = 0; let maxProben = RUHE_PROBEN;
  let sichtbar = true; let rahmen = 0; let letzteZeit = 0; let verloren = false;
  let guete = 1; let langsam = 0;
  let ersterRahmen = true;
  let ausschnitt = { x: 0, y: 0, anteil: 1 };

  // Zwischenbilder
  const optionen = { type: THREE.HalfFloatType, depthBuffer: true, samples: 4 };
  const einzel = new THREE.WebGLRenderTarget(1, 1, optionen);
  let summeA = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  let summeB = summeA.clone();
  const buehne = new THREE.Scene();
  const flachkamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const flaeche = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  flaeche.frustumCulled = false;
  buehne.add(flaeche);
  const mischen = vollbild(
    'uniform sampler2D alt; uniform sampler2D neu; uniform float anteil; varying vec2 vUv; void main() { gl_FragColor = mix(texture2D(alt, vUv), min(texture2D(neu, vUv), vec4(24.0)), anteil); }',
    { alt: { value: null }, neu: { value: null }, anteil: { value: 1 } },
  );
  mischen.toneMapped = false;
  const ausgeben = vollbild(`
    uniform sampler2D bild; varying vec2 vUv;
    float rauschen(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    void main() {
      gl_FragColor = vec4(texture2D(bild, vUv).rgb, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (rauschen(gl_FragCoord.xy) - 0.5) / 255.0;
    }`, { bild: { value: null } });

  function zeichneFlaeche(mat, ziel) {
    flaeche.material = mat;
    renderer.setRenderTarget(ziel);
    renderer.render(buehne, flachkamera);
  }

  // ------------------------------------------------------------- Bewegungen

  function stelleStaebe(p) {
    const ablage = hochformat ? ABLAGE.hoch : ABLAGE.quer;
    beweglich.forEach((teil, i) => {
      const lage = ablage[teil.stab.name];
      // Jeder Stab bekommt ein Viertel des Weges, mit etwas Ruhe an den Rändern.
      const t = clamp((p * 4 - i - 0.08) / 0.82, 0, 1);
      const start = ablageort(lage);
      const eingang = teil.ziel.clone().addScaledVector(teil.weg, 9.2);
      const flug = weich(clamp(t / 0.56, 0, 1));
      const schub = weich(clamp((t - 0.5) / 0.5, 0, 1));
      const { mesh } = teil;
      mesh.position.lerpVectors(start, eingang, flug);
      mesh.position.y += Math.sin(Math.PI * flug) * 3.2;
      mesh.position.addScaledVector(teil.weg, -9.2 * schub);
      mesh.quaternion.slerpQuaternions(ablagedrehung(lage), teil.drehung, smoothstep(flug, 0.12, 0.96));
    });
  }

  const sonnenrichtung = new THREE.Vector3();
  function stelleLicht(p, i) {
    // Während des Scrollens wandert die Sonne: vom flachen Morgen in den Vormittag.
    const azimut = degToRad(lerp(-58, -30, p));
    const hoehenwinkel = degToRad(lerp(27, 36, p));
    sonnenrichtung.set(
      Math.sin(azimut) * Math.cos(hoehenwinkel), Math.sin(hoehenwinkel), Math.cos(azimut) * Math.cos(hoehenwinkel),
    );
    fenster.position.copy(sonne.target.position).addScaledVector(sonnenrichtung, 48);
    fenster.lookAt(sonne.target.position);
    const entfernung = 80;
    sonne.position.copy(sonne.target.position).addScaledVector(sonnenrichtung, entfernung);
    if (i > 0) {
      const r = Math.sqrt(halton(i, 2)) * 0.011 * entfernung;
      const w = halton(i, 3) * 2 * Math.PI;
      sonne.position.x += Math.cos(w) * r;
      sonne.position.y += Math.sin(w) * r * 0.8;
      sonne.position.z += Math.sin(w) * r * 0.6;
    }
    if (i > 0) {
      const u = halton(i, 5); const w = halton(i, 7) * 2 * Math.PI; const r = Math.sqrt(u);
      himmel.position.set(Math.cos(w) * r - 0.15, Math.sqrt(1 - u) + 0.12, Math.sin(w) * r + 0.3);
    } else himmel.position.set(-0.3, 1, 0.55);
    himmel.position.normalize().multiplyScalar(32).add(himmel.target.position);
  }

  const blick = new THREE.Vector3(); const rechts = new THREE.Vector3(); const hoch = new THREE.Vector3();
  function stelleKamera(p, i) {
    const einstieg = 1 - weich(clamp(anfahrt, 0, 1));
    const az = degToRad(lerp(lerp(30, 12, smoothstep(p, 0, 0.55)), 40, smoothstep(p, 0.55, 1)) + zeiger.x * 3 + einstieg * 5);
    const el = degToRad((hochformat ? lerp(25, 24, p) : lerp(14.5, 21, p)) + zeiger.y * 1.6);
    const bildhoehe = (hochformat ? lerp(32, 25, smoothstep(p, 0.02, 0.2)) : lerp(20.5, 14, smoothstep(p, 0, 1))) + einstieg * 1.2;
    const abstand = bildhoehe / (2 * Math.tan(degToRad(kamera.fov / 2)));
    blick.set(0, lerp(4, 4, p), 0);
    kamera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(abstand).add(blick);
    kamera.up.copy(OBEN);
    kamera.lookAt(blick);
    let jx = 0; let jy = 0;
    if (i > 0) {
      // Linse: die Kamera wandert auf einer kleinen Scheibe, der Knoten bleibt scharf.
      kamera.updateMatrixWorld();
      rechts.setFromMatrixColumn(kamera.matrixWorld, 0);
      hoch.setFromMatrixColumn(kamera.matrixWorld, 1);
      const r = Math.sqrt(halton(i, 11)) * 0.34; const w = halton(i, 13) * 2 * Math.PI;
      kamera.position.addScaledVector(rechts, Math.cos(w) * r).addScaledVector(hoch, Math.sin(w) * r);
      kamera.lookAt(blick);
      jx = halton(i, 2) - 0.5; jy = halton(i, 3) - 0.5;
    }
    // Bildaufbau: quer steht der Knoten rechts neben dem Text, hoch darunter.
    const vx = hochformat ? 0 : 0.17; const vy = hochformat ? lerp(0.12, -0.1, smoothstep(p, 0.02, 0.2)) : lerp(0.13, 0.03, smoothstep(p, 0.02, 0.7));
    const { x, y, anteil } = ausschnitt;
    kamera.setViewOffset(
      breite, hoehe, (x - vx) * breite + jx * anteil, (y - vy) * hoehe + jy * anteil, breite * anteil, hoehe * anteil,
    );
  }

  function ordneBeiwerk() {
    if (hochformat) {
      winkel.position.set(-7.5, 0, -6.5); winkel.rotation.y = degToRad(28);
      bleistift.position.set(6.4, 0.24, 11); bleistift.rotation.y = degToRad(112);
    } else {
      winkel.position.set(-15, 0, -5.4); winkel.rotation.y = degToRad(16);
      bleistift.position.set(9.6, 0.24, 9.4); bleistift.rotation.y = degToRad(118);
    }
  }

  // --------------------------------------------------------------- Rendern

  function zeichne(i) {
    stelleStaebe(fortschritt);
    stelleLicht(fortschritt, i);
    stelleKamera(fortschritt, i);
    renderer.setRenderTarget(einzel);
    renderer.render(szene, kamera);
    if (i === 0) {
      ausgeben.uniforms.bild.value = einzel.texture;
    } else {
      mischen.uniforms.alt.value = summeA.texture;
      mischen.uniforms.neu.value = einzel.texture;
      mischen.uniforms.anteil.value = 1 / i;
      zeichneFlaeche(mischen, summeB);
      [summeA, summeB] = [summeB, summeA];
      ausgeben.uniforms.bild.value = summeA.texture;
    }
    // Die ersten Ruheproben sind noch fleckig, sie werden nicht gezeigt.
    if (i === 0 || i >= 12 || i === maxProben) zeichneFlaeche(ausgeben, null);
  }

  function schleife(zeit) {
    rahmen = 0;
    if (!sichtbar || verloren) return;
    const dt = Math.min((zeit - letzteZeit) / 1000 || 0.016, 0.1);
    const roh = zeit - letzteZeit;
    letzteZeit = zeit;

    const k = 1 - Math.exp(-dt * 5);
    fortschritt += (zielFortschritt - fortschritt) * k;
    if (Math.abs(zielFortschritt - fortschritt) < 0.0004) fortschritt = zielFortschritt;
    zeiger.x += (zeiger.zielX - zeiger.x) * k * 0.6;
    zeiger.y += (zeiger.zielY - zeiger.y) * k * 0.6;
    const zeigerRuht = Math.abs(zeiger.zielX - zeiger.x) + Math.abs(zeiger.zielY - zeiger.y) < 0.004;
    anfahrt = Math.min(1, anfahrt + dt / 2.6);

    const inBewegung = fortschritt !== zielFortschritt || !zeigerRuht || anfahrt < 1;
    if (inBewegung) {
      probe = 0;
      pruefeTempo(roh);
      zeichne(0);
    } else {
      probe += 1;
      zeichne(probe);
    }
    if (ersterRahmen) { ersterRahmen = false; beiErstemBild?.(); }
    if (inBewegung || probe < maxProben) plane();
    else letzteZeit = 0;
  }

  // Wird es auf dem Gerät zäh, sinkt zuerst die Auflösung, dann die Probenzahl.
  function pruefeTempo(ms) {
    if (ms > 45 && ms < 1000) langsam += 1; else langsam = Math.max(0, langsam - 0.5);
    if (langsam > 14 && guete > 0.5) {
      langsam = 0; guete *= 0.75; maxProben = 24;
      passeGroesseAn(true);
    }
  }

  function plane() {
    if (!rahmen && sichtbar && !verloren) rahmen = requestAnimationFrame(schleife);
  }

  function passeGroesseAn(erzwingen = false) {
    const b = leinwand.clientWidth; const h = leinwand.clientHeight;
    if (!b || !h) return;
    let dichte = Math.min(window.devicePixelRatio || 1, 1.75) * guete;
    dichte = Math.min(dichte, Math.sqrt(MAX_PIXEL / (b * h)));
    const nb = Math.round(b * dichte); const nh = Math.round(h * dichte);
    if (!erzwingen && nb === breite && nh === hoehe) return;
    breite = nb; hoehe = nh;
    hochformat = b / h < 0.95;
    renderer.setPixelRatio(1);
    renderer.setSize(breite, hoehe, false);
    einzel.setSize(breite, hoehe); summeA.setSize(breite, hoehe); summeB.setSize(breite, hoehe);
    kamera.aspect = breite / hoehe;
    ordneBeiwerk();
    probe = 0;
    plane();
  }

  leinwand.addEventListener('webglcontextlost', (e) => { e.preventDefault(); verloren = true; });
  leinwand.addEventListener('webglcontextrestored', () => { verloren = false; probe = 0; plane(); });

  passeGroesseAn(true);

  return {
    setzeFortschritt(p) { zielFortschritt = clamp(p, 0, 1); probe = 0; plane(); },
    setzeZeiger(x, y) { zeiger.zielX = x; zeiger.zielY = y; plane(); },
    setzeSichtbar(ja) { sichtbar = ja; if (ja) { letzteZeit = 0; plane(); } },
    passeGroesseAn,
    /** Rechnet ein Standbild fertig aus. Damit sind die Bilder unter bild/ entstanden. */
    standbild(p, proben, teil = ausschnitt) {
      ausschnitt = teil;
      sichtbar = false; anfahrt = 1; fortschritt = zielFortschritt = p; maxProben = proben;
      for (let i = 1; i <= proben; i++) zeichne(i);
    },
  };
}
