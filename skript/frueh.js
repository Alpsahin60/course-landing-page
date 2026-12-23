// Läuft vor dem ersten Bildaufbau, damit später nichts springt.
// Setzt .js und, falls die 3D-Szene in Frage kommt, .szene am <html>.
// Prüfen lässt sich beides mit ?szene=an und ?szene=aus.
(function () {
  var wurzel = document.documentElement;
  wurzel.classList.add('js');
  if (wurzel.dataset.seite !== 'start') return;

  var wunsch = new URLSearchParams(location.search).get('szene');
  if (wunsch === 'aus') return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (navigator.connection && navigator.connection.saveData) return;

  try {
    // Reine Software-Grafik wäre zäh, dort ist das Standbild die bessere Wahl.
    var gl = document.createElement('canvas').getContext('webgl2', {
      failIfMajorPerformanceCaveat: wunsch !== 'an',
    });
    if (!gl) return;
    var verlieren = gl.getExtension('WEBGL_lose_context');
    if (verlieren) verlieren.loseContext();
    wurzel.classList.add('szene');
  } catch (fehler) {
    // Ohne WebGL bleibt es beim Standbild.
  }
})();
