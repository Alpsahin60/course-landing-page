// Startseite: verbindet Scrollweg, Zeiger und Szene. Die Szene selbst (und mit
// ihr three.js) wird erst geladen, wenn die Seite fertig und der Browser frei ist.

const wurzel = document.documentElement;
const buehne = document.querySelector('.buehne');
const leinwand = document.querySelector('.buehne-leinwand');
const schritte = [...document.querySelectorAll('.schritte li')];
const auftakt = document.querySelector('.auftakt');

let szene = null;
let geplant = false;

/** 0 am Anfang der Bühne, 1 wenn sie zu Ende gescrollt ist. */
function fortschritt() {
  const weg = buehne.offsetHeight - window.innerHeight;
  return weg > 0 ? Math.min(1, Math.max(0, -buehne.getBoundingClientRect().top / weg)) : 0;
}

function aktualisiere() {
  geplant = false;
  // Die letzten Prozente bleiben stehen, damit man das fertige Stück ansehen kann.
  const p = Math.min(1, fortschritt() / 0.92);
  const schritt = Math.min(4, Math.floor(p * 4 + 0.6));
  buehne.dataset.schritt = String(schritt);
  schritte.forEach((li, i) => li.classList.toggle('aktiv', i + 1 === schritt));
  szene?.setzeFortschritt(p);
}

function plane() {
  if (!geplant) { geplant = true; requestAnimationFrame(aktualisiere); }
}

async function ladeSzene() {
  try {
    const { starteSzene } = await import('./szene.js');
    szene = starteSzene(leinwand, { beiErstemBild: () => buehne.classList.add('bereit') });
  } catch (fehler) {
    // Das Standbild bleibt stehen, die Texte laufen trotzdem mit.
    console.info('Die 3D-Szene steht hier nicht zur Verfügung, es bleibt beim Standbild.');
    return;
  }
  aktualisiere();

  let imBild = true;
  const pruefeSichtbarkeit = () => szene.setzeSichtbar(imBild && !document.hidden);
  new IntersectionObserver(([e]) => { imBild = e.isIntersecting; pruefeSichtbarkeit(); }).observe(buehne);
  document.addEventListener('visibilitychange', pruefeSichtbarkeit);
  new ResizeObserver(() => szene.passeGroesseAn()).observe(leinwand);

  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    buehne.addEventListener('pointermove', (e) => {
      szene.setzeZeiger(e.clientX / window.innerWidth * 2 - 1, e.clientY / window.innerHeight * 2 - 1);
    }, { passive: true });
    buehne.addEventListener('pointerleave', () => szene.setzeZeiger(0, 0));
  }
}

if (wurzel.classList.contains('szene')) {
  window.addEventListener('scroll', plane, { passive: true });
  window.addEventListener('resize', plane);
  // Wer mit der Tastatur zurück ins Suchfeld springt, soll es auch sehen.
  auftakt.addEventListener('focusin', () => { if (fortschritt() > 0.05) window.scrollTo({ top: 0 }); });
  document.querySelector('.schritte').addEventListener('focusin', () => {
    if (fortschritt() < 0.8) window.scrollTo({ top: buehne.offsetTop + buehne.offsetHeight - window.innerHeight });
  });
  aktualisiere();

  // Schaltet jemand während des Besuchs auf weniger Bewegung um, gilt das sofort.
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => {
    if (e.matches) { wurzel.classList.remove('szene'); szene?.setzeSichtbar(false); }
  });

  const los = () => ('requestIdleCallback' in window ? requestIdleCallback(ladeSzene, { timeout: 1500 }) : setTimeout(ladeSzene, 200));
  if (document.readyState === 'complete') los();
  else window.addEventListener('load', los, { once: true });
}
