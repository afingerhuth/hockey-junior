// Arranque, navegación y capacidades de la página.
const tabs = () => ['inicio','calendario','chat',...(App.staff?['asistencia']:[]),'pizarra','videos','foro','lesionados'].filter(k => secs().includes(k)).slice(0,4);
let lastRoute = '';
function render(){
  dirty = false; const r = App.route, v = $('#view'), y = v.scrollTop, on = r==='editor'?'pizarra':r==='cuentas'||r==='permisos'?'ajustes':r, logo = logoSrc();
  $('#nav').innerHTML = `<div class="brand"><img src="${logo}" alt="Chile Hockey"><b>Selección Junior</b></div>${secs().map(k => `<button class="${on===k?'on':''} ${tabs().includes(k)?'':'wide'}" ${on===k?'aria-current="page"':''} data-a="go" data-r="${k}">${ICON[k]}<span>${NAMES[k]}</span>${k==='chat'?`<em class="bdg">${CHAT.nuevos()||''}</em>`:''}</button>`).join('')}<button class="more-t ${!tabs().includes(on)?'on':''}" data-a="go" data-r="mas">${ICON.mas}<span>Más</span></button>`;
  const asPlayer = App.canStaff && (!App.staff || !!App.vista), msg = App.warn || (asPlayer ? 'Vista de '+(ROLES[App.vista]||'Jugador').toLowerCase() : App.mode==='demo' ? 'Datos de ejemplo, nombres inventados' : ''), top = $('#top');
  top.hidden = !msg; top.innerHTML = msg ? `<span>${esc(msg)}</span>${App.warn?'':asPlayer?'<button class="link" data-a="rol">'+(App.srv?'Volver a mi vista':'Volver a cuerpo técnico')+'</button>':App.staff?'<button class="link" data-a="go" data-r="ajustes">Usar mi equipo</button>':''}` : '';
  const same = r===lastRoute, sx = same ? [...v.querySelectorAll('.scroll')].map(s => s.scrollLeft) : []; lastRoute = r;
  v.className = 'v-'+r; v.innerHTML = VIEWS[r]();
  v.querySelectorAll('.scroll').forEach((s,i) => { if (sx[i]) s.scrollLeft = sx[i]; });
  v.querySelectorAll('.chips .on').forEach(c => { const p = c.parentElement; if (c.offsetLeft+c.offsetWidth>p.scrollLeft+p.clientWidth || c.offsetLeft<p.scrollLeft) p.scrollLeft = c.offsetLeft-20; });
  AFTER[r]?.(); v.scrollTop = same ? y : 0;
}
function route(){
  let r = location.hash.slice(1); if (!VIEWS[r] || !(r==='mas' || (r==='editor' ? ve('pizarra') : r==='cuentas'||r==='permisos' ? App.srv&&esAdmin() : secs().includes(r)))) r = 'inicio';
  if (App.route==='editor' && r!=='editor' && E.play!==null) { cancelAnimationFrame(E.play); E.play = null; E.t = 0; }
  App.route = r; render();
}
let started = false;
addEventListener('hashchange', () => started && route());
addEventListener('keydown', e => {
  if (App.route!=='editor' || !E.b || E.ro || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $('#dlg').open) return;
  if ((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='z') { e.preventDefault(); e.shiftKey?A.rehacer():A.deshacer(); }
  if ((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='c' && E.sel) { e.preventDefault(); A.copiar(); }
  if ((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='v' && E.copia) { e.preventDefault(); A.pegar(); }
  if ((e.key==='Delete'||e.key==='Backspace') && E.sel) { e.preventDefault(); A.borrarSel(); }
});

async function start(saved){
  const wait = (p, ms) => Promise.race([p, new Promise((_,j) => setTimeout(() => j(new Error('timeout')), ms))]);
  const use = n => window.claude?.use ? wait(claude.use(n), 12000).catch(() => null) : Promise.resolve(null);
  App.ui.yo = store.get('junior-yo')||'';
  use('downloads').then(d => App.downloads = d); use('sample').then(s => { App.sample = s; if (s && started && App.route==='fisico') refresh(); });
  if (window.claude?.servidor) {
    try { App.srv = await claude.servidor(); App.mode = 'real'; }
    catch { $('#view').innerHTML = `<div class="empty"><p>No hay conexión con los datos. Revisa tu internet y vuelve a intentar.</p><button class="btn" id="otravez">Reintentar</button></div>`; $('#otravez').onclick = () => location.reload(); return; }
  }
  if (window.claude?.use) {
    const [db,user] = await Promise.all([use('db'),use('user')]); App.db = db;
    if (user) App.canStaff = App.staff = (await wait(user.canEdit(), 8000).catch(() => null)) ?? false;
    else App.canStaff = App.staff = !db;
    if (user && !App.canStaff) { App.uid = (await wait(user.id(), 8000).catch(() => null)) || ''; App.puede = !!App.uid && (await wait(user.can('data.write'), 8000).catch(() => null))!==false; }
    if (db && !App.srv) { try { const c = await wait(db.doc('config/app').get(), 10000); if (c.exists && c.data().real) App.mode = 'real'; } catch { App.warn = 'No se pudo conectar con los datos. Cierra y vuelve a abrir la app.'; } }
  } else App.mode = store.get('junior-modo')||'demo';
  if (App.mode==='real' && App.db) subscribe();
  else { const l = store.get(localKey()); COLS.forEach(c => S[c] = {}); Object.assign(S, l || (App.mode==='demo' ? demoData() : {})); }
  if ((App.mode==='demo' || !App.db) && !S.config.app?.cal27) cargarCal();
  if (saved?.ui) Object.assign(App.ui, saved.ui);
  if (saved?.staff===false) App.staff = false;
  const dr = ed('pizarra') && store.get('junior-borrador'), mine = dr?.b && dr.mode===App.mode;
  if (saved?.route==='editor' && mine) Object.assign(E,{id:dr.id,b:dr.b,ro:false,changed:true});
  started = true; route();
  if (saved?.form) { try { openForm(saved.form.kind, saved.form.id, saved.form.draft); } catch {} }
  else if (mine && App.route!=='editor') dialog(`<h2>Quedó una pizarra sin guardar</h2><p>"${esc(dr.b.nombre)}" tiene cambios que no alcanzaste a guardar.</p><div class="row end"><button class="btn ghost" data-a="noBorrador">Descartar</button><button class="btn" data-a="siBorrador">Seguir editando</button></div>`);
  else setTimeout(avisoHoy, App.mode==='real'?1800:500);
}
A.noBorrador = () => { store.set('junior-borrador',null); closeDialog(); };
A.siBorrador = () => { const d = store.get('junior-borrador'); closeDialog(); openBoard(d.id,d.b,false); E.changed = true; };
{
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => { let f = null; if (form) { const d = formValues(); for (const k in d) if (d[k] instanceof File) delete d[k]; f = {kind:form.kind,id:form.id,draft:d}; } return {ui:App.ui, route:App.route, staff:App.staff, form:f}; });
  hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}
