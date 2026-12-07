/* Engancha ui-fechas a los tableros de Adcom sin tocar su lógica: busca el par de fechas (f-desde/f-hasta, d1/d2, fDesde/fHasta),
   lo convierte en un solo botón de rango, esconde el segundo grupo y avisa del tema (v1 amarillo/Poppins, v2 DS lima). */
(function () {
  'use strict';
  var PARES = [['f-desde', 'f-hasta'], ['d1', 'd2'], ['fDesde', 'fHasta']];
  function tema() {
    var h = document.documentElement, cs = getComputedStyle(h), v = function (n) { return cs.getPropertyValue(n).trim(); };
    h.setAttribute('data-uf-tema', v('--sumi') ? 'v2' : (v('--accent-fg') || v('--yellow') || v('--black')) ? 'v1' : 'v1');
  }
  function aplica() {
    if (!window.UIFechas) return;
    tema();
    PARES.forEach(function (p) {
      var d = document.getElementById(p[0]), h = document.getElementById(p[1]); if (!d || !h || d._uf) return;
      var gd = d.closest('.fg'), gh = h.closest('.fg');
      UIFechas.rango(d, h, { ambos: true });
      if (gd && gh && gd !== gh && gh.querySelectorAll('input,select').length === 1) {
        gh.classList.add('uf-fuera');
        var l = gd.querySelector('.fl'); if (l) l.textContent = l.textContent.replace(/\s*desde\s*/i, '').trim() || 'Fechas';
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', aplica); else aplica();
  window.addEventListener('load', aplica);
})();
