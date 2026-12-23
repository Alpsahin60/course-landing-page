// Werkstoffe ohne Bilddateien. Maserung, Schliff und Putz werden im Shader aus
// der Position im Werkstück berechnet. Holz ist deshalb durchgehend: die
// Jahrringe laufen über Kanten und in die Kerben hinein, die Stirnseite zeigt
// Bögen und die Längsseite Streifen.

import * as THREE from '../vendor/three/three.module.min.js';

const RAUSCHEN = /* glsl */ `
  varying vec3 vWerk;
  uniform float uSamen;
  float streu(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float rausch(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(streu(i), streu(i + vec3(1,0,0)), f.x), mix(streu(i + vec3(0,1,0)), streu(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(streu(i + vec3(0,0,1)), streu(i + vec3(1,0,1)), f.x), mix(streu(i + vec3(0,1,1)), streu(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  // Blendet feine Muster aus, sobald sie kleiner als ein Pixel würden.
  float fein(vec3 q) { vec3 w = fwidth(q); return 1.0 - smoothstep(0.35, 1.1, max(w.x, max(w.y, w.z))); }
  vec3 rillen(vec3 n, vec3 ansicht, float h, float staerke) {
    vec3 dx = dFdx(ansicht), dy = dFdy(ansicht);
    vec3 r1 = cross(dy, n), r2 = cross(n, dx);
    float det = dot(dx, r1);
    vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    return normalize(abs(det) * n - staerke * g);
  }
`;

function mitMuster(material, { samen = 0, uniforms = {}, muster }) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uSamen: { value: samen } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWerk;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWerk = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${RAUSCHEN}\n${Object.keys(uniforms).map((n) => `uniform vec3 ${n};`).join('\n')}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat hoehe = 0.0; float rauheit = 1.0; float rillenstaerke = 0.0;\n{ ${muster} }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * rauheit, 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = rillen(normal, -vViewPosition, hoehe, rillenstaerke);');
  };
  material.customProgramCacheKey = () => muster;
  return material;
}

const farbe = (hex) => ({ value: new THREE.Color(hex) });

export function schlicht(werte) {
  return new THREE.MeshStandardMaterial(werte);
}

export function holz({ hell, dunkel, samen }) {
  return mitMuster(new THREE.MeshStandardMaterial({ roughness: 0.58 }), {
    samen,
    uniforms: { uHell: farbe(hell), uDunkel: farbe(dunkel) },
    muster: /* glsl */ `
      vec3 p = vWerk + uSamen * vec3(3.7, 0.0, 0.0);
      // Die Markröhre liegt ausserhalb des Stabs, je Stab an anderer Stelle.
      vec2 mark = vec2(2.2 + sin(uSamen * 1.7) * 1.6, -2.6 + cos(uSamen * 2.3) * 0.9);
      vec2 quer = p.yz - mark + 0.42 * (vec2(rausch(p * vec3(0.17, 0.4, 0.4)), rausch(p * vec3(0.17, 0.4, 0.4) + 19.0)) - 0.5) * 2.0;
      float radius = length(quer) + 0.05 * rausch(p * vec3(0.8, 5.0, 5.0));
      float ring = fract(radius * 4.6);
      float spaetholz = smoothstep(0.35, 0.92, ring) * (1.0 - smoothstep(0.94, 1.0, ring));
      vec3 q = p * vec3(1.1, 34.0, 34.0);
      float faser = rausch(q) * fein(q);
      vec3 o = p * vec3(2.4, 26.0, 26.0) + 7.0;
      float poren = smoothstep(0.70, 0.86, rausch(o)) * fein(o) * (0.35 + 0.65 * (1.0 - spaetholz));
      float wolke = rausch(p * vec3(0.35, 0.9, 0.9) + 40.0);
      float t = 0.10 + 0.50 * spaetholz + 0.18 * (faser - 0.4) + 0.22 * (wolke - 0.5);
      diffuseColor.rgb = mix(uHell, uDunkel, clamp(t, 0.0, 1.0));
      diffuseColor.rgb *= 1.0 - 0.34 * poren;
      rauheit = 0.95 + 0.3 * poren - 0.12 * spaetholz;
      hoehe = -0.012 * poren + 0.004 * spaetholz + 0.004 * faser; rillenstaerke = 0.8;`,
  });
}

export function aluminium({ samen, ...werte }) {
  return mitMuster(new THREE.MeshStandardMaterial({ color: 0xc3c8cb, metalness: 1, roughness: 0.4, ...werte }), {
    samen,
    muster: /* glsl */ `
      vec3 p = vWerk + uSamen * 5.3;
      vec3 q = p * vec3(0.5, 48.0, 48.0);
      vec3 q2 = p * vec3(0.9, 21.0, 21.0);
      float schliff = rausch(q) * fein(q) * 0.6 + rausch(q2) * fein(q2) * 0.4;
      diffuseColor.rgb *= 0.9 + 0.14 * schliff;
      rauheit = 0.82 + 0.42 * schliff;
      hoehe = 0.0035 * schliff; rillenstaerke = 0.8;`,
  });
}

export function lack({ farbe: ton, samen }) {
  return mitMuster(
    new THREE.MeshPhysicalMaterial({ color: ton, roughness: 0.52, clearcoat: 0.55, clearcoatRoughness: 0.28 }), {
      samen,
      muster: /* glsl */ `
        vec3 p = vWerk + uSamen * 4.1;
        vec3 q = p * vec3(0.7, 13.0, 13.0);
        float zug = rausch(q) * fein(q);
        diffuseColor.rgb *= 0.92 + 0.14 * zug;
        hoehe = 0.006 * zug; rillenstaerke = 0.8;`,
    });
}

export function linoleum({ farbe: ton }) {
  return mitMuster(new THREE.MeshStandardMaterial({ color: ton, roughness: 0.62 }), {
    muster: /* glsl */ `
      vec3 p = vWerk;
      vec3 q = p * 9.0;
      float korn = rausch(q) * fein(q);
      float wolke = rausch(p * vec3(0.5, 1.0, 1.3)) * 0.6 + rausch(p * 1.9) * 0.4;
      diffuseColor.rgb *= 0.88 + 0.16 * wolke + 0.10 * korn;
      rauheit = 0.86 + 0.3 * wolke;`,
  });
}

export function putz({ farbe: ton }) {
  return mitMuster(new THREE.MeshStandardMaterial({ color: ton, roughness: 0.95 }), {
    muster: /* glsl */ `
      vec3 p = vWerk;
      float w = rausch(p * 0.23) * 0.6 + rausch(p * 0.9) * 0.4;
      vec3 q = p * 3.4;
      float korn = rausch(q) * fein(q);
      diffuseColor.rgb *= 0.95 + 0.08 * w;
      hoehe = 0.008 * korn + 0.02 * rausch(p * 0.8); rillenstaerke = 0.35;`,
  });
}
