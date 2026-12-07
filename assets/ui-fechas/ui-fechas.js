/* ui-fechas: selector de fecha y de rango, JS puro, sin red ni dependencias.
   Receta de movimiento: beUI date-range-picker (MIT). Se acopla a los <input type="date"> que ya existen:
   los deja ocultos (siguen guardando el valor), pone un botón y, al elegir, escribe .value y dispara input/change.
   UIFechas.dia(input, {atajos:true, limpiar:false, min, max, alElegir})
   UIFechas.hora(input, {paso:5})  (valor HH:MM de 24 h)
   UIFechas.rango(desde, hasta, {presets:[...], min, max, alElegir, ambos})  (min y max: texto AAAA-MM-DD o función)
   Un .value asignado por código también refresca el botón. */
(function () {
  'use strict';
  var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function fecha(k) { return new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)); }
  function mas(k, n) { var d = fecha(k); d.setDate(d.getDate() + n); return iso(d); }
  function hoy() { return iso(new Date()); }
  function corto(k, conAnio) { var d = fecha(k); return d.getDate() + ' ' + MES[d.getMonth()] + (conAnio ? ' ' + d.getFullYear() : ''); }
  function etiqueta(a, b) {
    if (!a && !b) return '';
    if (!b || a === b) return corto(a, 1);
    return corto(a, fecha(a).getFullYear() !== fecha(b).getFullYear()) + ' – ' + corto(b, 1);
  }
  function reducido() { return window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches; }

  var abierto = null; // { cerrar }

  function presetsBase(ref, min, max) {
    var d = fecha(ref), lunes = mas(ref, -((d.getDay() + 6) % 7));
    var mesIni = ref.slice(0, 8) + '01', mp = new Date(d.getFullYear(), d.getMonth() - 1, 1);
    var l = [
      { t: 'Hoy', a: ref, b: ref }, { t: 'Ayer', a: mas(ref, -1), b: mas(ref, -1) },
      { t: 'Últimos 7 días', a: mas(ref, -6), b: ref }, { t: 'Últimos 30 días', a: mas(ref, -29), b: ref },
      { t: 'Esta semana', a: lunes, b: ref }, { t: 'Este mes', a: mesIni, b: ref },
      { t: 'Mes pasado', a: iso(mp), b: iso(new Date(d.getFullYear(), d.getMonth(), 0)) }
    ];
    if (min && max) l.push({ t: 'Todo el histórico', a: min, b: max });
    return l;
  }
  function atajosDia() {
    var h = hoy(), d = fecha(h), lun = (8 - d.getDay()) % 7 || 7;
    return [{ t: 'Hoy', a: h }, { t: 'Mañana', a: mas(h, 1) }, { t: 'Lunes · ' + corto(mas(h, lun)), a: mas(h, lun) }, { t: 'En una semana', a: mas(h, 7) }];
  }

  /* Envoltorio común: dibuja el popover para un modo ('dia' | 'rango') */
  function abrir(trig, cfg) {
    if (abierto) abierto.cerrar();
    var rango = cfg.modo === 'rango';
    var a = cfg.get().a || '', b = cfg.get().b || '', picking = false, hover = '';
    var ref = cfg.max && cfg.max < hoy() ? cfg.max : hoy();
    var foco = a || ref, vista = (a || ref).slice(0, 7);
    var dos = window.innerWidth >= 640 && rango;
    var pop = document.createElement('div');
    pop.className = 'uf-pop' + (rango ? ' uf-rango' : ''); pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', rango ? 'Elegir rango de fechas' : 'Elegir fecha');
    var lado = cfg.atajos && cfg.atajos.length ? '<div class="uf-lado">' + cfg.atajos.map(function (p, i) { return '<button type="button" class="uf-at" data-i="' + i + '">' + p.t + '</button>'; }).join('') + (cfg.limpiar ? '<button type="button" class="uf-at uf-lim" data-lim="1">Sin fecha</button>' : '') + '</div>' : '';
    pop.innerHTML = lado + '<div class="uf-cal"><div class="uf-cab"><button type="button" class="uf-nav" data-n="-1" aria-label="Mes anterior">‹</button><div class="uf-tits"></div><button type="button" class="uf-nav" data-n="1" aria-label="Mes siguiente">›</button></div><div class="uf-metas"></div><div class="uf-pie"></div></div>';
    document.body.appendChild(pop);
    var tits = pop.querySelector('.uf-tits'), metas = pop.querySelector('.uf-metas'), pie = pop.querySelector('.uf-pie');

    function deshab(k) { return (cfg.min && k < cfg.min) || (cfg.max && k > cfg.max); }
    function dibujaMes(ym) {
      var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1, ini = new Date(y, m, 1), lag = (ini.getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate(), h = '';
      h += '<div class="uf-mes"><div class="uf-tit">' + MESL[m] + ' ' + y + '</div><div class="uf-sem">' + DIAS.map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div><div class="uf-g" role="grid">';
      for (var i = 0; i < lag; i++) h += '<span class="uf-v"></span>';
      for (var d = 1; d <= n; d++) {
        var k = y + '-' + p2(m + 1) + '-' + p2(d);
        h += '<button type="button" class="uf-d" data-k="' + k + '" tabindex="' + (k === foco ? 0 : -1) + '"' + (deshab(k) ? ' disabled' : '') + ' aria-label="' + d + ' de ' + MESL[m] + ' de ' + y + '">' + d + '</button>';
      }
      return h + '</div></div>';
    }
    function sumaMes(ym, n) { var d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + p2(d.getMonth() + 1); }
    function pinta() {
      var lo = a, hi = picking ? (hover || a) : b;
      if (rango && lo && hi && lo > hi) { var t = lo; lo = hi; hi = t; }
      pop.querySelectorAll('.uf-d').forEach(function (e) {
        var k = e.dataset.k, es = rango ? (k === lo || k === hi) : k === a;
        e.classList.toggle('uf-sel', es && !!k);
        e.classList.toggle('uf-en', rango && !!lo && !!hi && k > lo && k < hi);
        e.classList.toggle('uf-ini', rango && es && k === lo && hi && hi !== lo);
        e.classList.toggle('uf-fin', rango && es && k === hi && hi && hi !== lo);
        e.classList.toggle('uf-hoy', k === hoy());
      });
      pie.textContent = rango ? (picking ? 'Elige el último día' : (a ? etiqueta(a, b) : 'Elige el primer día')) : '';
    }
    function dibuja() {
      var m2 = dos ? sumaMes(vista, 1) : '';
      metas.innerHTML = dibujaMes(vista) + (dos ? dibujaMes(m2) : '');
      tits.textContent = '';
      pinta();
    }
    function coloca() {
      var r = trig.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
      if (vw < 560) { pop.classList.add('uf-hoja'); pop.style.left = pop.style.top = ''; return; }
      pop.classList.remove('uf-hoja');
      var x = Math.max(10, Math.min(r.left, vw - w - 10)), y = r.bottom + 6;
      if (y + h > vh - 10) y = Math.max(10, r.top - h - 6);
      pop.style.left = x + 'px'; pop.style.top = y + 'px';
    }
    function cerrar(devolver) {
      document.removeEventListener('mousedown', fuera, true); document.removeEventListener('keydown', teclas, true);
      window.removeEventListener('resize', coloca); window.removeEventListener('scroll', coloca, true);
      pop.remove(); abierto = null; trig.setAttribute('aria-expanded', 'false');
      if (devolver !== false) trig.focus({ preventScroll: true });
    }
    function elegir(x, y) { cerrar(); cfg.poner(x, y); }
    function fuera(e) { if (!pop.contains(e.target) && !trig.contains(e.target)) cerrar(false); }
    function mueve(k) { // mueve el foco del teclado y ajusta el mes visible
      if (deshab(k)) return;
      foco = k;
      var ym = k.slice(0, 7), v2 = dos ? sumaMes(vista, 1) : vista;
      if (ym < vista) vista = ym; else if (ym > v2) vista = dos ? sumaMes(ym, -1) : ym;
      dibuja(); var e = pop.querySelector('.uf-d[data-k="' + k + '"]'); if (e) e.focus();
    }
    function teclas(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); return; }
      var e0 = document.activeElement; if (!e0 || !e0.classList.contains('uf-d')) return;
      var k = e0.dataset.k, mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (mv) { e.preventDefault(); mueve(mas(k, mv)); }
      else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); var d = fecha(k); d.setMonth(d.getMonth() + (e.key === 'PageUp' ? -1 : 1)); mueve(iso(d)); }
      else if (e.key === 'Home') { e.preventDefault(); mueve(mas(k, -((fecha(k).getDay() + 6) % 7))); }
      else if (e.key === 'End') { e.preventDefault(); mueve(mas(k, 6 - ((fecha(k).getDay() + 6) % 7))); }
    }
    pop.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return;
      if (t.dataset.n) { vista = sumaMes(vista, +t.dataset.n); foco = vista + '-01'; dibuja(); return; }
      if (t.dataset.lim) { elegir('', ''); return; }
      if (t.classList.contains('uf-at')) { var p = cfg.atajos[+t.dataset.i]; elegir(p.a, p.b || p.a); return; }
      if (t.classList.contains('uf-d')) {
        var k = t.dataset.k; foco = k;
        if (!rango) { elegir(k, k); return; }
        if (!picking) { a = k; b = ''; picking = true; hover = ''; pinta(); }
        else { var lo = a < k ? a : k, hi = a < k ? k : a; elegir(lo, hi); }
      }
    });
    if (rango) pop.addEventListener('mouseover', function (e) { var t = e.target.closest('.uf-d'); if (t && picking && t.dataset.k !== hover) { hover = t.dataset.k; pinta(); } });
    document.addEventListener('mousedown', fuera, true); document.addEventListener('keydown', teclas, true);
    window.addEventListener('resize', coloca); window.addEventListener('scroll', coloca, true);
    dibuja(); coloca(); trig.setAttribute('aria-expanded', 'true');
    if (!reducido()) { pop.classList.add('uf-in'); }
    var f = pop.querySelector('.uf-d[tabindex="0"]') || pop.querySelector('.uf-d:not([disabled])'); if (f) f.focus({ preventScroll: true });
    abierto = { cerrar: cerrar };
  }

  function val(v) { return typeof v === 'function' ? v() : v; } // min/max pueden ser funciones (se leen al abrir)
  function ocultar(inp) { inp.classList.add('uf-oculto'); inp.setAttribute('tabindex', '-1'); inp.setAttribute('aria-hidden', 'true'); }
  function disparar(inp) { inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); }
  function vigilar(inp, fn) { // refresca el botón si el valor cambia por código
    var d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    Object.defineProperty(inp, 'value', { configurable: true, get: function () { return d.get.call(this); }, set: function (v) { d.set.call(this, v); fn(); } });
  }
  function boton(ref, texto) {
    var t = document.createElement('button'); t.type = 'button';
    t.className = 'uf-trig ' + (ref.className || '').replace('uf-oculto', '').trim();
    t.setAttribute('aria-haspopup', 'dialog'); t.setAttribute('aria-expanded', 'false');
    if (ref.getAttribute('aria-label')) t.setAttribute('aria-label', ref.getAttribute('aria-label'));
    t.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></svg><span class="uf-tx"></span>';
    return t;
  }


  /* Selector de hora: columnas de hora (1-12), minutos y a. m./p. m.; el valor del input sigue siendo HH:MM de 24 h */
  function p24(h12, ap) { return (h12 % 12) + (ap === 'p' ? 12 : 0); }
  function textoHora(v) { if (!v) return ''; var h = +v.slice(0, 2), m = v.slice(3, 5); return ((h % 12) || 12) + ':' + m + ' ' + (h >= 12 ? 'p. m.' : 'a. m.'); }
  function abrirHora(trig, inp, paso, alElegir) {
    if (abierto) abierto.cerrar();
    var v = inp.value || '09:00', H = +v.slice(0, 2), M = +v.slice(3, 5);
    var st = { h: (H % 12) || 12, m: M, ap: H >= 12 ? 'p' : 'a' };
    var pop = document.createElement('div'); pop.className = 'uf-pop uf-hora'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Elegir hora');
    var mins = []; for (var i = 0; i < 60; i += paso) mins.push(i); if (mins.indexOf(st.m) < 0) { mins.push(st.m); mins.sort(function (a, b) { return a - b; }); }
    function col(nombre, items) { return '<div class="uf-col" role="listbox" aria-label="' + nombre + '" data-c="' + nombre + '">' + items.map(function (x) { return '<button type="button" role="option" class="uf-o" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
    var hs = []; for (var h = 1; h <= 12; h++) hs.push([h, h]);
    pop.innerHTML = col('hora', hs) + col('minuto', mins.map(function (x) { return [x, p2(x)]; })) + col('periodo', [['a', 'a. m.'], ['p', 'p. m.']]);
    document.body.appendChild(pop);
    function marca(centrar) {
      pop.querySelectorAll('.uf-o').forEach(function (b) {
        var c = b.parentNode.dataset.c, on = (c === 'hora' && +b.dataset.v === st.h) || (c === 'minuto' && +b.dataset.v === st.m) || (c === 'periodo' && b.dataset.v === st.ap);
        b.classList.toggle('uf-sel', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
        if (on && centrar) b.parentNode.scrollTop = b.offsetTop - b.parentNode.clientHeight / 2 + b.offsetHeight / 2;
      });
    }
    function aplica() { var val = p2(p24(st.h, st.ap)) + ':' + p2(st.m); if (alElegir) alElegir(val); inp.value = val; disparar(inp); }
    function coloca() {
      var r = trig.getBoundingClientRect(), w = pop.offsetWidth, hh = pop.offsetHeight, vw = innerWidth, vh = innerHeight;
      if (vw < 560) { pop.classList.add('uf-hoja'); pop.style.left = pop.style.top = ''; return; }
      pop.classList.remove('uf-hoja');
      var x = Math.max(10, Math.min(r.left, vw - w - 10)), y = r.bottom + 6; if (y + hh > vh - 10) y = Math.max(10, r.top - hh - 6);
      pop.style.left = x + 'px'; pop.style.top = y + 'px';
    }
    function cerrar(dev) {
      document.removeEventListener('mousedown', fuera, true); document.removeEventListener('keydown', teclas, true);
      removeEventListener('resize', coloca); removeEventListener('scroll', coloca, true);
      pop.remove(); abierto = null; trig.setAttribute('aria-expanded', 'false'); if (dev !== false) trig.focus({ preventScroll: true });
    }
    function fuera(e) { if (!pop.contains(e.target) && !trig.contains(e.target)) cerrar(false); }
    function teclas(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); return; }
      if (e.key === 'Enter' && pop.contains(document.activeElement)) { e.preventDefault(); cerrar(); return; }
      var a = document.activeElement; if (!a || !a.classList.contains('uf-o')) return;
      var c = a.parentNode, cols = [].slice.call(pop.querySelectorAll('.uf-col')), ci = cols.indexOf(c), opts = [].slice.call(c.children), oi = opts.indexOf(a), to = null;
      if (e.key === 'ArrowDown') to = opts[Math.min(oi + 1, opts.length - 1)]; else if (e.key === 'ArrowUp') to = opts[Math.max(oi - 1, 0)];
      else if (e.key === 'ArrowRight' && cols[ci + 1]) to = cols[ci + 1].querySelector('.uf-sel') || cols[ci + 1].firstChild; else if (e.key === 'ArrowLeft' && cols[ci - 1]) to = cols[ci - 1].querySelector('.uf-sel') || cols[ci - 1].firstChild;
      if (to) { e.preventDefault(); to.focus(); to.click(); }
    }
    pop.addEventListener('click', function (e) {
      var b = e.target.closest('.uf-o'); if (!b) return; var c = b.parentNode.dataset.c;
      if (c === 'hora') st.h = +b.dataset.v; else if (c === 'minuto') st.m = +b.dataset.v; else st.ap = b.dataset.v;
      marca(false); aplica();
    });
    document.addEventListener('mousedown', fuera, true); document.addEventListener('keydown', teclas, true);
    addEventListener('resize', coloca); addEventListener('scroll', coloca, true);
    coloca(); marca(true); trig.setAttribute('aria-expanded', 'true'); if (!reducido()) pop.classList.add('uf-in');
    var f = pop.querySelector('.uf-col .uf-sel'); if (f) f.focus({ preventScroll: true });
    abierto = { cerrar: cerrar };
  }

  var API = {
    dia: function (inp, o) {
      o = o || {}; if (!inp || inp._uf) return; inp._uf = 1;
      var t = boton(inp), tx = t.querySelector('.uf-tx'), vacio = o.vacio || 'Elegir fecha';
      function ref() { var v = inp.value; tx.textContent = v ? corto(v, 1) : vacio; t.classList.toggle('uf-vacio', !v); }
      inp.parentNode.insertBefore(t, inp.nextSibling); ocultar(inp); ref(); vigilar(inp, ref);
      function ir() {
        var min = val(o.min) || inp.min || '', max = val(o.max) || inp.max || '';
        abrir(t, { modo: 'dia', min: min, max: max, limpiar: o.limpiar, atajos: o.atajos === false ? null : atajosDia(),
          get: function () { return { a: inp.value }; },
          poner: function (x) { if (o.alElegir) o.alElegir(x); inp.value = x; disparar(inp); } });
      }
      t.addEventListener('click', ir); inp.addEventListener('focus', ir);
    },
    rango: function (d, h, o) {
      o = o || {}; if (!d || !h || d._uf) return; d._uf = h._uf = 1;
      var t = boton(d), tx = t.querySelector('.uf-tx'), vacio = o.vacio || 'Elegir rango';
      function ref() { var a = d.value, b = h.value; tx.textContent = (a || b) ? etiqueta(a || b, b) : vacio; t.classList.toggle('uf-vacio', !a && !b); }
      d.parentNode.insertBefore(t, d); ocultar(d); ocultar(h); ref(); vigilar(d, ref); vigilar(h, ref);
      (o.ocultar || []).forEach(function (e) { if (e) e.classList.add('uf-oculto'); });
      function ir() {
        var min = val(o.min) || d.min || '', max = val(o.max) || h.max || d.max || '';
        var r = max && max < hoy() ? max : hoy();
        abrir(t, { modo: 'rango', min: min, max: max, atajos: o.presets || presetsBase(r, min, max),
          get: function () { return { a: d.value, b: h.value }; },
          poner: function (a, b) { if (o.alElegir) o.alElegir(a, b); d.value = a; h.value = b; if (o.ambos) { disparar(d); disparar(h); } else { d.dispatchEvent(new Event('input', { bubbles: true })); disparar(h); } } }); // por defecto un solo change (las páginas releen los dos campos); ambos:true si cada campo tiene su propio escucha
      }
      t.addEventListener('click', ir);
    },
    hora: function (inp, o) {
      o = o || {}; if (!inp || inp._uf) return; inp._uf = 1;
      var t = boton(inp), tx = t.querySelector('.uf-tx'), vacio = o.vacio || 'Elegir hora';
      t.querySelector('svg').innerHTML = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
      function ref() { var v = inp.value; tx.textContent = v ? textoHora(v) : vacio; t.classList.toggle('uf-vacio', !v); }
      inp.parentNode.insertBefore(t, inp.nextSibling); ocultar(inp); ref(); vigilar(inp, ref);
      function ir() { abrirHora(t, inp, o.paso || 5, o.alElegir); }
      t.addEventListener('click', ir); inp.addEventListener('focus', ir);
    },
    abrirDia: function (ancla, valor, alElegir, o) { // para menús que no tienen un input (ej. «Otra fecha» del panel)
      o = o || {};
      abrir(ancla, { modo: 'dia', min: o.min || '', max: o.max || '', limpiar: o.limpiar, atajos: o.atajos === false ? null : atajosDia(),
        get: function () { return { a: valor || '' }; }, poner: function (x) { alElegir(x); } });
    },
    cerrar: function () { if (abierto) abierto.cerrar(false); }
  };
  window.UIFechas = API;
})();
