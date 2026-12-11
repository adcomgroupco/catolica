/* Resumen de Católica: dibuja lo importante de Pauta y Gestión comercial. Todo el cálculo está en datos-catolica.js.
   Respeta las reglas de Pauta: branding y eventos solo suman a la inversión (con su desglose) y educación continua no entra. */
const { fCOP, fN, fP, div, fDate, days, addDays, weekStart, todayISO, cls, bgc, difCls, esc } = CATOLICA.util;
const fD = n => (n === null || !isFinite(n)) ? '—' : n.toLocaleString('es-CO', {maximumFractionDigits:1});
const { opt, RAW, FUE, PERIODOS, META_PER, Z, M, add, entradas, filasRango, metaMensual, brand } = CATOLICA.pauta;
const SEM = CATOLICA.sem;
const FUENTES = ['Pauta', 'Orgánico', 'Otras fuentes'], KF = { 'Pauta': 'p', 'Orgánico': 'o', 'Otras fuentes': 'x' };
let QUICK = 'mes', HAY_SEM = true;
const CH = {};
const $ = id => document.getElementById(id);
const fail = msg => { $('ld-msg').textContent = msg };
// La gestión comercial es opcional: si su pestaña no existe todavía, el resto del Resumen se muestra igual
Promise.all([CATOLICA.cargar('pauta'), CATOLICA.cargar('sem').then(() => true, () => false)])
  .then(([, sem]) => { HAY_SEM = sem; prepare(); $('loading').style.display = 'none' }).catch(e => fail(e.message));

function prepare(){
  const ts = SEM.S.ultima;
  const t = new Date().toLocaleString('es-CO', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});
  $('last-upd').textContent = 'Datos cargados: ' + t + (ts ? ' · CRM de gestión: ' + ts : '');
  $('last-upd-side').textContent = t;
  if(!HAY_SEM){ $('sec-gestion').style.display = 'none'; $('nav-gestion').style.display = 'none'; document.querySelector('[data-pg="s"]').style.display = 'none' }
  const q = [['mes', 'Este mes'], ['30', 'Últimos 30 días'], ['sem', 'Esta semana']];
  $('quick').innerHTML = q.map(([k, l]) => `<button class="qbtn" data-q="${k}" onclick="setQuick('${k}')">${l}</button>`).join('');
  const qs = new URLSearchParams(location.search);
  if(qs.get('desde') && qs.get('hasta')){ $('f-desde').value = qs.get('desde'); $('f-hasta').value = qs.get('hasta'); QUICK = '';
    if(qs.get('nivel')) $('f-nivel').value = qs.get('nivel'); render() }
  else setQuick('mes');
}
function setQuick(k){
  const hoy = todayISO(); let a, b = hoy;
  if(k === '30') a = addDays(hoy, -29); else if(k === 'mes') a = hoy.slice(0, 8) + '01'; else a = weekStart(hoy);
  $('f-desde').value = a; $('f-hasta').value = b; QUICK = k; render() }
function onDate(){ QUICK = ''; render() }
function resetFilters(){ $('f-nivel').value = ''; setQuick('mes') }
const F = () => ({ desde: $('f-desde').value, hasta: $('f-hasta').value, niv: $('f-nivel').value, medio: '', grp: '', prog: '' });
const semF = (f, niv = f.niv) => ({ de: f.desde, ha: f.hasta, tipo: niv, resp: '', fu: '', prog: null });

function bar(p, lbl){ if(p === null) return '';
  return `<div class="kpi-bwrap"><div class="kpi-brow"><span>${lbl}</span><span class="${cls(p)}">${fP(p)}</span></div><div class="kpi-bar"><div class="kpi-bfill ${bgc(p)}" style="width:${Math.min(p*100,100)}%"></div></div></div>` }
const stack = e => { const t = e.v + e.a + e.r; if(!t) return '<div class="stack"></div>';
  return `<div class="stack" title="Verde ${e.v} · Amarillo ${e.a} · Rojo ${e.r}"><i class="v" style="width:${e.v/t*100}%"></i><i class="a" style="width:${e.a/t*100}%"></i><i class="r" style="width:${e.r/t*100}%"></i></div>` };
const sumar = f => M(entradas(f).reduce((a, e) => add(a, e), Z()));
const z0 = n => fN(n) === '—' ? 0 : fN(n);

function render(){
  const f = F(); if(!f.desde || !f.hasta) return;
  document.querySelectorAll('.qbtn[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === QUICK));
  opt.metaTotal = false;   // las metas se toman proporcionales a los días elegidos
  const T = sumar(f), B = brand(f).tot;
  $('rango-note').textContent = `${fDate(f.desde)} – ${fDate(f.hasta)} ${f.hasta.slice(0,4)} · ${days(f.desde, f.hasta)} días`;
  const qs = new URLSearchParams({ desde: f.desde, hasta: f.hasta, meta: 'rango' }); if(f.niv) qs.set('nivel', f.niv);
  const dest = { p: 'tablero-catolica.html?', g: 'tablero-catolica-general.html?', s: 'semaforo-gestion-catolica.html?' };
  $('ver-pauta').href = dest.p + qs; $('ver-gen').href = dest.g + qs; $('ver-sem').href = dest.s + qs;
  document.querySelectorAll('[data-pg]').forEach(a => a.href = dest[a.dataset.pg] + qs);
  const FU = fuentes(f);
  renderFuentes(FU); renderKPIs(T, B); renderFunnel(T); if(HAY_SEM) renderGestion(f); renderNivel(f); renderMes(FU, f); renderPeriodos(f);
}
// leads y matrículas del CRM de todas las fuentes, en el rango y nivel elegidos
function fuentes(f){
  const T = Object.fromEntries(FUENTES.map(k => [k, { lc: 0, mat: 0 }])), MES = {};
  FUE.filter(r => r.d >= f.desde && r.d <= f.hasta && (!f.niv || r.niv === f.niv)).forEach(r => {
    const m = r.d.slice(0, 7); MES[m] = MES[m] || Object.fromEntries(FUENTES.map(k => [k, { lc: 0, mat: 0 }]));
    [T[r.fu], MES[m][r.fu]].forEach(x => { x.lc += r.lc; x.mat += r.mat }) });
  return { T, MES };
}
function renderFuentes({ T }){
  const tl = FUENTES.reduce((a, k) => a + T[k].lc, 0), tm = FUENTES.reduce((a, k) => a + T[k].mat, 0);
  const barra = (key, tot) => '<div class="stack fu">' + FUENTES.map(k => `<i class="${KF[k]}" style="width:${tot ? T[k][key] / tot * 100 : 0}%" title="${k}: ${z0(T[k][key])}"></i>`).join('') + '</div>';
  const fila = (k, v, pc) => `<div class="fu-row"><span class="sq ${KF[k]}"></span>${k}<b>${z0(v)}</b><span class="pc">${fP(pc)}</span></div>`;
  const card = (tit, tot, key) => `<div class="card fu-card"><div class="stat-l">${tit}</div><div class="stat-n">${fN(tot)}</div>${barra(key, tot)}${FUENTES.map(k => fila(k, T[k][key], div(T[k][key], tot))).join('')}</div>`;
  const conv = `<div class="card fu-card"><div class="stat-l">Conversión lead → matrícula</div><div class="stat-n">${fP(div(tm, tl))}</div><div class="stack fu" style="visibility:hidden"></div>` +
    FUENTES.map(k => `<div class="fu-row"><span class="sq ${KF[k]}"></span>${k}<b>${fP(div(T[k].mat, T[k].lc))}</b></div>`).join('') + '</div>';
  $('fuente-cards').innerHTML = card('Leads CRM · todas las fuentes', tl, 'lc') + card('Matrículas · todas las fuentes', tm, 'mat') + conv;
}
function renderKPIs(T, B){
  const cplMeta = div(T.ppto, T.lm), inv = T.inv + B.inv;
  const hero = (l, v, sub, extra) => `<div class="stat"><div class="stat-l">${l}</div><div class="stat-n">${v}</div>${sub ? `<div class="stat-s">${sub}</div>` : ''}${extra || ''}</div>`;
  const st = (l, v, sub) => `<div class="stat"><div class="stat-l">${l}</div><div class="stat-n">${v}</div>${sub ? `<div class="stat-s">${sub}</div>` : ''}</div>`;
  $('kpi-grid').innerHTML =
    '<div class="stats-hero">' + [
      hero('Inversión en pauta', fCOP(inv), `conversión ${fCOP(T.inv)} · branding y eventos ${fCOP(B.inv)}`, bar(div(inv, T.ppto + B.ppto), 'Ejecución vs presupuesto ' + fCOP(T.ppto + B.ppto))),
      hero('Leads CRM de pauta', fN(T.lc), `<span class="${difCls(T.dif)}">${T.dif === null ? '' : (T.dif > 0 ? '+' : '') + fP(T.dif) + ' vs plataforma'}</span>`, bar(T.cumL, 'Meta ' + fN(T.lm))),
      hero('Matrículas de pauta', '<span class="ad-fill">' + fN(T.mat) + '</span>', fP(T.conv) + ' de los leads CRM de pauta', bar(T.cumM, 'Meta ' + fN(T.mm))),
    ].join('') + '</div>' +
    '<div class="stats-row">' + [
      st('CPL de pauta', fCOP(T.cplC), cplMeta ? 'CPL meta ' + fCOP(cplMeta) : ''),
      st('Costo por matrícula de pauta', fCOP(T.cpm), (T.mm ? 'meta ' + fCOP(div(T.ppto, T.mm)) + ' · ' : '') + 'con branding y eventos ' + fCOP(div(inv, T.mat))),
      st('Admitidos de pauta', fN(T.adm), fP(div(T.adm, T.lc)) + ' de los leads CRM de pauta'),
    ].join('') + '</div>';
}
function renderFunnel(T){
  const cplMeta = div(T.ppto, T.lm), cpmMeta = div(T.ppto, T.mm);
  const steps = [['Leads plataforma', T.lp, '', null], ['Leads CRM', T.lc, T.lp ? fP(div(T.lc, T.lp)) + ' de plataforma' : '', cplMeta],
    ['Pre-inscritos', T.pre, fP(div(T.pre, T.lc)) + ' de leads CRM', null], ['Inscritos', T.ins, fP(div(T.ins, T.pre)) + ' de pre-inscritos', null],
    ['Admitidos', T.adm, fP(div(T.adm, T.ins)) + ' de inscritos', null], ['Matriculados', T.mat, fP(div(T.mat, T.adm)) + ' de admitidos', cpmMeta]];
  const mx = Math.max(...steps.map(s => s[1]), 1);
  const costo = (v, meta) => { const c = div(T.inv, v); if(c === null) return '<span class="t-mute">—</span>';
    const k = meta ? (c <= meta ? 't-pos' : c <= meta * 1.25 ? 't-mid' : 't-neg') : '';
    return `<b class="${k}">${fCOP(c)}</b>${meta ? `<span class="t-mute">meta ${fCOP(meta)}</span>` : ''}` };
  $('funnel').innerHTML =
    '<div class="f-row f-head"><div></div><div></div><div class="f-val"><span>Volumen</span><span>Tasa vs etapa anterior</span></div><div class="f-cost"><span>Costo por etapa</span></div></div>' +
    steps.map(([l, v, c, meta], i) => `<div class="f-row"><div class="f-lbl">${l}</div>
    <div class="f-track"><div class="f-fill${i === steps.length - 1 ? ' dark' : ''}" style="width:${Math.max(v/mx*100, .4)}%"></div></div>
    <div class="f-val"><b>${fN(v)}</b><span class="t-mute">${c}</span></div><div class="f-cost">${costo(v, meta)}</div></div>`).join('');
}
// aspirantes y admisiones abiertos del rango (todas las fuentes), con el semáforo de la página de gestión
function gestion(f, niv = f.niv){
  const ff = semF(f, niv), leads = SEM.marcar(SEM.ASP.filter(r => SEM.pasa(r, ff))), adm = SEM.ADM.filter(r => SEM.pasa(r, ff));
  const T = SEM.MT(leads.reduce(SEM.sumar, SEM.Z())), A = adm.reduce(SEM.addAdm, SEM.AZ());
  const L = { ab: T.sg + T.act, v: T.sgv + T.actv, a: T.sga + T.acta, r: T.sgr + T.actr };
  const abiertas = adm.filter(r => SEM.admAbierta(r) && !isNaN(r.tm));
  A.dsm = abiertas.length ? abiertas.reduce((a, r) => a + (SEM.S.now - r.tm) / 864e5, 0) / abiertas.length : null;
  return { T, L, A };
}
function renderGestion(f){
  const { T, L, A } = gestion(f);
  const leg = e => `<div class="leg"><span><span class="dot d-v"></span><b>${z0(e.v)}</b> verde</span><span><span class="dot d-a"></span><b>${z0(e.a)}</b> amarillo</span><span><span class="dot d-r"></span><b>${z0(e.r)}</b> rojo</span></div>`;
  const linea = (l, v) => `<div class="linea"><span>${l}</span><b>${v}</b></div>`;
  const rojo = '<span style="font-size:18px;letter-spacing:0;font-weight:400;color:var(--tinta-secundaria)">en rojo</span>';
  $('gest').innerHTML =
    `<div class="card"><h3>Aspirantes abiertos</h3><p class="nota">${z0(L.ab)} de ${z0(T.n)} · todas las fuentes</p>
      <div class="grande">${z0(L.r)} ${rojo}</div>${stack(L)}${leg(L)}
      <div style="margin-top:var(--space-4)">${linea('Sin gestión del asesor', z0(T.sg))}${linea('En rojo sin gestión del asesor', z0(T.sgr))}
      ${linea('En seguimiento', z0(T.act))}${linea('Días sin gestión (promedio)', fD(T.dsg))}</div></div>` +
    `<div class="card"><h3>Admisiones abiertas</h3><p class="nota">${z0(A.ab)} de ${z0(A.n)}</p>
      <div class="grande">${z0(A.r)} ${rojo}</div>${stack(A)}${leg(A)}
      <div style="margin-top:var(--space-4)">${linea('Matriculadas', z0(A.mat))}${linea('Cerradas sin matrícula', z0(A.cer))}${linea('Días sin movimiento (promedio)', fD(A.dsm))}</div></div>`;
}
function renderNivel(f){
  const cols = [['inv','Inversión','cop'],['cumI','Ejec. ppto','cum'],['lc','Leads CRM pauta','n'],['cplC','CPL pauta','cop'],['cumL','Cumpl. leads','cum'],['mat','Matrículas pauta','n'],['cpm','Costo / mat.','cop'],['cumM','Cumpl. mat.','cum'],
    ['lcNo','Leads orgánico y otras','n'],['matNo','Matrículas orgánico y otras','n'],['rojo','Aspirantes en rojo','n']];
  const fm = (v, t) => t === 'cop' ? fCOP(v) : t === 'cum' ? (v === null ? '<span class="t-mute">—</span>' : `<span class="${cls(v)}">${fP(v)}</span>`) : fN(v);
  const niveles = f.niv ? [f.niv] : ['Pregrado', 'Posgrado'];
  const fila = niv => { const T = sumar({ ...f, niv });
    T.rojo = HAY_SEM ? gestion(f, niv).T.rj : 0;
    T.lcNo = 0; T.matNo = 0;
    FUE.filter(r => r.d >= f.desde && r.d <= f.hasta && r.niv === niv && r.fu !== 'Pauta').forEach(r => { T.lcNo += r.lc; T.matNo += r.mat });
    return T };
  const rows = niveles.map(n => [n, fila(n)]);
  const tot = M(rows.reduce((a, [, T]) => { add(a, T); ['rojo', 'lcNo', 'matNo'].forEach(k => a[k] = (a[k] || 0) + T[k]); return a }, { ...Z(), rojo: 0, lcNo: 0, matNo: 0 }));
  const cs = HAY_SEM ? cols : cols.filter(c => c[0] !== 'rojo');
  $('nivel-head').innerHTML = '<tr><th>Nivel</th>' + cs.map(c => `<th class="r">${c[1]}</th>`).join('') + '</tr>';
  const tr = (n, T, total) => `<tr${total ? ' class="tr-total"' : ''}><td>${esc(n)}</td>` + cs.map(([k, , t]) => `<td class="r">${fm(T[k], t)}</td>`).join('') + '</tr>';
  $('nivel-body').innerHTML = rows.map(([n, T]) => tr(n, T)).join('') + (rows.length > 1 ? tr('Total', tot, true) : '');
}
const mk = (id, cfg) => { if(CH[id]) CH[id].destroy(); CH[id] = new Chart($(id), cfg) };
const MES_N = ['', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
function renderMes({ MES }, f){
  const ks = Object.keys(MES).sort(), labels = ks.map(k => MES_N[+k.slice(5, 7)] + ' ' + k.slice(2, 4)), C = ADC.c;
  const col = { 'Pauta': C.sumi, 'Orgánico': C.organico, 'Otras fuentes': C.borde };
  const base = { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' } } };
  const apilada = (key, id) => mk(id, { type: 'bar', data: { labels, datasets: FUENTES.map(k => ({ label: k, data: ks.map(m => MES[m][k][key]), backgroundColor: col[k], stack: 's', maxBarThickness: 36 })) },
    options: { ...base, plugins: { ...base.plugins, tooltip: { callbacks: { label: c => c.dataset.label + ': ' + fN(c.raw) } } },
      scales: { x: { stacked: true, grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true } }, y: { stacked: true, beginAtZero: true, border: { display: false }, ticks: { maxTicksLimit: 5 } } } } });
  apilada('lc', 'chart-fu-l'); apilada('mat', 'chart-fu-m');
  // inversión por mes: campañas de conversión y, aparte, branding y eventos (la misma inversión del KPI)
  const inv = {}, bra = {};
  filasRango(f).forEach(r => { const m = r.d.slice(0, 7); inv[m] = (inv[m] || 0) + r.inv });
  brand(f).rows.forEach(r => { const m = r.d.slice(0, 7); bra[m] = (bra[m] || 0) + r.inv });
  const km = [...new Set([...ks, ...Object.keys(inv), ...Object.keys(bra)])].sort();
  mk('chart-inv-m', { type: 'bar', data: { labels: km.map(k => MES_N[+k.slice(5, 7)] + ' ' + k.slice(2, 4)), datasets: [
      { label: 'Conversión', data: km.map(k => Math.round(inv[k] || 0)), backgroundColor: C.sec, stack: 'i', maxBarThickness: 36 },
      { label: 'Branding y eventos', data: km.map(k => Math.round(bra[k] || 0)), backgroundColor: C.borde, stack: 'i', maxBarThickness: 36 }] },
    options: { ...base, plugins: { ...base.plugins, tooltip: { callbacks: { label: c => c.dataset.label + ': ' + fCOP(c.raw) } } },
      scales: { x: { stacked: true, grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true } }, y: { stacked: true, beginAtZero: true, border: { display: false }, ticks: { maxTicksLimit: 5, callback: v => '$' + (v / 1e6).toLocaleString('es-CO') + 'M' } } } } });
}

// ═════ Ejecución de metas y comparación de periodos (el periodo solo se usa para las metas; las fechas del filtro no aplican) ═════
// Consumo, leads y etapas de pauta son de las campañas de conversión; branding y eventos y educación continua no entran
const METRICAS = [['inv', 'Consumo'], ['lc', 'Leads'], ['adm', 'Admitidos'], ['mat', 'Matrículas']];
const SOLO_PAUTA = m => m === 'inv' || m === 'adm';   // inversión y admitidos solo existen para pauta
const EJ = { ej: { m: 'lc', v: 'sem', fu: { 'Pauta': true, 'Orgánico': true, 'Otras fuentes': true } }, cmp: { m: 'lc', v: 'sem', fu: { 'Pauta': true, 'Orgánico': true, 'Otras fuentes': true } } };
let SER = null;
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const semanasDe = key => { const [ini, fin] = PERIODOS[key]; const out = []; let ws = weekStart(ini); while(ws <= fin){ out.push(ws); ws = addDays(ws, 7) } return out };
// valores semanales de un periodo: inversión y admitidos (pauta) y leads y matrículas por fuente (CRM)
function serie(key, niv){
  const [ini, fin] = PERIODOS[key], ws = semanasDe(key), n = ws.length, z = () => Array(n).fill(0);
  const S = { key, ws, inv: z(), adm: z(), lc: Object.fromEntries(FUENTES.map(k => [k, z()])), mat: Object.fromEntries(FUENTES.map(k => [k, z()])) };
  const idx = d => Math.round((Date.parse(weekStart(d)) - Date.parse(ws[0])) / 6048e5);
  RAW.forEach(r => { if(r.d < ini || r.d > fin || (niv && r.niv !== niv)) return; const i = idx(r.d); S.inv[i] += r.inv; S.adm[i] += r.adm });
  FUE.forEach(r => { if(r.d < ini || r.d > fin || (niv && r.niv !== niv)) return; const i = idx(r.d); S.lc[r.fu][i] += r.lc; S.mat[r.fu][i] += r.mat });
  return S;
}
function renderPeriodos(f){
  if(!PERIODOS[META_PER]){ $('sec-ejec').style.display = 'none'; $('sec-cmp').style.display = 'none'; return }
  const keys = Object.keys(PERIODOS).sort(), prev = keys[keys.indexOf(META_PER) - 1];
  const cur = serie(META_PER, f.niv), ant = prev ? serie(prev, f.niv) : null;
  // meta de pauta de cada semana: consumo y leads siguen la curva mensual del forecast (MENSUAL) repartida por días; matrículas, proporcional a los días
  const [ini, fin] = PERIODOS[META_PER]; opt.metaTotal = false;
  const meta = cur.ws.map(w => { const a = w < ini ? ini : w, b = addDays(w, 6) > fin ? fin : addDays(w, 6); const T = sumar({ ...f, desde: a, hasta: b }), mm = metaMensual(a, b, f.niv); return { inv: mm.pm, lc: mm.lmm, mat: T.mm, adm: null } });
  SER = { cur, ant, meta, n: cur.ws.filter(w => w <= todayISO()).length };
  $('sec-ejec').style.display = '';
  $('ej-tit').textContent = 'Ejecución de metas ' + META_PER;
  if(ant){ $('cmp-tit').textContent = `Comparación de periodos ${prev} vs ${META_PER}`; $('sec-cmp').style.display = '' } else $('sec-cmp').style.display = 'none';
  herramientas('ej'); herramientas('cmp'); pintarEj(); if(ant) pintarCmp();
}
function herramientas(id){
  const e = EJ[id], solo = SOLO_PAUTA(e.m);
  const b = (txt, on, fn, dis) => `<button class="qbtn${on ? ' on' : ''}"${dis ? ' disabled' : ''} onclick="${fn}">${txt}</button>`;
  $(id + '-tools').innerHTML = METRICAS.map(([k, l]) => b(l, e.m === k, `setEj('${id}','m','${k}')`)).join('') + '<span class="sep"></span>' +
    b('Semanal', e.v === 'sem', `setEj('${id}','v','sem')`) + b('Acumulado', e.v === 'acu', `setEj('${id}','v','acu')`) + '<span class="sep"></span>' +
    FUENTES.map(k => b(k, e.fu[k], `setEj('${id}','fu','${k}')`, solo && k !== 'Pauta')).join('');
}
function setEj(id, tipo, val){
  const e = EJ[id];
  if(tipo === 'm'){ e.m = val; if(SOLO_PAUTA(val)) FUENTES.forEach(k => e.fu[k] = k === 'Pauta') }
  else if(tipo === 'v') e.v = val;
  else { e.fu[val] = !e.fu[val]; if(!FUENTES.some(k => e.fu[k])) e.fu[val] = true }
  herramientas(id); id === 'ej' ? pintarEj() : pintarCmp();
}
const sel = e => SOLO_PAUTA(e.m) ? ['Pauta'] : FUENTES.filter(k => e.fu[k]);
const valSem = (S, m, k, i) => SOLO_PAUTA(m) ? S[m][i] : S[m][k][i];
const acum = (a, n) => { let s = 0; return a.map((v, i) => i < n ? (s += v) : null) };
const fmtM = m => m === 'inv' ? fCOP : fN;
const BASEC = () => ({ responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' } } });
const COL = () => ({ 'Pauta': ADC.c.sumi, 'Orgánico': ADC.c.organico, 'Otras fuentes': ADC.c.borde });
function pintarEj(){
  const e = EJ.ej, { cur, meta, n } = SER, W = cur.ws.length, c = COL(), fm = fmtM(e.m), acu = e.v === 'acu', ks = sel(e);
  const ejec = k => { const a = cur[e.m] ? (SOLO_PAUTA(e.m) ? cur[e.m] : cur[e.m][k]) : []; return acu ? acum(a, n) : a.map((v, i) => i < n ? v : null) };
  let mt = meta.map(x => x[e.m]), tieneMeta = mt.every(v => v !== null);
  if(tieneMeta && acu) mt = (() => { let s = 0; return mt.map(v => s += v) })();
  const ds = [];
  if(tieneMeta) ds.push({ type: 'bar', label: 'Meta de pauta', data: mt.map(v => Math.round(v)), backgroundColor: css('--piedra-borde') || '#d6d3cb', stack: 'meta', maxBarThickness: 22, order: 3 });
  ks.forEach(k => ds.push({ type: 'bar', label: k, data: ejec(k), backgroundColor: c[k], stack: 'ejec', maxBarThickness: 22, order: 2 }));
  if(tieneMeta && ks.includes('Pauta')){
    const ep = ejec('Pauta'), mx = Math.max(...mt), cump = ep.map((v, i) => v === null || !mt[i] || mt[i] < mx * .1 ? null : v / mt[i] * 100);   // sin cumplimiento en las semanas de arranque, con meta casi cero
    const col = v => v === null ? '#999' : v >= 70 ? css('--est-ok-barra') : v >= 50 ? css('--est-medio-barra') : css('--est-mal-barra');
    ds.push({ type: 'line', label: 'Cumplimiento de pauta', data: cump, yAxisID: 'y2', borderColor: c.Pauta, borderWidth: 1.5, tension: .25, order: 0, pointRadius: 4, pointBackgroundColor: cump.map(col), pointBorderColor: cump.map(col) });
  }
  const sc = { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: false, font: { size: 10 } } }, y: { beginAtZero: true, border: { display: false }, ticks: { maxTicksLimit: 6, callback: e.m === 'inv' ? v => '$' + (v / 1e6).toLocaleString('es-CO') + 'M' : undefined } } };
  if(ds.some(d => d.yAxisID)) sc.y2 = { position: 'right', beginAtZero: true, grid: { display: false }, border: { display: false }, ticks: { maxTicksLimit: 6, callback: v => v + '%' } };
  const b = BASEC();
  mk('chart-ej', { type: 'bar', data: { labels: cur.ws.map((w, i) => ['S' + (i + 1), fDate(w)]), datasets: ds },
    options: { ...b, plugins: { ...b.plugins, tooltip: { callbacks: { label: x => x.dataset.yAxisID ? x.dataset.label + ': ' + (x.raw === null ? '—' : x.raw.toLocaleString('es-CO', { maximumFractionDigits: 1 }) + '%') : x.dataset.label + ': ' + (x.raw === null ? '—' : fm(x.raw)) } } }, scales: sc } });
}
function pintarCmp(){
  const e = EJ.cmp, { cur, ant, n } = SER, c = COL(), fm = fmtM(e.m), acu = e.v === 'acu', ks = sel(e), W = cur.ws.length;
  const tot = (S, len) => Array.from({ length: len }, (_, i) => ks.reduce((a, k) => a + (i < S.ws.length ? valSem(S, e.m, k, i) : 0), 0));
  const tc = tot(cur, W), ta = tot(ant, W);
  const por = (S, k) => { const a = Array.from({ length: W }, (_, i) => i < S.ws.length ? valSem(S, e.m, k, i) : 0); return a };
  const ds = [];
  const alfa = h => (h && h.length === 7 ? h + '66' : h);
  ks.forEach(k => { const a = por(ant, k); ds.push({ type: 'bar', label: `${k} ${ant.key}`, data: acu ? acum(a, W) : a, backgroundColor: alfa(c[k]), stack: 'prev', maxBarThickness: 22, order: 3 }) });
  ks.forEach(k => { const a = por(cur, k); ds.push({ type: 'bar', label: `${k} ${cur.key}`, data: acu ? acum(a, n) : a.map((v, i) => i < n ? v : null), backgroundColor: c[k], stack: 'act', maxBarThickness: 22, order: 2 }) });
  // variación acumulada del periodo actual contra el anterior (siempre acumulada, aunque las barras sean semanales)
  const cc = acum(tc, n), ca = acum(ta, W), vr = cc.map((v, i) => v === null || !ca[i] ? null : (v / ca[i] - 1) * 100);
  const col = v => v === null ? '#999' : v >= 0 ? css('--est-ok-barra') : css('--est-mal-barra');
  ds.push({ type: 'line', label: 'Variación acumulada', data: vr, yAxisID: 'y2', borderColor: c.Pauta, borderWidth: 1.5, tension: .25, order: 0, pointRadius: 4, pointBackgroundColor: vr.map(col), pointBorderColor: vr.map(col) });
  const b = BASEC();
  mk('chart-cmp', { type: 'bar', data: { labels: cur.ws.map((w, i) => ['S' + (i + 1), fDate(w), ant.ws[i] ? fDate(ant.ws[i]) : '']), datasets: ds },
    options: { ...b, plugins: { ...b.plugins, tooltip: { callbacks: { label: x => x.dataset.yAxisID ? x.dataset.label + ': ' + (x.raw === null ? '—' : (x.raw >= 0 ? '+' : '') + x.raw.toLocaleString('es-CO', { maximumFractionDigits: 1 }) + '%') : x.dataset.label + ': ' + (x.raw === null ? '—' : fm(x.raw)) } } },
      scales: { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: false, font: { size: 10 } } }, y: { beginAtZero: true, border: { display: false }, ticks: { maxTicksLimit: 6, callback: e.m === 'inv' ? v => '$' + (v / 1e6).toLocaleString('es-CO') + 'M' : undefined } },
        y2: { position: 'right', grid: { display: false }, border: { display: false }, ticks: { maxTicksLimit: 6, callback: v => v + '%' } } } } });
}
