/* Datos de Católica: la única lectura de la hoja de datos y todos los cálculos de pauta, de todas las fuentes y de gestión.
   Los cuatro tableros (Resumen, Pauta, Todas las fuentes y Gestión comercial) usan este archivo y solo se ocupan de dibujar.
   CATOLICA.cargar('pauta' | 'gen' | 'sem', …) devuelve una promesa; luego se usan CATOLICA.pauta, CATOLICA.gen y CATOLICA.sem. */
const CATOLICA = (() => {
const SHEET_ID = '1uIBe2IadpAWIpVbqUp0RO8THfEw8Mjlrl_1VvORw_rs';
const MESES = ['','ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];

// ── Parsers y formato (compartidos) ──────────────────────────────────────────
function num(v){ if(typeof v === 'number') return isFinite(v) ? v : 0;
  const s = String(v ?? '').replace(/[$\s%]/g,''); if(!s) return 0;
  return parseFloat(s.indexOf(',') >= 0 ? s.replace(/\./g,'').replace(',','.') : s.replace(/\./g,'')) || 0 }
function iso(v){ const m = String(v||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if(m) return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  const i = String(v||'').match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  return i ? `${i[1]}-${i[2].padStart(2,'0')}-${i[3].padStart(2,'0')}` : '' }
function norm(s){ return String(s||'').trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'') }
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fCOP = n => (n && isFinite(n)) ? '$' + Math.round(n).toLocaleString('es-CO') : '—';
const fN = n => (n && isFinite(n)) ? (Math.abs(n) < 10 && n % 1 ? n.toLocaleString('es-CO',{maximumFractionDigits:1}) : Math.round(n).toLocaleString('es-CO')) : '—';
const fP = n => (n === null || !isFinite(n)) ? '—' : (n*100).toLocaleString('es-CO',{maximumFractionDigits:1}) + '%';
const div = (a,b) => b ? a/b : null;
const fDate = s => { const p = s.split('-'); return `${+p[2]} ${MESES[+p[1]]}` };
function days(a,b){ return Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1 }
function addDays(s,n){ const d = new Date(Date.parse(s) + n*864e5); return d.toISOString().slice(0,10) }
function weekStart(s){ const d = new Date(Date.parse(s)); const w = (d.getUTCDay() + 6) % 7; return addDays(s, -w) }
// Fecha-hora de la hoja (hora Bogotá) → milisegundos. Acepta dd/mm/aaaa hh:mm:ss y aaaa-mm-dd hh:mm:ss.
function ms(v){
  const s = String(v || '').trim(); let m;
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/))) return Date.UTC(+m[3], m[2]-1, +m[1], (+m[4]||0)+5, +m[5]||0, +m[6]||0);
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/))) return Date.UTC(+m[1], m[2]-1, +m[3], (+m[4]||0)+5, +m[5]||0, +m[6]||0);
  return NaN;
}
const diaBog = t => new Date(t - 5*36e5).toISOString().slice(0, 10);
const todayISO = () => diaBog(Date.now());   // fecha de hoy en Colombia
const fechaTxt = t => { const d = new Date(t - 5*36e5); return d.getUTCDate() + '/' + (d.getUTCMonth()+1) + '/' + d.getUTCFullYear() + ' ' + String(d.getUTCHours()).padStart(2,'0') + ':' + String(d.getUTCMinutes()).padStart(2,'0') };
function cls(p){ return p === null ? 't-mute' : p >= .8 ? 't-pos' : p >= .5 ? 't-mid' : 't-neg' }
function bgc(p){ return p >= .8 ? 'bg-pos' : p >= .5 ? 'bg-mid' : 'bg-neg' }
function difCls(d){ return d === null ? 't-mute' : Math.abs(d) <= .1 ? 't-pos' : Math.abs(d) <= .25 ? 't-mid' : 't-neg' }
const util = { SHEET_ID, MESES, num, iso, norm, esc, fCOP, fN, fP, div, fDate, days, addDays, weekStart, ms, diaBog, todayISO, fechaTxt, cls, bgc, difCls };

// ── Lectura de la hoja (CSV en la web, JSONP abriendo el archivo local) ──────
// src: { gid | sheet, tq }. Devuelve las filas sin el encabezado (conEnc: con él).
// En la web se lee CSV (trae todas las celdas). Abriendo el archivo local no hay CORS, así que se usa
// JSONP, que deja vacías las celdas de tipo distinto al resto de la columna.
let SEQ = 0;
function leer(src, conEnc){ return location.protocol.startsWith('http') ? leerCSV(src, conEnc) : leerJSONP(src, conEnc) }
function leerCSV({gid, sheet, tq}, conEnc){ return new Promise((ok, ko) => {
  const q = tq ? '&tq=' + encodeURIComponent(tq) : '';
  const u = sheet ? `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(sheet)}${q}&_=${Date.now()}`
    : `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&gid=${gid}&headers=1${q}&_=${Date.now()}`;
  Papa.parse(u, {download:true, header:false, skipEmptyLines:true, complete: r => ok(conEnc ? r.data : r.data.slice(1)), error: ko }) }) }
function gvizRows(res){
  if(res?.status !== 'ok' || !res.table) throw new Error('Respuesta inválida de Google Sheets');
  const cols = res.table.cols || [];
  return (res.table.rows || []).map(row => cols.map((col, i) => { const c = row.c?.[i];
    if(!c || c.v === null || c.v === undefined) return '';
    if(col.type === 'date' || col.type === 'datetime'){ if(c.f) return c.f; const m = String(c.v).match(/^Date\((\d+),(\d+),(\d+)/); if(m) return `${m[3]}/${+m[2]+1}/${m[1]}` }
    return c.v }));
}
function leerJSONP({gid, sheet, tq}, conEnc){ return new Promise((ok, ko) => {
  const cb = `__cat_${Date.now()}_${++SEQ}`, s = document.createElement('script');
  const t = setTimeout(() => { cleanup(); ko(new Error('timeout')) }, 60000);
  const cleanup = () => { clearTimeout(t); s.remove(); delete window[cb] };
  window[cb] = r => { cleanup(); try{ const rows = gvizRows(r); ok(conEnc ? [(r.table.cols || []).map(c => c.label)].concat(rows) : rows) } catch(e){ ko(e) } };
  const u = new URL(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq`);
  u.searchParams.set('tqx', `out:json;responseHandler:${cb}`); if(sheet) u.searchParams.set('sheet', sheet); else u.searchParams.set('gid', gid);
  u.searchParams.set('headers', '1'); u.searchParams.set('_', Date.now());
  if(tq) u.searchParams.set('tq', tq);
  s.src = u.toString(); s.async = true; s.onerror = () => { cleanup(); ko(new Error('red')) }; document.head.appendChild(s) }) }

// ════════════════════════════ PAUTA ════════════════════════════
const pauta = (() => {
// CRM_ASPIRANTES pesa ~17 MB completa: se piden solo las columnas y filas de pauta.
const SRC = {
  rg:    { gid: 1551290449 },
  asp:   { gid: 40171782, tq: "select B,C,D,E,F,H,I where C='Trafico_Pago'" },
  adm:   { gid: 2049412307 },
  metas: { gid: 2109044138 },
  // metas mensuales por nivel (MENSUAL, la llena el script del forecast)
  mens:  { gid: 400336343 },
  // aspirantes de las demás fuentes, agrupados por día (la pestaña completa pesa ~17 MB)
  fu:    { gid: 40171782, tq: "select toDate(B), C, H, I, count(A) where C != 'Trafico_Pago' group by toDate(B), C, H, I" },
};
const FUENTE_PAUTA = 'Trafico_Pago';
// Las metas y presupuestos salen solo de este periodo; las fechas del tablero no cambian con él.
const META_PER = '2027-1';
// Con el botón del periodo encendido la meta es la total del periodo; lo logrado se sigue contando por las fechas elegidas.
const opt = { metaTotal: true };
const NIVELES = ['Pregrado','Posgrado','General'];
const CANALES = ['Facebook','Google','TikTok','Programática','ChatGPT'];
const CANAL_ORDER = CANALES, CANAL_LBL = {Facebook:'Meta Ads', Google:'Google Ads', TikTok:'TikTok', 'Programática':'Programática', ChatGPT:'ChatGPT Ads'};
const RAW = [], METAS = [], MENS = [], FUE = [], BRAND = [], BRAND_METAS = [], EC = [], EC_METAS = [], PERIODOS = {}, DISP = {};

// ── Homologación ─────────────────────────────────────────────────────────────
// La llave ignora tildes, comas, mayúsculas y espacios; los alias cubren nombres que cambian entre fuentes.
const pkey = s => norm(s).replace(/[^A-Z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const PROG_CANON = [
  ['Especialización en Compliance y Derecho de los Negocios', ['Especializacion en Compliace y Derecho de los Negocios', 'Especialización Compliance y Derecho de los Negocios']],
  ['Especialización en Formulación, Evaluación Social y Económica de Proyectos', ['Especialización en Formulación y Evaluación Social y Económica de Proyectos']],
  ['Maestría en Derecho y Ciencias Políticas', ['Maestría en Derecho y Ciencia Política']],
  ['Administración de Empresas e Inteligencia de Negocios', ['Administración de Empresas']],
  ['Maestría en Gestión Económica y Evaluación de Impacto', []],
  ['Especialización en Psicología Clínica', []],
];
const ALIAS = {};
PROG_CANON.forEach(([c, al]) => [c, ...al].forEach(n => ALIAS[pkey(n)] = c));
function prog(s){ // llave del programa; guarda el nombre a mostrar (el que tenga más tildes)
  let t = String(s||'').trim();
  // las campañas generales llegan como "Campaña General" (pauta) o "Campaña general Pregrados" (metas)
  if(/^CAMPANA GENERAL( PREGRADOS| POSGRADOS)?$/.test(pkey(t))) t = 'Campaña general';
  const canon = ALIAS[pkey(t)], k = pkey(canon || t);
  const acc = x => (String(x).match(/[^\x00-\x7F]/g)||[]).length, up = x => /^[a-záéíóú]/.test(x) ? 0 : 1;
  if(canon) DISP[k] = canon; else if(!DISP[k] || up(t) > up(DISP[k]) || (up(t) === up(DISP[k]) && acc(t) > acc(DISP[k]))) DISP[k] = t;
  return k }
const D = k => DISP[k] || k;
// Campañas de leads sin programa: se quedan en su nivel, en su propio grupo.
const esGeneral = nm => /^CAMPANA|^ESPECIALIZACIONES /.test(pkey(nm));
const nivelDe = s => { const t = norm(s); return t.startsWith('PREGRADO') || t.startsWith('PROFESIONAL') ? 'Pregrado' : t.startsWith('POSGRADO') || /ESPECIALIZ|MAESTR|DOCTORADO/.test(t) ? 'Posgrado' : t.startsWith('GENERAL') ? 'General' : '' };
// Educación continua: modalidad Curso / Seminario (y similares); va en su propia sección
const esEC = s => /^(CURSO|SEMINARIO|DIPLOMADO|TALLER|EDUCON|EDUCACION CONTINUA)/.test(norm(s));
const grupoEC = s => { const t = norm(s); return t.startsWith('CURSO') ? 'Cursos' : t.startsWith('SEMINARIO') ? 'Seminarios' : t.startsWith('DIPLOMADO') ? 'Diplomados' : t.startsWith('TALLER') ? 'Talleres' : 'Otros' };
// jornada de la campaña de pauta: la nocturna lleva "Nocturna" en el nombre
const jornadaDe = s => /NOCTURN/.test(norm(s)) ? 'Nocturna' : 'Diurna';
function grupoDe(niv, nm, gen){
  if(gen) return 'Campañas generales';
  if(niv === 'Pregrado') return 'Pregrados';
  if(/^ESPECIALIZACI/.test(pkey(nm))) return 'Especializaciones';
  if(/^MAESTR/.test(pkey(nm))) return 'Maestrías';
  if(/^DOCTORADO/.test(pkey(nm))) return 'Doctorados';
  return 'Otros posgrados' }
const GEN_ORDER = ['Otros posgrados', 'Campañas generales'];
function canal(s){ const t = norm(s);
  if(t.startsWith('FACEBOOK') || t.startsWith('META') || t.startsWith('INSTAGRAM')) return 'Facebook';
  if(t.startsWith('GOOGLE')) return 'Google'; if(t.startsWith('TIKTOK')) return 'TikTok'; if(t.startsWith('PROGRAMATICA')) return 'Programática';
  if(/^CHAT-?GPT/.test(t)) return 'ChatGPT';
  return 'Otro' }

function cargar(){
  return Promise.all([leer(SRC.rg), leer(SRC.asp), leer(SRC.adm), leer(SRC.metas), leer(SRC.fu), leer(SRC.mens).catch(() => [])]).then(([rg, asp, adm, metas, fu, mens]) => {
    // MENSUAL: Periodo | Fecha (1.º del mes) | Mes | Nivel | % Mes | Presupuesto | Meta leads | CPL meta. Solo Pregrado y Posgrado (branding y educación continua van aparte)
    MENS.length = 0;
    mens.map(x => ({ mes: iso(x[1]).slice(0,7), niv: String(x[3]||'').trim(), ppto: num(x[5]), lm: num(x[6]) })).filter(m => m.mes && (m.niv === 'Pregrado' || m.niv === 'Posgrado')).forEach(m => MENS.push(m));
    build(rg, asp, adm, metas, fu);
  }).catch(() => { throw new Error('No se pudo leer la hoja de Católica. Prueba actualizar en un momento.') });
}

function build(rg, asp, adm, metas, fu){
  [RAW, METAS, FUE, BRAND, BRAND_METAS, EC, EC_METAS].forEach(a => a.length = 0);
  Object.keys(PERIODOS).forEach(k => delete PERIODOS[k]); Object.keys(DISP).forEach(k => delete DISP[k]);
  const fuenteDe = s => s === FUENTE_PAUTA ? 'Pauta' : s === 'Trafico_Organico' ? 'Orgánico' : 'Otras fuentes';
  const perDe = v => { const s = String(v||'').trim(), m = s.match(/^(\d{4})-(\d{1,2})-1$/); return m ? m[1] + '-' + m[2] : s };
  // demás fuentes (agrupado): fecha | fuente | nivel de formación | periodo | conteo
  fu.forEach(x => { const d = iso(x[0]), niv = nivelDe(x[2]); if(!d || !niv) return;
    FUE.push({ d, per: perDe(x[3]), niv, fu: fuenteDe(String(x[1]||'').trim()), lc: num(x[4]), mat: 0 }) });
  const row = o => { const r = { inv:0, lp:0, lc:0, pre:0, ins:0, adm:0, mat:0, per:'', ...o }; if(r.lc && r.medio) r[lcKey(r.medio)] = r.lc; RAW.push(r) };
  // RESUMEN GENERAL: Fecha | Campaña | Inversión | Leads plataforma | Medio | Modalidad | Tipo programa | Programa
  rg.forEach(x => {
    const d = iso(x[0]), mod = String(x[5]||'').trim(), tipo = String(x[6]||'').trim(), nm = String(x[7]||'').trim(), medio = canal(x[4]);
    if(!d || !nm) return;
    if(mod === 'Branding'){ BRAND.push({ d, niv: nivelDe(tipo), nm, tipo: tipo === 'Evento' ? 'Evento' : 'Branding', medio, inv: num(x[2]), lp: num(x[3]) }); return }
    if(esEC(mod)){ EC.push({ d, grp: grupoEC(mod), pk: prog(nm), medio, inv: num(x[2]), lp: num(x[3]) }); return }
    const niv = nivelDe(mod); if(!niv) return;
    const gen = esGeneral(nm), pk = prog(nm);
    row({ src:'rg', d, niv, pk, gen, grp: grupoDe(niv, nm, gen), medio, jor: jornadaDe(x[1]), inv: num(x[2]), lp: num(x[3]) });
  });
  // METAS: Periodo | Inicio | Fin | Modalidad | Tipo programa | Programa | Leads | Presupuesto | Matrículas
  metas.forEach(x => {
    const per = String(x[0]||'').trim(), ini = iso(x[1]), fin = iso(x[2]), mod = String(x[3]||'').trim(), nm = String(x[5]||'').trim();
    if(!per || !ini || !fin || !nm) return;
    PERIODOS[per] = PERIODOS[per] || [ini, fin]; if(ini < PERIODOS[per][0]) PERIODOS[per][0] = ini; if(fin > PERIODOS[per][1]) PERIODOS[per][1] = fin;
    if(mod === 'Branding'){ BRAND_METAS.push({ per, ini, fin, niv: nivelDe(x[4]), grupo: nivelDe(x[4]) || 'Branding', ppto: num(x[7]) }); return }
    if(esEC(mod)){ EC_METAS.push({ per, ini, fin, grp: grupoEC(mod), pk: prog(nm), ppto: num(x[7]), lm: num(x[6]), mm: num(x[8]) }); return }
    const niv = nivelDe(mod); if(!niv) return;
    const gen = esGeneral(nm), pk = prog(nm);
    METAS.push({ per, ini, fin, niv, pk, gen, grp: grupoDe(niv, nm, gen), ppto: num(x[7]), lm: num(x[6]), mm: num(x[8]) });
  });
  // CRM_ASPIRANTES (solo Trafico_Pago): Fecha | Fuente | Campaña | Código | Programa | Nivel de formación | Periodo
  asp.forEach(x => {
    const d = iso(x[0]), nm = String(x[4]||'').trim(), niv = nivelDe(x[5]);
    if(!d || !nm || !niv || String(x[1]).trim() !== FUENTE_PAUTA) return;
    const pk = prog(nm);
    FUE.push({ d, per: String(x[6]||'').trim(), niv, fu: 'Pauta', lc: 1, mat: 0 });
    row({ src:'crm', d, per: String(x[6]||'').trim(), niv, pk, gen:false, grp: grupoDe(niv, D(pk), false), medio: canal(x[2]), lc: 1 });
  });
  // CRM_ADMISIONES: ID adm | ID asp | Creación | Fase | Fuente | Campaña | Código | Programa | Nivel académico | Nivel de formación | Periodo |
  //                 Fecha pre-inscrito | Fecha inscrito | Fecha admitido | Fecha matriculado | Fecha cancelado
  adm.forEach(x => {
    // matriculados de todas las fuentes para la comparación (sin cancelados)
    const nf = nivelDe(x[8]) || nivelDe(x[9]), fm = iso(x[14]);
    if(nf && fm && norm(x[3]) !== 'CANCELADO') FUE.push({ d: fm, per: String(x[10]||'').trim(), niv: nf, fu: fuenteDe(String(x[4]||'').trim()), lc: 0, mat: 1 });
    if(String(x[4]).trim() !== FUENTE_PAUTA) return;
    const nm = String(x[7]||'').trim(), niv = nivelDe(x[8]) || nivelDe(x[9]); if(!nm || !niv) return;
    const pk = prog(nm), cancel = norm(x[3]) === 'CANCELADO';
    const b = { src:'adm', per: String(x[10]||'').trim(), niv, pk, gen:false, grp: grupoDe(niv, D(pk), false), medio: canal(x[5]) };
    // cada etapa en su fecha; una etapa no puede quedar antes de la anterior
    let prev = iso(x[2]);
    [[11,'pre'],[12,'ins'],[13,'adm'],[14,'mat']].forEach(([c, k]) => { let d = iso(x[c]); if(!d) return; if(prev && d < prev) d = prev; prev = d;
      if(k === 'mat' && cancel) return; row({ ...b, d, [k]: 1 }) });
  });
  RAW.forEach(r => { if(!r.gen) r.grp = grupoDe(r.niv, D(r.pk), false) });
  METAS.forEach(m => { if(!m.gen) m.grp = grupoDe(m.niv, D(m.pk), false) });
}

// ── Filtros y metas ──────────────────────────────────────────────────────────
// Parte de una meta que entra en el filtro: con un periodo elegido, la meta completa de ese periodo;
// con fechas libres, proporcional a los días del rango que caen dentro de la meta.
function share(m, f){
  if(opt.metaTotal) return m.per === META_PER ? 1 : 0;
  const a = m.ini > f.desde ? m.ini : f.desde, b = m.fin < f.hasta ? m.fin : f.hasta;
  return a > b ? 0 : days(a, b) / days(m.ini, m.fin) }
// La pauta no trae periodo: siempre por fechas. El CRM siempre por fecha: con periodo elegido, las fechas son las del periodo.
const enRango = (r, f) => r.d >= f.desde && r.d <= f.hasta;
const pasa = (r, f) => enRango(r, f) && (!f.niv || r.niv === f.niv) && (!f.medio || r.medio === f.medio);

// ── Cálculo ──────────────────────────────────────────────────────────────────
const Z = () => ({inv:0, invG:0, lp:0, lc:0, pre:0, ins:0, adm:0, mat:0, ppto:0, lm:0, mm:0, pm:0, lmm:0, lcF:0, lcG:0, lcT:0, lcL:0, lcP:0, lcC:0, lcO:0});
// leads CRM por medio (columnas de la tabla de programas; no se reparten)
const LCM = [['lcF','Meta'],['lcG','Google'],['lcT','TikTok'],['lcL','LinkedIn'],['lcP','Programática'],['lcC','ChatGPT'],['lcO','Otros']];
const lcKey = m => { const t = norm(m); return /FACE|META|INSTA/.test(t) ? 'lcF' : /GOOGLE/.test(t) ? 'lcG' : /TIKTOK/.test(t) ? 'lcT' : /LINKEDIN/.test(t) ? 'lcL' : /PROGRAM/.test(t) ? 'lcP' : /CHAT-?GPT/.test(t) ? 'lcC' : 'lcO' };
const NUM = Object.keys(Z());
function add(a, b){ NUM.forEach(k => a[k] += b[k] || 0); return a }
function M(e){ return { ...e, dif: e.lp ? e.lc/e.lp - 1 : null, cplP: div(e.inv, e.lp), cplC: div(e.inv, e.lc), cpp: div(e.inv, e.pre), cpi: div(e.inv, e.ins), cpa: div(e.inv, e.adm), cpm: div(e.inv, e.mat),
  conv: div(e.mat, e.lc), cumL: div(e.lc, e.lm), cumM: div(e.mat, e.mm), cumI: div(e.inv, e.ppto),
  cumP: div(e.inv, e.pm), cumLm: div(e.lc, e.lmm), cplM: div(e.pm, e.lmm) } }

function entradas(f){
  const E = {}, get = (niv, pk, grp, gen) => { const k = niv + '|' + pk; return E[k] = E[k] || { ...Z(), niv, pk, grp, gen } };
  RAW.forEach(r => { if(pasa(r, f)) add(get(r.niv, r.pk, r.grp, r.gen), r) });
  if(!f.medio) METAS.forEach(m => {
    if(m.per !== META_PER) return; if(f.niv && m.niv !== f.niv) return;
    const s = share(m, f); if(!s) return;
    const e = get(m.niv, m.pk, m.grp, m.gen);
    e.ppto += m.ppto * s; e.lm += m.lm * s; e.mm += m.mm * s });
  const list = Object.values(E);
  return list.filter(e => (!f.grp || e.grp === f.grp) && (!f.prog || e.pk === f.prog));
}
// Meta mensual (MENSUAL) que cae entre a y b: cada mes aporta su meta × días del mes dentro del rango / días del mes
function metaMensual(a, b, niv){
  const out = {pm:0, lmm:0};
  MENS.forEach(m => { if(niv && m.niv !== niv) return;
    const ini = m.mes + '-01', fin = addDays(new Date(Date.UTC(+m.mes.slice(0,4), +m.mes.slice(5,7), 1)).toISOString().slice(0,10), -1);
    const x = a > ini ? a : ini, y = b < fin ? b : fin; if(x > y) return;
    const s = days(x, y) / days(ini, fin); out.pm += m.ppto * s; out.lmm += m.lm * s });
  return out }
function filasRango(f){ return RAW.filter(r => pasa(r, f) && (!f.grp || r.grp === f.grp) && (!f.prog || r.pk === f.prog)) }
function groupRows(rows, keyFn){ const g = {}; rows.forEach(r => { const k = keyFn(r); g[k] = g[k] || Z(); add(g[k], r) }); return g }

// Branding y eventos (aparte: fuera de los costos del embudo y de la tabla de programas).
// Con filtro de grupo o programa no se suman (no pertenecen a un grupo ni a un programa).
const brandGrupo = r => r.tipo === 'Evento' ? 'Eventos' : (r.niv || 'Branding');
function brand(f){
  const sinBr = !!(f.grp || f.prog);
  const rows = sinBr ? [] : BRAND.filter(r => r.inv && enRango(r, f) && (!f.niv || r.niv === f.niv) && (!f.medio || r.medio === f.medio));
  const metas = sinBr ? [] : BRAND_METAS.filter(m => m.per === META_PER && (!f.niv || !m.niv || m.niv === f.niv) && (!f.mod || !m.mod || m.mod === f.mod));
  const G = {};
  rows.forEach(r => { const g = G[brandGrupo(r)] = G[brandGrupo(r)] || {inv:0, lp:0, ppto:0, items:{}};
    const it = g.items[r.nm] = g.items[r.nm] || {inv:0, lp:0, tipo:r.tipo, med:{}, dias:new Set()};
    g.inv += r.inv; it.inv += r.inv; g.lp += r.lp || 0; it.lp += r.lp || 0; it.med[r.medio] = (it.med[r.medio] || 0) + r.inv; if(r.inv) it.dias.add(r.d) });
  metas.forEach(m => { const s = share(m, f); if(!s) return;
    const g = G[m.grupo] = G[m.grupo] || {inv:0, lp:0, ppto:0, items:{}}; g.ppto += m.ppto * s });
  const tot = Object.values(G).reduce((a, g) => (a.inv += g.inv, a.lp += g.lp, a.ppto += g.ppto, a), {inv:0, lp:0, ppto:0});
  return { rows, G, tot };
}

return { SRC, FUENTE_PAUTA, META_PER, opt, NIVELES, CANALES, CANAL_ORDER, CANAL_LBL, GEN_ORDER, RAW, METAS, MENS, FUE, BRAND, BRAND_METAS, EC, EC_METAS, PERIODOS, DISP, D, cargar,
  Z, LCM, lcKey, NUM, add, M, share, enRango, pasa, entradas, metaMensual, filasRango, groupRows, brand };
})();

// ════════════════════════════ TODAS LAS FUENTES ════════════════════════════
const gen = (() => {
const GID_ASP = 40171782, GID_ADM = 2049412307;
// Todo va agrupado en la hoja (la de aspirantes pesa ~17 MB): nunca se leen filas de personas.
const SRC = {
  lead: { gid: GID_ASP, tq: "select toDate(B), C, G, D, count(A) group by toDate(B), C, G, D" },
  pre:  { gid: GID_ADM, tq: "select toDate(L), E, J, F, count(A) where L is not null group by toDate(L), E, J, F" },
  ins:  { gid: GID_ADM, tq: "select toDate(M), E, J, F, count(A) where M is not null group by toDate(M), E, J, F" },
  adm:  { gid: GID_ADM, tq: "select toDate(N), E, J, F, count(A) where N is not null group by toDate(N), E, J, F" },
  mat:  { gid: GID_ADM, tq: "select toDate(O), E, J, F, count(A) where O is not null and D != 'Cancelado' group by toDate(O), E, J, F" }
};
const ETAPAS = [['lead','Leads'],['pre','Preinscritos'],['ins','Inscritos'],['adm','Admitidos'],['mat','Matriculados']];
const FUENTES = ['Pauta','Remarketing','Orgánico','PAW','Eventos','Presencial','Otros digitales'];
const NIVELES = ['Pregrado','Posgrado','Sin nivel'];
const MEDIOS = ['Facebook','Google','YouTube','TikTok','ChatGPT','Otros'];
const COLOR_MED = {'Facebook':'#3b5bc9','Google':'#e3a600','YouTube':'#b0413a','TikTok':'#1c8c83','ChatGPT':'#4a4a46','Otros':'#c4c1b8'};
const COLOR = {'Pauta':'#3b5bc9','Remarketing':'#d9822b','Orgánico':'#2f9e5f','PAW':'#7457c4','Eventos':'#d65a9a','Presencial':'#1c8c83','Otros digitales':'#c4c1b8'};
const low = s => String(s||'').trim().toLowerCase();
function familia(s){
  const t = low(s);
  if(t === 'trafico_pago') return 'Pauta';
  if(t === 'remarketing') return 'Remarketing';
  if(t === 'trafico_organico' || t === 'organico') return 'Orgánico';
  if(t === 'paw') return 'PAW';
  if(t.startsWith('eventos') || t === 'ferias') return 'Eventos';
  if(t.startsWith('visita_presencial')) return 'Presencial';
  return 'Otros digitales';
}
// El medio sale de la campaña del aspirante (Facebook_Ads, Google_Pmax, Tiktok_Ads, chat-gpt...); las de remarketing lo traen al final del nombre
function medioDe(s){
  const t = low(s);
  if(t.includes('chat-gpt') || t.includes('chatgpt')) return 'ChatGPT';
  if(t.includes('tiktok')) return 'TikTok';
  if(t.includes('youtube')) return 'YouTube';
  if(t.includes('google')) return 'Google';
  if(t.includes('facebook') || t.startsWith('meta') || t.startsWith('instagram') || t === 'ig' || t === 'fb') return 'Facebook';
  return 'Otros';
}
function nivelDe(s){
  const t = low(s);
  if(t === 'pregrado' || t === 'profesional universitario') return 'Pregrado';
  if(t === 'posgrado' || t === 'especialización' || t === 'especializacion' || t === 'maestría' || t === 'maestria' || t === 'doctorado') return 'Posgrado';
  return 'Sin nivel';
}
// EV: una fila por día, fuente, nivel y etapa
const EV = [], MAXD = {};
function cargar(){
  return Promise.all(ETAPAS.map(([k]) => leer(SRC[k]))).then(res => {
    EV.length = 0; Object.keys(MAXD).forEach(k => delete MAXD[k]);
    res.forEach((rows, i) => { const k = ETAPAS[i][0];
      rows.forEach(x => { const d = iso(x[0]); if(!d) return;
        EV.push({ d, fu: familia(x[1]), niv: nivelDe(x[2]), med: medioDe(x[3]), st: k, n: +x[4] || 0 });
        if(!MAXD[k] || d > MAXD[k]) MAXD[k] = d }) });
  }).catch(() => { throw new Error('No se pudo leer la hoja de Católica') });
}
return { SRC, ETAPAS, FUENTES, NIVELES, MEDIOS, COLOR_MED, COLOR, EV, MAXD, cargar };
})();

// ════════════════════════════ GESTIÓN COMERCIAL ════════════════════════════
const sem = (() => {
const ENC_ASP = ['ID','Hora de creación','Responsable','Tipo de programa','Programa','Fuente','Estado','Detalle estado','Intentos de contacto','Gestiones del asesor','Primera gestión','Última gestión','Última gestión por','ID admisión','Fase admisión'];
const ENC_ADM = ['ID','ID aspirante','Hora de creación','Responsable','Tipo de programa','Programa','Fuente','Fase','Estado gestión','Detalle estado gestión','Intentos de contacto','Hora de modificación','Modificado por'];
// Inicio del periodo 2027-1
const PERIODO_INI = '2026-09-01';
const PAR_DEF = { nA: 24, nR: 36, sA: 3, sR: 5 };
const KEY_PAR = 'catolica-semaforo-par';
const FASES_AB = ['Pre inscrito', 'Inscrito', 'Admitido'];
const FUENTES = { Trafico_Pago: 'Tráfico pago', Trafico_Organico: 'Tráfico orgánico', Remarketing: 'Remarketing', Eventos_Externos: 'Eventos externos', Eventos_Comerciales: 'Eventos comerciales', Test_Vocacional: 'Test vocacional', PAW: 'PAW' };
const ASP = [], ADM = [], P = { ...PAR_DEF }, S = { now: Date.now(), ultima: '' };
try { Object.assign(P, JSON.parse(localStorage.getItem(KEY_PAR) || '{}')) } catch (e) {}

function validar(rows, enc, hoja){
  const h = (rows[0] || []).map(x => String(x).trim());
  if (!h.includes(enc[0]) || h.length < enc.length) throw new Error(`Todavía no existe la pestaña ${hoja}: falta correr gestionActualizar en el Apps Script de la fuente.`);
  const falta = enc.filter((c, i) => h[i] !== c);
  if (falta.length) throw new Error(`La pestaña ${hoja} no tiene las columnas esperadas (${falta.slice(0,3).join(', ')}…). ¿Ya corrió gestionActualizar?`);
  return rows.slice(1);
}
function cargar(){
  const hoja = name => leer({ sheet: name }, true).catch(() => { throw new Error('No se pudo leer la pestaña ' + name + '.') });
  return Promise.all([hoja('GES_ASPIRANTES'), hoja('GES_ADMISIONES'),
    leer({ sheet: 'CRM_LOG', tq: "select A where B = 'GES_ASPIRANTES' and E = 'OK'" }, true).catch(() => [])
  ]).then(([a, d, log]) => {
    S.now = Date.now();
    const asp = validar(a, ENC_ASP, 'GES_ASPIRANTES').map(r => ({
      id: r[0], t: ms(r[1]), resp: r[2] || '(Sin responsable)', tipo: r[3] || '(Sin nivel)', prog: r[4] || '(Sin programa)',
      fuente: r[5] || '(Sin fuente)', est: r[6], det: r[7], int: r[8], n: +r[9] || 0, g1: ms(r[10]), g2: ms(r[11]), gq: r[12], adm: r[13], fase: r[14]
    })).filter(r => !isNaN(r.t));
    const adm = validar(d, ENC_ADM, 'GES_ADMISIONES').map(r => ({
      id: r[0], asp: r[1], t: ms(r[2]), resp: r[3] || '(Sin responsable)', tipo: r[4] || '(Sin nivel)', prog: r[5] || '(Sin programa)',
      fuente: r[6] || '(Sin fuente)', fase: r[7], eg: r[8], deg: r[9], int: r[10], tm: ms(r[11]), mb: r[12]
    }));
    ASP.length = 0; asp.forEach(r => ASP.push(r)); ADM.length = 0; adm.forEach(r => ADM.push(r));
    const ult = (log.slice(1).pop() || [])[0] || '';
    S.ultima = ult ? String(ult).slice(0, 16) : '';
  });
}

const kProg = x => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
// Filtro: { de, ha, tipo, resp, fu, prog (Set de kProg) }; las fechas y filtros se aplican sobre la fecha de ingreso (creación)
const pasa = (r, f) => { const d = diaBog(r.t);
  return (!f.de || d >= f.de) && (!f.ha || d <= f.ha) && (!f.tipo || r.tipo === f.tipo) && (!f.resp || r.resp === f.resp) && (!f.fu || r.fuente === f.fu) && (!f.prog || !f.prog.size || f.prog.has(kProg(r.prog))) };

// ── Clasificación ────────────────────────────────────────────────────
// grupo: des (descartado) · prox (próxima oportunidad) · adm (con admisión) · sg (abierto sin gestión) · act (abierto gestionado)
function clasificar(r){
  if (r.est === 'Descartado') return { g: 'des' };
  if (r.est === 'Proxima oportunidad') return { g: 'prox' };
  if (r.adm) return { g: 'adm' };
  if (!r.n) { const h = (S.now - r.t) / 36e5; return { g: 'sg', s: h < P.nA ? 'v' : h < P.nR ? 'a' : 'r', h } }
  const dd = (S.now - r.g2) / 864e5; return { g: 'act', s: dd < P.sA ? 'v' : dd < P.sR ? 'a' : 'r', d: dd };
}
const marcar = rows => { rows.forEach(r => r._c = clasificar(r)); return rows };
const Z = () => ({ n: 0, gest: 0, des: 0, prox: 0, adm: 0, sg: 0, sgv: 0, sga: 0, sgr: 0, act: 0, actv: 0, acta: 0, actr: 0, conv: 0, cg: 0, cs: 0, ng: 0, ns: 0, ngc: 0, hs: 0, pri: 0, nPri: 0, rj: 0 });
function sumar(e, r){
  const c = r._c; e.n++; if (r.n) e.gest++;
  // Convertido = tiene admisión creada (en cualquier estado)
  if (r.adm) { e.conv++; r.n ? e.cg++ : e.cs++ } else { r.n ? e.ng++ : e.ns++; if (r.n && (c.g === 'des' || c.g === 'prox')) e.ngc++ }
  e[c.g]++; if (c.s) e[c.g + c.s]++; if (c.s === 'r') e.rj++;
  if (c.g === 'act') e.hs += c.d;
  if (r.n && !isNaN(r.g1)) { e.pri += Math.max(0, (r.g1 - r.t) / 864e5); e.nPri++ }
  return e;
}
const MT = e => { const ab = e.sg + e.act; return { ...e, psg: ab ? e.sg / ab : null, pact: ab ? e.act / ab : null,
  dsg: e.act ? e.hs / e.act : null, dpri: e.nPri ? e.pri / e.nPri : null, cer: e.des + e.prox } };
function admAbierta(r){ return FASES_AB.includes(r.fase) && !/Descartado|Próxima oportunidad/i.test(r.eg || '') }
function admSem(r){ const dd = (S.now - r.tm) / 864e5; return isNaN(dd) ? '' : dd < P.sA ? 'v' : dd < P.sR ? 'a' : 'r' }
// Admisiones: abiertas por fase y semáforo, matriculadas y cerradas sin matrícula
const AZ = () => ({ n: 0, ab: 0, pre: 0, ins: 0, adm: 0, v: 0, a: 0, r: 0, mat: 0, cer: 0 });
function addAdm(e, r){ e.n++;
  if (r.fase === 'Matriculado') e.mat++;
  else if (admAbierta(r)) { e.ab++; e[{ 'Pre inscrito': 'pre', 'Inscrito': 'ins', 'Admitido': 'adm' }[r.fase]]++; const s = admSem(r); if (s) e[s]++ }
  else e.cer++;
  return e }

// ── Gestión por estado ───────────────────────────────────────────────
const ORD = { pimer: 1, primer: 1, segundo: 2, tercer: 3, cuarto: 4, quinto: 5, sexto: 6, septimo: 7, octavo: 8 };
function intento(txt){ const t = String(txt || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (!t || t.startsWith('sin contacto')) return { n: 0 };
  const n = ORD[t.split(' ')[0]] || 0, canal = /whatsapp/.test(t) ? 'WhatsApp' : /mail/.test(t) ? 'Correo' : /telef/.test(t) ? 'Teléfono' : 'Otro';
  return { n, canal } }
const ETAPAS = [['pg', 'Por gestionar', 'Sin ningún intento de contacto'], ['i1', 'En seguimiento', 'Primer intento'], ['i2', 'En seguimiento', 'Segundo intento'],
  ['i3', 'En seguimiento', 'Tercer intento'], ['i4', 'En seguimiento', 'Cuarto intento'], ['i5', 'En seguimiento', 'Quinto intento o más'], ['nc', 'No contactado', 'Marcado como no contactado']];

return { PERIODO_INI, PAR_DEF, KEY_PAR, FASES_AB, FUENTES, ETAPAS, ASP, ADM, P, S, cargar, kProg, pasa, clasificar, marcar, Z, sumar, MT, admAbierta, admSem, AZ, addAdm, intento };
})();

// Carga las partes pedidas: CATOLICA.cargar('pauta'), CATOLICA.cargar('sem') o CATOLICA.cargar('pauta', 'sem')
const PARTES = { pauta, gen, sem };
function cargar(...partes){ return Promise.all(partes.map(p => PARTES[p].cargar())) }
return { util, pauta, gen, sem, cargar };
})();
