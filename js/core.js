// Núcleo: utilidades, almacenamiento, formularios y acciones.
const COLS = ['jugadores','sesiones','asistencia','lesiones','disponibilidad','pizarras','videos','fisico','partidos','evaluaciones','foro','logos','config','fichas','perfiles','cuestionarios'];
const S = Object.fromEntries(COLS.map(c => [c, {}]));
const App = { vista:'', mode:'demo', staff:true, canStaff:true, db:null, downloads:null, sample:null, route:'inicio', ui:{}, warn:'', uid:'', puede:true, srv:null };   // srv: cuenta y servidor propio, si la app corre fuera de claude.ai
const HOSTED = !/claude/i.test(location.hostname);   // fuera de claude.ai se pueden incrustar videos

const $ = (q, r=document) => r.querySelector(q);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const clone = o => JSON.parse(JSON.stringify(o));
const pad = n => String(n).padStart(2,'0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const day = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const addDays = (s,n) => { const d = day(s); d.setDate(d.getDate()+n); return iso(d); };
const diffDays = (a,b) => Math.round((day(b)-day(a))/864e5);
const MES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DIA = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const fLong = s => { const d = day(s); return `${DIA[d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]}`; };
const fShort = s => { if (!s) return 'sin fecha'; const d = day(s); return `${d.getDate()} ${MES[d.getMonth()].slice(0,3)}`; };
const ago = ts => { const m = Math.round((Date.now()-ts)/6e4); return m<1?'recién':m<60?`hace ${m} min`:m<1440?`hace ${Math.round(m/60)} h`:m<2880?'ayer':`hace ${Math.round(m/1440)} días`; };
const list = c => Object.entries(S[c]).map(([id,d]) => ({id, ...d}));
const players = () => list('jugadores').sort((a,b) => (a.numero||99)-(b.numero||99) || String(a.nombre).localeCompare(b.nombre,'es'));
const pname = id => S.jugadores[id]?.nombre || 'Jugador eliminado';
const norm = s => String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const store = { get(k){ try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k,v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

/* ---------- Permisos por tipo de usuario ----------
   no: no aparece. ve: mira. participa: escribe lo propio en el foro. suyo: ve y completa solo lo suyo. edita: cambia todo.
   La base aplica estas mismas reglas (nube/permisos.sql); aquí solo se decide qué mostrar. */
const ROLES = {admin:'Administrador',principal:'Entrenador principal',entrenador:'Entrenador',preparador:'Preparador físico',kine:'Kinesiólogo',jugador:'Jugador'};
const tipos = () => Object.entries(ROLES).filter(([k]) => k!=='principal' || App.srv?.principal);      // el entrenador principal se ofrece solo si la base ya lo tiene
const NIVEL = {no:'No ve',ve:'Ve',participa:'Participa',suyo:'Solo lo suyo',edita:'Edita'};
const MODS = {calendario:'Calendario',asistencia:'Asistencia',pizarra:'Pizarra',videos:'Videos',fisico:'Sesiones físicas',estado:'Lesiones: estado y vuelta',lesiones:'Lesiones: detalle médico',partidos:'Partidos y botonera',evaluaciones:'Evaluaciones físicas',cuestionarios:'Cuestionarios',foro:'Foro',chat:'Chat del equipo',chat_ct:'Chat del cuerpo técnico',plantel:'Plantel',datos:'Datos personales'};
const PERM = {
  principal:{cuestionarios:'edita',calendario:'edita',asistencia:'edita',pizarra:'edita',videos:'edita',fisico:'edita',estado:'ve',lesiones:'ve',partidos:'edita',evaluaciones:'edita',foro:'participa',plantel:'edita',datos:'no',chat:'participa',chat_ct:'participa'},
  entrenador:{cuestionarios:'no',calendario:'ve',asistencia:'ve',pizarra:'ve',videos:'ve',fisico:'ve',estado:'ve',lesiones:'ve',partidos:'ve',evaluaciones:'ve',foro:'participa',plantel:'ve',datos:'no',chat:'participa',chat_ct:'participa'},
  preparador:{cuestionarios:'edita',calendario:'ve',asistencia:'ve',pizarra:'ve',videos:'ve',fisico:'edita',estado:'ve',lesiones:'ve',partidos:'ve',evaluaciones:'edita',foro:'participa',plantel:'ve',datos:'no',chat:'participa',chat_ct:'participa'},
  kine:{cuestionarios:'edita',calendario:'ve',asistencia:'ve',pizarra:'ve',videos:'ve',fisico:'ve',estado:'ve',lesiones:'edita',partidos:'no',evaluaciones:'ve',foro:'participa',plantel:'ve',datos:'no',chat:'participa',chat_ct:'participa'},
  jugador:{cuestionarios:'suyo',calendario:'ve',asistencia:'suyo',pizarra:'ve',videos:'ve',fisico:'ve',estado:'no',lesiones:'suyo',partidos:'ve',evaluaciones:'suyo',foro:'participa',plantel:'no',datos:'suyo',chat:'participa',chat_ct:'no'}};
const opciones = (rol,m) => m==='estado' ? (rol==='jugador'?['no']:['no','ve']) : rol==='jugador' ? (m==='foro'||m==='chat'?['no','ve','participa']:['lesiones','datos','evaluaciones','asistencia','cuestionarios'].includes(m)?['no','suyo']:['plantel','chat_ct'].includes(m)?['no']:['no','ve']) : ['foro','chat','chat_ct'].includes(m) ? ['no','ve','participa','edita'] : ['no','ve','edita'];
const RANGO = {no:0,ve:1,suyo:1,participa:2,edita:3};
const nivelPropio = (rol,m) => { if (rol==='admin') return m==='estado'?'ve':'edita'; const g = S.config.permisos?.[rol]?.[m]; return opciones(rol,m).includes(g) ? g : m==='calendario' && App.srv?.calendario2 && (rol==='entrenador'||rol==='preparador') ? 'edita' : PERM[rol][m]; };      // calendario2: la base ya tiene la Parte 4
const pisoDe = (rol,m) => rol==='preparador' && App.srv?.accesos ? nivelPropio('entrenador',m) : 'no';      // el preparador físico nunca tiene menos que el entrenador
const nivelDe = (rol,m) => { const a = nivelPropio(rol,m), b = pisoDe(rol,m); return RANGO[b]>RANGO[a] ? b : a; };
const rolYo = () => App.srv ? App.vista||App.srv.rol : App.staff ? 'admin' : 'jugador';
const parte1 = () => window.JUNIOR_BASE>=3;       // la base ya tiene instalada la Parte 1
const nivel = m => nivelDe(rolYo(), m), ve = m => nivel(m)!=='no', ed = m => nivel(m)==='edita', esAdmin = () => rolYo()==='admin';

let toastT;
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }

/* ---------- Guardado ---------- */
const queue = new Map(), remote = Object.fromEntries(COLS.map(c => [c, new Set()]));
const isObj = v => v && typeof v==='object' && !Array.isArray(v);
const merge = (a,b) => { const o = {...a}; for (const k in b) o[k] = isObj(b[k]) ? merge(isObj(o[k])?o[k]:{}, b[k]) : b[k]; return o; };
const localKey = () => App.mode==='demo' ? 'junior-demo-v1' : 'junior-real-v1';
let localT; const saveLocal = () => { clearTimeout(localT); localT = setTimeout(() => store.set(localKey(), S), 150); };

function put(col, id, data){ S[col] = {...S[col], [id]: data}; commit(col, id, {t:'set', data}); return id; }
function patch(col, id, part){
  const had = S[col][id]; S[col] = {...S[col], [id]: merge(had||{}, part)};
  commit(col, id, had ? {t:'patch', data:part} : {t:'set', data:S[col][id]});
}
function del(col, id){ const c = {...S[col]}; delete c[id]; S[col] = c; commit(col, id, {t:'del'}); }
function commit(col, id, op){
  if (App.mode==='demo' || !App.db) return saveLocal();
  const key = col+'/'+id, q = queue.get(key) || {busy:false, op:null};
  q.op = op.t==='patch' && q.op && q.op.t!=='del' ? {t:q.op.t, data:merge(q.op.data, op.data)} : clone(op);
  queue.set(key, q); flush(key, col, id);
}
async function flush(key, col, id){
  const q = queue.get(key); if (!q || q.busy || !q.op) return;
  const op = q.op; q.op = null; q.busy = true;
  try {
    const ref = App.db.doc(key);
    const send = () => op.t==='del' ? ref.delete() : op.t==='patch' && remote[col].has(id) ? ref.update(op.data) : ref.set(clone(S[col][id] || op.data));
    try { await send(); } catch (e) { if (e?.code!=='unavailable') throw e; await new Promise(r => setTimeout(r, 600+Math.random()*600)); await send(); }
    op.t==='del' ? remote[col].delete(id) : remote[col].add(id);
  } catch (e) {
    toast(e?.code==='quota_exceeded' ? 'No queda espacio para guardar. Borra contenido antiguo.' : 'No se pudo guardar el último cambio. Revisa la conexión y vuelve a intentarlo.');
  }
  q.busy = false; q.op ? flush(key, col, id) : queue.delete(key);
}
function subscribe(){
  const fresh = new Set();
  const timer = setTimeout(() => { App.warn = 'Sin respuesta del servidor. Lo que ves puede estar desactualizado.'; refresh(); }, 10000);
  for (const c of COLS) App.db.collection(c).onSnapshot(snap => {
    const next = {};
    for (const d of snap.docs) { next[d.id] = d.data(); remote[c].add(d.id); }
    for (const [k,q] of queue) { const [qc,qi] = k.split('/'); if (qc===c && (q.op||q.busy)) { if (S[c][qi]) next[qi] = S[c][qi]; else delete next[qi]; } }
    S[c] = next; if (!snap.metadata.fromCache) fresh.add(c);
    if (fresh.size===COLS.length) { clearTimeout(timer); App.warn = ''; }
    refresh();
  }, () => { clearTimeout(timer); App.warn = 'Se perdió la conexión con los datos. Vuelve a abrir la app.'; refresh(); });
}

/* ---------- Archivos ---------- */
async function saveFile(filename, data){
  if (App.downloads) {
    try { await App.downloads.save({filename, data}); toast('Archivo guardado'); }
    catch (e) { if (e?.code!=='declined') toast('Este dispositivo no permitió guardar el archivo. Prueba desde el navegador.'); }
    return;
  }
  if (!HOSTED) return toast('Aquí no se pueden guardar archivos.');
  const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const slug = s => norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'archivo';

/* ---------- Diálogos y formularios ---------- */
const FORMS = {};           // FORMS[tipo](id) => {title, fields, values, save(v), del?()}
let form = null;
function dialog(html, cls=''){ const d = $('#dlg'); d.className = cls; d.innerHTML = html; if (!d.open) d.showModal(); d.scrollTop = 0; }
function closeDialog(){ form = null; const d = $('#dlg'); if (d.open) d.close(); d.innerHTML = ''; }
function fieldHTML(f, v){
  const id = 'f-'+f.k, at = `id="${id}" name="${f.k}" ${f.req?'required':''}`;
  if (f.type==='note') return `<p class="hint">${esc(f.label)}</p>`;
  if (f.type==='check') return `<label class="check"><input type="checkbox" ${at} ${v?'checked':''}> <span>${esc(f.label)}</span></label>`;
  if (f.type==='days') return `<fieldset class="days"><legend>${esc(f.label)}</legend>${[1,2,3,4,5,6,0].map(n => `<label><input type="checkbox" id="${id}-${n}" name="${f.k}" value="${n}" ${(v||[]).includes(n)?'checked':''}><span>${DIA[n].slice(0,3)}</span></label>`).join('')}</fieldset>`;
  let c;
  if (f.type==='select') c = `<select ${at}>${f.opts.map(o => { const [val,l] = Array.isArray(o)?o:[o,o]; return `<option value="${esc(val)}" ${String(v??'')===String(val)?'selected':''}>${esc(l)}</option>`; }).join('')}</select>`;
  else if (f.type==='textarea') c = `<textarea ${at} rows="${f.rows||3}" placeholder="${esc(f.ph||'')}">${esc(v)}</textarea>`;
  else if (f.type==='file') c = `<input type="file" ${at} accept="${f.accept||''}">`;
  else c = `<input type="${f.type||'text'}" ${at} value="${esc(v)}" placeholder="${esc(f.ph||'')}" ${f.type==='number'?`inputmode="decimal" step="any" min="${f.min??0}"`:''}>`;
  return `<div class="field ${f.half?'half':''}"><label for="${id}">${esc(f.label)}</label>${c}</div>`;
}
function openForm(kind, id=null, draft=null){
  const def = FORMS[kind](id); form = {kind, id, def};
  const vals = {...def.values, ...draft};
  dialog(`<form id="frm" method="dialog"><h2>${esc(def.title)}</h2><div class="fields">${def.fields.map(f => fieldHTML(f, vals[f.k])).join('')}</div>
    <div class="row end">${def.del?'<button type="button" class="btn ghost danger" data-a="formDel">Eliminar</button>':''}<span class="grow"></span><button type="button" class="btn ghost" data-a="close">Cancelar</button><button class="btn" type="submit">${esc(def.ok||'Guardar')}</button></div></form>`);
}
function formValues(){
  const out = {}; if (!form) return out;
  for (const f of form.def.fields) {
    if (f.type==='note') continue;
    if (f.type==='days') { out[f.k] = [...document.querySelectorAll(`[name="${f.k}"]:checked`)].map(i => +i.value); continue; }
    const el = $('#f-'+f.k); if (!el) continue;
    out[f.k] = f.type==='check' ? el.checked : f.type==='number' ? (el.value===''?null:+el.value) : f.type==='file' ? el.files[0] : el.value.trim();
  }
  return out;
}
const A = {                 // acciones data-a
  close: closeDialog,
  form: el => openForm(el.dataset.k, el.dataset.id||null),
  formDel: el => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Seguro? Eliminar'; return; } form.def.del(); closeDialog(); toast('Eliminado'); render(); },
  go: el => go(el.dataset.r),
  set: el => { App.ui[el.dataset.k] = el.dataset.v; render(); },
};
document.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id==='frm' && form) {
    const btn = $('#frm [type=submit]'); if (btn.disabled) return; btn.disabled = true;
    const msg = await form.def.save(formValues()); btn.disabled = false;
    if (msg===false) return; closeDialog(); toast(typeof msg==='string'?msg:'Guardado'); render();
  } else if (e.target.dataset.s) A[e.target.dataset.s](e.target, e);
});
document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (el && A[el.dataset.a]) A[el.dataset.a](el, e); });
$('#dlg').addEventListener('click', e => { if (e.target.id==='dlg' && !form) closeDialog(); });
$('#dlg').addEventListener('cancel', e => { if (form?.fijo) return e.preventDefault(); form = null; });

/* ---------- Dibujo de pantalla ---------- */
const VIEWS = {}, AFTER = {};
let dirty = false;
function go(r){ if (location.hash.slice(1)!==r) location.hash = r; else render(); }
function refresh(){                       // llega un cambio de otro dispositivo
  if (window.arrastrando) { dirty = true; return; }      // no se redibuja mientras se arrastra una actividad
  const a = document.activeElement;
  if (App.route==='editor' || (a && $('#view').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) { dirty = true; return; }
  started ? route() : render();         // route: si los permisos cambiaron, sale de una pantalla que ya no corresponde
}
document.addEventListener('focusout', () => setTimeout(() => { if (dirty && App.route!=='editor') refresh(); }, 80));
const empty = (t, btn='') => `<div class="empty"><p>${t}</p>${btn}</div>`;
const chips = (k, opts, cur) => `<div class="chips scroll">${opts.map(([v,l]) => `<button class="chip ${String(cur)===String(v)?'on':''}" aria-pressed="${String(cur)===String(v)}" data-a="set" data-k="${k}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
const btnForm = (k, l, cls='', id='') => `<button class="btn ${cls}" data-a="form" data-k="${k}" ${id?`data-id="${esc(id)}"`:''}>${l}</button>`;
