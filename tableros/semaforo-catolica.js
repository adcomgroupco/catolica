/* Semáforo de gestión de Católica: filtros y render. La lectura de la hoja y los cálculos están en datos-catolica.js; la capa visual está en assets/ds. */
const { esc, fechaTxt, diaBog, weekStart, addDays } = CATOLICA.util;
const { PAR_DEF, KEY_PAR, FASES_AB, FUENTES, ETAPAS, ASP, ADM, P, S, kProg, pasa, marcar, Z, sumar, MT, admAbierta, admSem, AZ, addAdm, intento } = CATOLICA.sem;

let PROG_SEL = new Set(), PROG_OPC = [], QUICK = 'mes';
const SORT = { a: { col: 'n', dir: -1 } };

const fail = msg => { document.getElementById('ld-msg').textContent = msg };
CATOLICA.cargar('sem').then(() => { prepare(); document.getElementById('loading').style.display = 'none' }).catch(e => fail('No se pudieron cargar los datos. ' + (e.message || e)));

// ── Utilidades ───────────────────────────────────────────────────────
const fmt = n => (n == null || isNaN(n)) ? '—' : Math.round(n).toLocaleString('es-CO');
const pct = (a, b) => b ? (100 * a / b).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' %' : '—';

function prepare(){
  document.getElementById('last-upd').textContent = S.ultima ? 'Datos del CRM: ' + S.ultima : '';
  document.getElementById('last-upd-side').textContent = S.ultima || '—';
  fillSelects(); fillPar(); setQuick(QUICK, true);
  // desde el Resumen llegan las fechas y el nivel por la URL
  const qs = new URLSearchParams(location.search);
  if(qs.get('desde') && qs.get('hasta')){ document.getElementById('f-desde').value = qs.get('desde'); document.getElementById('f-hasta').value = qs.get('hasta'); QUICK = '';
    document.querySelectorAll('#quick .qbtn').forEach(b => b.classList.remove('on'));
    if(qs.get('nivel')){ document.getElementById('f-tipo').value = qs.get('nivel'); opcionesProg() } }
  render();
}

// Opciones de programa según el nivel elegido (sin nivel: todos)
function opcionesProg(){
  const niv = document.getElementById('f-tipo').value, cnt = {};
  ASP.forEach(r => { if (!niv || r.tipo === niv) { const k = kProg(r.prog); (cnt[k] = cnt[k] || { k, nom: r.prog, n: 0 }).n++ } });
  PROG_OPC = Object.values(cnt).sort((a, b) => a.nom.localeCompare(b.nom, 'es'));
  const validos = new Set(PROG_OPC.map(o => o.k));
  [...PROG_SEL].forEach(k => { if (!validos.has(k)) PROG_SEL.delete(k) });
  pintarProg();
}
function pintarProg(){
  const q = kProg(document.getElementById('f-prog-q').value);
  document.getElementById('f-prog-list').innerHTML = PROG_OPC.filter(o => !q || o.k.includes(q)).map(o =>
    `<label><input type="checkbox" value="${esc(o.k)}"${PROG_SEL.has(o.k) ? ' checked' : ''} onchange="clicProg(this)"><span>${esc(o.nom)}</span><small>${fmt(o.n)}</small></label>`).join('') || '<p class="sec-note" style="padding:8px 4px">Sin resultados</p>';
  const n = PROG_SEL.size;
  document.getElementById('f-prog-lbl').textContent = !n ? 'Todos' : n === 1 ? (PROG_OPC.find(o => PROG_SEL.has(o.k)) || {}).nom : n + ' programas';
}
function clicProg(el){ el.checked ? PROG_SEL.add(el.value) : PROG_SEL.delete(el.value); pintarProg(); render() }
function marcarProg(on){
  const q = kProg(document.getElementById('f-prog-q').value);
  if (on) PROG_OPC.filter(o => !q || o.k.includes(q)).forEach(o => PROG_SEL.add(o.k)); else PROG_SEL.clear();
  pintarProg(); render() }
function onNivel(){ opcionesProg(); render() }
document.addEventListener('click', e => { const d = document.getElementById('f-prog'); if (d && d.open && !d.contains(e.target)) d.open = false });

function fillSelects(){
  const put = (id, vals, lab) => { const el = document.getElementById(id), cur = el.value;
    el.innerHTML = el.options[0].outerHTML + vals.map(v => `<option value="${esc(v)}">${esc(lab ? lab(v) : v)}</option>`).join(''); el.value = cur; };
  const uniq = f => [...new Set(ASP.map(f).concat(ADM.map(f)))].sort((a, b) => a.localeCompare(b, 'es'));
  put('f-resp', uniq(r => r.resp));
  put('f-fuente', uniq(r => r.fuente), v => FUENTES[v] || v);
  opcionesProg();
}

// ── Filtros ──────────────────────────────────────────────────────────
function setQuick(q, silent){
  QUICK = q;
  document.querySelectorAll('#quick .qbtn').forEach(b => b.classList.toggle('on', b.dataset.q === q));
  const hoy = diaBog(Date.now());
  document.getElementById('f-desde').value = q === 'mes' ? hoy.slice(0, 8) + '01' : q === 'sem' ? weekStart(hoy) : addDays(hoy, -29);
  document.getElementById('f-hasta').value = hoy;
  if (!silent) render();
}
function onDate(){ QUICK = ''; document.querySelectorAll('#quick .qbtn').forEach(b => b.classList.remove('on')); render() }
function resetFilters(){ ['f-tipo','f-resp','f-fuente'].forEach(id => document.getElementById(id).value = ''); PROG_SEL.clear(); document.getElementById('f-prog-q').value = ''; opcionesProg(); setQuick('mes') }
function filtro(){
  const g = id => document.getElementById(id).value;
  const f = { de: g('f-desde'), ha: g('f-hasta'), tipo: g('f-tipo'), resp: g('f-resp'), fu: g('f-fuente'), prog: PROG_SEL };
  return r => pasa(r, f);
}

// ── Parámetros ───────────────────────────────────────────────────────
function fillPar(){ ['nA','nR','sA','sR'].forEach(k => document.getElementById('p-' + k).value = P[k]) }
function onPar(){
  const g = k => Math.max(1, +document.getElementById('p-' + k).value || PAR_DEF[k]);
  Object.assign(P, { nA: g('nA'), nR: Math.max(g('nR'), g('nA')), sA: g('sA'), sR: Math.max(g('sR'), g('sA')) });
  try { localStorage.setItem(KEY_PAR, JSON.stringify(P)) } catch (e) {}
  fillPar(); render();
}
function resetPar(){ Object.assign(P, PAR_DEF); try { localStorage.removeItem(KEY_PAR) } catch (e) {} fillPar(); render() }

// ── Render ───────────────────────────────────────────────────────────
function render(){
  if (!ASP.length) return;
  const f = filtro();
  const rows = marcar(ASP.filter(f));
  const T = rows.reduce(sumar, Z());
  const g = id => document.getElementById(id).value;
  document.getElementById('rango-note').textContent =
    `Aspirantes del periodo 2027-1 que ingresaron entre el ${g('f-desde').split('-').reverse().join('/')} y el ${g('f-hasta').split('-').reverse().join('/')}. Semáforo al ${fechaTxt(S.now)}.`;
  renderKPIs(T);
  renderSem(T);
  ROWS = rows; renderEst(rows); renderTree('prog'); renderTree('own');
  renderAdm(ADM.filter(f));
  document.querySelectorAll('.nota-asp').forEach(el => el.innerHTML = notaAsp());
}
function renderKPIs(T){
  const ab = T.sg + T.act;
  const st = (l, v, s) => `<div class="stat"><div class="stat-l">${l}</div><div class="stat-n">${v}</div>${s ? `<div class="stat-s">${s}</div>` : ''}</div>`;
  document.getElementById('kpi-grid').innerHTML =
    '<div class="stats-hero stats-row">' +
      st('Todos los aspirantes', fmt(T.n), 'Ingresados en el rango') +
      st('Convertidos', fmt(T.conv), pct(T.conv, T.n) + ' del total · tienen admisión creada') +
      st('No convertidos', fmt(T.n - T.conv), pct(T.n - T.conv, T.n) + ' del total') +
    '</div>' + '<p class="sec-note" style="margin:var(--space-8) 0 var(--space-2)"><b style="font-weight:500;color:var(--sumi)">De los no convertidos</b></p>' + '<div class="stats-row">' +
      st('Gestionados por un asesor', fmt(T.ng), pct(T.ng, T.n - T.conv) + ' de los no convertidos') +
      st('Sin gestión', fmt(T.ns), pct(T.ns, T.n - T.conv) + ' de los no convertidos · ningún asesor los ha tocado') +
      st('Gestionados ya cerrados', fmt(T.ngc), 'Descartados o en próxima oportunidad · no entran al semáforo') +
    '</div>';
}

function barra(v, a, r){
  const t = v + a + r; if (!t) return '<div class="sem"></div>';
  return `<div class="sem" role="img" aria-label="${v} en verde, ${a} en amarillo, ${r} en rojo"><i class="v" style="width:${100*v/t}%"></i><i class="a" style="width:${100*a/t}%"></i><i class="r" style="width:${100*r/t}%"></i></div>`;
}
function ley(v, a, r, lv, la, lr){
  const t = v + a + r;
  return `<div class="sem-ley"><span><span class="dot d-v"></span>${lv}: <b>${fmt(v)}</b> (${pct(v, t)})</span><span><span class="dot d-a"></span>${la}: <b>${fmt(a)}</b> (${pct(a, t)})</span><span><span class="dot d-r"></span>${lr}: <b>${fmt(r)}</b> (${pct(r, t)})</span></div>`;
}
function renderSem(T){
  document.getElementById('sem-cards').innerHTML =
    `<div class="card sem-card"><h3>Sin gestión del asesor</h3><p>Horas desde que el aspirante ingresó al CRM.</p><div class="big">${fmt(T.sg)}</div>${barra(T.sgv, T.sga, T.sgr)}${ley(T.sgv, T.sga, T.sgr, `Menos de ${P.nA} h`, `${P.nA} a ${P.nR} h`, `Más de ${P.nR} h`)}</div>` +
    `<div class="card sem-card"><h3>En seguimiento</h3><p>Días desde la última gestión del asesor.</p><div class="big">${fmt(T.act)}</div>${barra(T.actv, T.acta, T.actr)}${ley(T.actv, T.acta, T.actr, `Menos de ${P.sA} días`, `${P.sA} a ${P.sR} días`, `Más de ${P.sR} días`)}</div>`;
}

const SV = (v, a, r) => [v, a, r].map((x, i) => x ? `<span class="${"var"[i]}">${fmt(x)}</span>` : `<span class="z">0</span>`).join(" ");
const DV = '<span class="dot d-v"></span>', DA = '<span class="dot d-a"></span>', DR = '<span class="dot d-r"></span>';
const fD = v => v == null || isNaN(v) ? '—' : v.toLocaleString('es-CO', { maximumFractionDigits: 1 });
const fP = v => v == null || isNaN(v) ? '—' : (100 * v).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' %';
function COLS(){ return [['n', 'Aspirantes', 'n'],
  ['sg', 'No gestionados', 'n', 1], ['psg', '% no gestionados', 'p'], ['sgv', DV + '< ' + P.nA + ' h', 'n'], ['sga', DA + P.nA + '–' + P.nR + ' h', 'n'], ['sgr', DR + '> ' + P.nR + ' h', 'n'],
  ['act', 'En seguimiento', 'n', 1], ['pact', '% en seguimiento', 'p'], ['actv', DV + '< ' + P.sA + ' d', 'n'], ['acta', DA + P.sA + '–' + P.sR + ' d', 'n'], ['actr', DR + '> ' + P.sR + ' d', 'n'], ['dsg', 'Días sin gestión (prom.)', 'd'],
  ['dpri', 'Días a 1.ª gestión (prom.)', 'd', 1], ['cer', 'Cerrados', 'n', 1], ['conv', 'Convertidos', 'n']] }
function celda(m, [k, , t, grp]){ const v = m[k], g = grp ? ' grp' : '';
  if (t === 'p') return `<td class="r${g}">${fP(v)}</td>`;
  if (t === 'd') return `<td class="r${g}">${fD(v)}</td>`;
  const col = { sgv: 'v', sga: 'a', sgr: 'r', actv: 'v', acta: 'a', actr: 'r' }[k];
  if (col) return `<td class="r${g}">${v ? `<span class="${col}">${fmt(v)}</span>` : '<span class="z">—</span>'}</td>`;
  return `<td class="r${g}">${fmt(v)}</td>` }
const TSORT = { prog: { col: 'rj', dir: -1 }, own: { col: 'rj', dir: -1 } }, OPEN = { prog: {}, own: {} };
const NIVELES = { prog: ['tipo', 'prog'], own: ['resp', 'prog'] };
let ROWS = [];
function ordenarT(which, col){ const s = TSORT[which]; s.dir = s.col === col ? -s.dir : -1; s.col = col; renderTree(which) }
const normq = x => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function renderTree(which){
  const lv = NIVELES[which], q = normq(document.getElementById('q-' + which).value);
  const ok = r => !q || normq(lv.map(l => r[l]).join(' ')).includes(q);
  const root = { t: Z(), ch: {} };
  ROWS.filter(ok).forEach(r => { let n = root; sumar(n.t, r);
    lv.forEach(l => { n = n.ch[r[l]] = n.ch[r[l]] || { t: Z(), ch: {} }; sumar(n.t, r) }) });
  const s = TSORT[which], cols = COLS();
  document.getElementById(which + '-head').innerHTML = '<tr><th>' + (which === 'prog' ? 'Nivel / programa' : 'Responsable / programa') + '</th>' +
    cols.map(([c, l, , grp]) => `<th class="r sortable${grp ? ' grp' : ''}${s.col === c ? ' sort-act' : ''}" onclick="ordenarT('${which}','${c}')">${l}${s.col === c ? (s.dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('') + '</tr>';
  const cmp = (a, b) => { const x = a.m[s.col], y = b.m[s.col]; if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return s.dir * (x - y) || a.k.localeCompare(b.k, 'es') };
  let h = '';
  const walk = (n, d, pid) => Object.entries(n.ch).map(([k, v]) => ({ k, v, m: MT(v.t) })).sort(cmp).forEach(({ k, v, m }) => {
    const id = pid + '__' + k.replace(/\W/g, '_'), hoja = d === lv.length - 1, open = q ? true : !!OPEN[which][id];
    h += `<tr class="${d === 0 ? 'lv1' : 'lv3'}"${hoja ? '' : ` onclick="tog('${which}','${id}')"`}><td>${hoja ? '' : `<span class="tog${open ? ' open' : ''}">▶</span>`}${esc(k)}</td>` + cols.map(c => celda(m, c)).join('') + '</tr>';
    if (!hoja && open) walk(v, d + 1, id) });
  walk(root, 0, which);
  h += '<tr class="tr-total"><td>Total</td>' + cols.map(c => celda(MT(root.t), c)).join('') + '</tr>';
  document.getElementById(which + '-body').innerHTML = h;
}
function tog(which, id){ OPEN[which][id] = !OPEN[which][id]; renderTree(which) }
function ordenar(which, col){ const s = SORT[which]; s.dir = s.col === col ? -s.dir : -1; s.col = col; render() }
function expandAll(which, on){ OPEN[which] = {}; if (on) ROWS.forEach(r => { OPEN[which][which + '__' + String(r[NIVELES[which][0]]).replace(/\W/g, '_')] = true }); renderTree(which) }

// ── Gestión por estado ───────────────────────────────────────────────
function renderEst(rows){
  const E = {}; ETAPAS.forEach(([k]) => E[k] = { n: 0, v: 0, a: 0, r: 0, hs: 0, nh: 0, pri: 0, np: 0, canal: {} });
  rows.filter(r => r._c.g === 'sg' || r._c.g === 'act').forEach(r => {
    const it = intento(r.int);
    const k = r.est === 'No contactado' ? 'nc' : !it.n ? 'pg' : 'i' + Math.min(it.n, 5), e = E[k];
    e.n++; e[r._c.s]++;
    // Días sin gestión: desde la última gestión; si nunca la tuvo, desde que ingresó
    if (r.n && !isNaN(r.g2)) { e.hs += (S.now - r.g2) / 864e5; e.nh++ } else if (!r.n) { e.hs += (S.now - r.t) / 864e5; e.nh++ }
    if (r.n && !isNaN(r.g1)) { e.pri += Math.max(0, (r.g1 - r.t) / 864e5); e.np++ }
    if (it.canal) e.canal[it.canal] = (e.canal[it.canal] || 0) + 1 });
  const tot = Object.values(E).reduce((a, e) => a + e.n, 0), max = Math.max(1, ...Object.values(E).map(e => e.n));
  const seg = ['i1', 'i2', 'i3', 'i4', 'i5'].reduce((a, k) => a + E[k].n, 0);
  const masDe1 = seg - E.i1.n;
  document.getElementById('est-note').innerHTML = seg
    ? `De los <b>${fmt(seg)}</b> aspirantes en seguimiento, <b>${fmt(E.i1.n)} (${pct(E.i1.n, seg)})</b> siguen en el primer intento; solo ${fmt(masDe1)} (${pct(masDe1, seg)}) pasaron a un segundo intento o más. Además hay ${fmt(E.pg.n)} por gestionar, sin ningún intento.`
    : 'Sin aspirantes abiertos con estos filtros.';
  const pc = (x, n) => n ? ' · ' + (100 * x / n).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' %' : '';
  document.getElementById('est-body').innerHTML = ETAPAS.map(([k, est, det]) => { const e = E[k];
    const canal = Object.entries(e.canal).sort((a, b) => b[1] - a[1]).map(([c, n]) => c + ' ' + fmt(n)).join(' · ');
    const lim = k === 'pg' ? [`< ${P.nA} h`, `${P.nA}–${P.nR} h`, `> ${P.nR} h`] : [`< ${P.sA} d`, `${P.sA}–${P.sR} d`, `> ${P.sR} d`];
    return `<tr><td><span class="e-n">${est}</span><span class="e-s">${det}${canal ? ' · ' + canal : ''}</span></td>` +
      `<td><div class="e-bar"><i style="width:${100 * e.n / max}%"></i><b>${fmt(e.n)} <span>· ${pct(e.n, tot)}</span></b></div></td>` +
      `<td>${barra(e.v, e.a, e.r)}<div class="sem-ley"><span><span class="dot d-v"></span>${lim[0]}: <b>${fmt(e.v)}</b>${pc(e.v, e.n)}</span><span><span class="dot d-a"></span>${lim[1]}: <b>${fmt(e.a)}</b>${pc(e.a, e.n)}</span><span><span class="dot d-r"></span>${lim[2]}: <b>${fmt(e.r)}</b>${pc(e.r, e.n)}</span></div></td>` +
      `<td class="r">${e.nh ? fD(e.hs / e.nh) : '—'}</td><td class="r">${e.np ? fD(e.pri / e.np) : '—'}</td></tr>` }).join('') +
    `<tr class="tr-total"><td>Total abiertos</td><td>${fmt(tot)}</td><td></td><td></td><td></td></tr>`;
}

function renderAdm(rows){
  const G = {}; rows.forEach(r => addAdm(G[r.resp] || (G[r.resp] = AZ()), r));
  const T = rows.reduce(addAdm, AZ());
  const st = (l, v, s) => `<div class="stat"><div class="stat-l">${l}</div><div class="stat-n">${v}</div>${s ? `<div class="stat-s">${s}</div>` : ''}</div>`;
  document.getElementById('adm-kpi').innerHTML = '<div class="stats-row">' +
    st('Admisiones', fmt(T.n), 'Del periodo 2027-1, creadas en el rango') +
    st('Abiertas', fmt(T.ab), `Pre inscrito ${fmt(T.pre)} · Inscrito ${fmt(T.ins)} · Admitido ${fmt(T.adm)}`) +
    st('Abiertas en rojo', fmt(T.r), `Más de ${P.sR} días sin cambios`) + '</div>' +
    `<div class="card sem-card" style="margin-bottom:var(--space-4)"><h3>Admisiones abiertas</h3><p>Días desde la última modificación del registro.</p>${barra(T.v, T.a, T.r)}${ley(T.v, T.a, T.r, `Menos de ${P.sA} días`, `${P.sA} a ${P.sR} días`, `Más de ${P.sR} días`)}</div>`;
  // Por etapa (fase de la admisión)
  const FASES = ['Pre inscrito', 'Inscrito', 'Admitido', 'Matriculado'], FE = {};
  rows.forEach(r => { const f = r.fase || '(Sin fase)', e = FE[f] || (FE[f] = { n: 0, ab: 0, v: 0, a: 0, r: 0, des: 0, prox: 0, ds: 0, nd: 0 }); e.n++;
    if (/Descartado/i.test(r.eg || '')) e.des++; else if (/Próxima oportunidad/i.test(r.eg || '')) e.prox++;
    if (admAbierta(r)) { e.ab++; const s = admSem(r); if (s) e[s]++; if (!isNaN(r.tm)) { e.ds += (S.now - r.tm) / 864e5; e.nd++ } } });
  const fOrd = [...FASES.filter(f => FE[f]), ...Object.keys(FE).filter(f => !FASES.includes(f)).sort()];
  const fMax = Math.max(1, ...fOrd.map(f => FE[f].n)), pcA = (x, n) => n ? ' · ' + (100 * x / n).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' %' : '';
  document.getElementById('ae-body').innerHTML = fOrd.map(f => { const e = FE[f], ab = FASES_AB.includes(f);
    return `<tr><td><span class="e-n">${esc(f)}</span>${f === 'Matriculado' ? '<span class="e-s">Cierre del proceso</span>' : ''}</td>` +
      `<td><div class="e-bar"><i style="width:${100 * e.n / fMax}%"></i><b>${fmt(e.n)} <span>· ${pct(e.n, T.n)}</span></b></div></td>` +
      `<td>${ab && e.ab ? `<b>${fmt(e.ab)}</b>${barra(e.v, e.a, e.r)}<div class="sem-ley"><span><span class="dot d-v"></span>< ${P.sA} d: <b>${fmt(e.v)}</b>${pcA(e.v, e.ab)}</span><span><span class="dot d-a"></span>${P.sA}–${P.sR} d: <b>${fmt(e.a)}</b>${pcA(e.a, e.ab)}</span><span><span class="dot d-r"></span>> ${P.sR} d: <b>${fmt(e.r)}</b>${pcA(e.r, e.ab)}</span></div>` : '—'}</td>` +
      `<td class="r">${ab ? fmt(e.des) : '—'}</td><td class="r">${ab ? fmt(e.prox) : '—'}</td><td class="r">${e.nd ? fD(e.ds / e.nd) : '—'}</td></tr>` }).join('') +
    `<tr class="tr-total"><td>Total</td><td>${fmt(T.n)}</td><td>${fmt(T.ab)}</td><td></td><td></td><td></td></tr>`;
  document.getElementById('adm-note').textContent =`Matriculados: ${fmt(T.mat)}. Descartadas, en próxima oportunidad o canceladas: ${fmt(T.cer)}.`;
  const ACOLS = [['n','Admisiones'],['ab','Abiertas',1],['pre','Pre inscrito'],['ins','Inscrito'],['adm','Admitido'],['r','Semáforo',1],['mat','Matriculados',1],['cer','Cerradas sin matrícula']];
  const s = SORT.a;
  const lista = Object.entries(G).sort((a, b) => (a[1][s.col] - b[1][s.col]) * s.dir || a[0].localeCompare(b[0], 'es'));
  document.getElementById('a-head').innerHTML = '<tr><th>Responsable</th>' + ACOLS.map(([c, l, grp]) =>
    `<th class="r sortable${grp ? ' grp' : ''}${s.col === c ? ' sort-act' : ''}" onclick="ordenar('a','${c}')">${l}</th>`).join('') + '</tr>';
  const fila = (nom, e, cls) => `<tr class="${cls || ''}"><td>${esc(nom)}</td><td class="r">${fmt(e.n)}</td><td class="r grp">${fmt(e.ab)}</td><td class="r">${fmt(e.pre)}</td><td class="r">${fmt(e.ins)}</td><td class="r">${fmt(e.adm)}</td>` +
    `<td class="r grp">${SV(e.v, e.a, e.r)}</td><td class="r grp">${fmt(e.mat)}</td><td class="r">${fmt(e.cer)}</td></tr>`;
  document.getElementById('a-body').innerHTML = lista.map(([k, e]) => fila(k, e)).join('') + fila('Total', T, 'tr-total');
  document.getElementById('nota-adm').innerHTML =
    `<b>Por etapa</b>: fase actual de la admisión en el CRM. "En seguimiento" son las abiertas de esa fase; descartadas y en próxima oportunidad salen del estado de gestión. ` +
    `<b>Abiertas</b>: fase Pre inscrito, Inscrito o Admitido y un estado de gestión que no sea descartado ni próxima oportunidad. ` +
    `<b>Semáforo</b>: días desde la hora de modificación del registro; verde menos de ${P.sA} días, amarillo de ${P.sA} a ${P.sR}, rojo más de ${P.sR}. ` +
    `Ojo: la integración también modifica las admisiones (por ejemplo al cambiar de fase), así que un registro puede verse en verde sin que el asesor lo haya tocado. El CRM no guarda historial del estado de gestión de las admisiones. ` +
    `<b>Cerradas sin matrícula</b>: canceladas, descartadas o en próxima oportunidad. El rango de fechas y los filtros se aplican sobre la fecha de creación de la admisión.`;
}

function notaAsp(){
  return `<b>Gestión del asesor</b>: cualquier cambio de estado, detalle o intento de contacto que un asesor registra en el CRM (historial de Intentos de contacto). ` +
    `No cuentan los cambios automáticos de la integración ni los de la IA (usuario CRM UCatolicaCO) ni los del usuario Mercadeo Comunicaciones y Admisiones. ` +
    `<b>Sin gestión</b>: aspirante abierto sin ningún cambio de un asesor; el semáforo cuenta horas calendario desde que ingresó (verde menos de ${P.nA} h, amarillo de ${P.nA} a ${P.nR} h, rojo más de ${P.nR} h). Puede tener ya un primer contacto de la IA. ` +
    `<b>En seguimiento</b>: aspirante abierto con al menos una gestión; el semáforo cuenta días desde la última (verde menos de ${P.sA}, amarillo de ${P.sA} a ${P.sR}, rojo más de ${P.sR}). ` +
    `<b>Convertido</b>: aspirante con admisión creada (en cualquier fase). <b>Abierto</b>: no está descartado, no está en próxima oportunidad y no tiene admisión creada. ` +
    `<b>Días sin gestión (prom.)</b>: promedio de días desde la última gestión de los que están en seguimiento. <b>Días a 1.ª gestión (prom.)</b>: promedio de días entre el ingreso y la primera gestión del asesor. <b>Cerrados</b>: descartados o en próxima oportunidad. <b>Convertidos</b>: con admisión creada. <b>Responsable</b>: propietario actual del aspirante; la gestión puede haberla hecho otra persona. Las fechas y filtros se aplican sobre la fecha de ingreso del aspirante.`;
}
