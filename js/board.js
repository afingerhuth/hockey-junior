// Pizarra: lista, visor y editor.
const CATS = ['Ejercicio','Corto','Presión','Sistema de juego','Salida','Otro'];
const E = {b:null, id:null, step:0, tool:'mover', sel:null, tab:'piezas', undo:[], redo:[], play:null, t:0, drag:null, ro:true, changed:false};
VIEWS.pizarra = () => {
  const cat = App.ui.pcat || 'Todas', all = list('pizarras').filter(b => (App.staff || b.publicada) && (cat==='Todas' || b.cat===cat)).sort((a,b) => (b.creado||0)-(a.creado||0));
  return `<div class="head"><h1>Pizarra</h1>${ed('pizarra')?'<button class="btn" data-a="nuevaPizarra">Nueva pizarra</button>':''}</div>${chips('pcat',['Todas',...CATS].map(c => [c,c]),cat)}
  ${all.length?`<div class="cards">${all.map(b => `<article class="card board"><button class="thumb" data-a="verPizarra" data-id="${esc(b.id)}" aria-label="Abrir ${esc(b.nombre)}"><canvas data-th="${esc(b.id)}"></canvas></button><div class="pad"><h3>${esc(b.nombre)}</h3><p class="meta">${esc(b.cat)} · ${b.steps.length} ${b.steps.length===1?'paso':'pasos'}${App.staff?` · ${b.publicada?'La ven los jugadores':'Solo cuerpo técnico'}`:''}</p></div></article>`).join('')}</div>`:empty(App.staff?'Todavía no hay pizarras en esta categoría.':'El cuerpo técnico aún no publica pizarras aquí.')}`;
};
AFTER.pizarra = () => document.querySelectorAll('canvas[data-th]').forEach(c => thumb(c, S.pizarras[c.dataset.th]));
A.nuevaPizarra = () => dialog(`<h2>Nueva pizarra</h2><div class="pick">${[['vacia','Cancha vacía','Empieza desde cero'],['once','11 contra 11','Los dos equipos en 4-3-3'],['corto','Corto a favor','Con la salida y el remate animados'],['presion','Presión alta','Seis presionan la salida rival']].map(([k,t,d]) => `<button data-a="crearPizarra" data-k="${k}"><b>${t}</b><span>${d}</span></button>`).join('')}</div><div class="row end"><button class="btn ghost" data-a="close">Cancelar</button></div>`);
A.crearPizarra = el => { closeDialog(); const b = plantilla(el.dataset.k); b.nombre = 'Pizarra '+fShort(today()); openBoard(null, b, false); };
A.verPizarra = el => openBoard(el.dataset.id, clone(S.pizarras[el.dataset.id]), !ed('pizarra'));
function openBoard(id, b, ro){ if (E.play!==null) cancelAnimationFrame(E.play); Object.assign(E, {id, b, ro, step:0, tool:'mover', sel:null, undo:[], redo:[], play:null, t:0, drag:null, changed:!id}); go('editor'); }

VIEWS.editor = () => {
  if (!E.b) return empty('Abre una pizarra desde la lista.', '<button class="btn" data-a="go" data-r="pizarra">Ver pizarras</button>');
  const b = E.b;
  return `<div class="ed ${E.ro?'ro':''}"><div class="edtop"><button class="ic" data-a="salirPizarra" aria-label="Volver">${ICON.back}</button>
    ${E.ro?`<h1>${esc(b.nombre)}</h1>`:`<input id="bname" aria-label="Nombre de la pizarra" value="${esc(b.nombre)}" maxlength="70"><button class="btn" data-a="guardarPizarra">Guardar</button>`}</div>
  ${E.ro?'':`<div class="edopts"><select id="bcourt" aria-label="Cancha">${Object.entries(COURTS).map(([k,c]) => `<option value="${k}" ${b.court===k?'selected':''}>${c.n}</option>`).join('')}</select><select id="bturf" aria-label="Color de cancha">${[['azul','Cancha azul'],['verde','Cancha verde'],['blanco','Para imprimir']].map(([k,n]) => `<option value="${k}" ${b.turf===k?'selected':''}>${n}</option>`).join('')}</select><select id="bcat" aria-label="Categoría">${CATS.map(c => `<option ${b.cat===c?'selected':''}>${c}</option>`).join('')}</select><label class="check"><input id="bpub" type="checkbox" ${b.publicada?'checked':''}> <span>La ven los jugadores</span></label></div>`}
  <div class="stage" id="stage"><canvas id="cv" role="img" aria-label="Cancha"></canvas></div>
  <div class="steps" id="steps"></div>${E.ro?'':'<div id="tools"></div>'}
  <div class="row exp"><span class="meta">Exportar</span><button class="btn ghost" data-a="expPNG">PNG</button><button class="btn ghost" data-a="expPDF">PDF</button><button class="btn ghost" data-a="expVideo">Video</button>${!E.ro&&E.id?'<span class="grow"></span><button class="btn ghost" data-a="duplicarPizarra">Duplicar</button><button class="btn ghost danger" data-a="borrarPizarra">Eliminar</button>':''}</div></div>`;
};
let G = null, stageRO = null;
AFTER.editor = () => {
  if (!E.b) return;
  stageRO?.disconnect(); stageRO = new ResizeObserver(fit); stageRO.observe($('#stage')); fit(); paintSteps(); paintTools();
  const c = $('#cv'); if (E.ro) return;
  c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', () => { E.drag = null; paint(); });
};
function fit(){
  const st = $('#stage'), c = $('#cv'); if (!st || !c || !E.b || !st.clientWidth) return;
  const maxH = Math.max(280, innerHeight*(innerWidth<760 ? .56 : .62)), w = Math.floor(Math.min(st.clientWidth, maxH*geom(E.b.court,100).ratio)), r = Math.min(3, devicePixelRatio||1);
  G = geom(E.b.court, w); c.style.width = w+'px'; c.style.height = G.h+'px'; c.width = Math.round(w*r); c.height = Math.round(G.h*r); c.getContext('2d').setTransform(r,0,0,r,0,0); paint();
}
function paint(){
  const c = $('#cv'); if (!c || !G || !E.b) return; const x = c.getContext('2d');
  if (E.play!==null || E.t>0) { const f = frameAt(E.b,E.t); drawBoard(x,G,E.b,f.i,{pos:f.pos}); } else drawBoard(x,G,E.b,E.step,{sel:E.sel, draft:E.drag?.line});
}
const cur = () => E.b.steps[E.step];

/* ----- Historial y propagación entre pasos ----- */
function snap(){ E.undo.push(JSON.stringify(E.b)); if (E.undo.length>60) E.undo.shift(); E.redo = []; E.changed = true; keepDraft(); }
function keepDraft(){ clearTimeout(E.dt); E.dt = setTimeout(() => { if (E.b && !E.ro && E.changed) store.set('junior-borrador', {id:E.id, b:E.b, mode:App.mode}); }, 500); }
function travel(from, to){
  if (!from.length) return; stopPlay(); to.push(JSON.stringify(E.b)); const {nombre,cat,publicada} = E.b;
  E.b = {...JSON.parse(from.pop()), nombre, cat, publicada:!!publicada}; E.step = Math.min(E.step, E.b.steps.length-1); E.sel = null; $('#bcourt').value = E.b.court; $('#bturf').value = E.b.turf; fit(); paintSteps(); paintTools(); keepDraft();
}
A.deshacer = () => travel(E.undo, E.redo); A.rehacer = () => travel(E.redo, E.undo);
function change(fn){                        // lo que cambia en un paso se arrastra a los siguientes
  const old = E.b.steps.map(endPos); fn();
  E.b.steps.forEach((st,j) => {
    if (j>0) { const ne = endPos(E.b.steps[j-1]); for (const id in st.pos) if (old[j-1]?.[id] && ne[id] && dist(st.pos[id],old[j-1][id])<.01) st.pos[id] = ne[id]; }
    for (const l of st.lines) { const id = l.obj||l.ball; if (id && st.pos[id]) l.pts[0] = st.pos[id]; }
  });
}

/* ----- Toques en la cancha ----- */
const at = e => { const r = $('#cv').getBoundingClientRect(); return G.m([e.clientX-r.left, e.clientY-r.top]); };
const item = id => E.b.items.find(i => i.id===id);
function hit(p){
  const st = cur(); let best = null, bd = Math.max(radius(G)*1.25, 20)/G.k;
  for (const i of E.b.items) { if (isZone(i) || !st.pos[i.id]) continue; const d = dist(st.pos[i.id],p)-(i.t==='bola'?.3:0); if (d<bd) { bd = d; best = i.id; } }
  if (best) return best;
  for (const l of st.lines) for (let n=1;n<l.pts.length;n++) { const a = l.pts[n-1], b = l.pts[n], q = (b[0]-a[0])**2+(b[1]-a[1])**2, t = q?Math.max(0,Math.min(1,((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/q)):0; if (dist(p,[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])<14/G.k) return l.id; }
  for (const i of [...E.b.items].reverse()) { const c = st.pos[i.id]; if (isZone(i) && c && Math.abs(p[0]-c[0])<i.w/2 && Math.abs(p[1]-c[1])<i.h/2) return i.id; }
  return null;
}
function near(p, pos, test, r){ let b = null, bd = r; for (const i of E.b.items) if (pos[i.id] && test(i)) { const d = dist(pos[i.id],p); if (d<bd) { bd = d; b = i.id; } } return b; }
function addItem(t, p, extra={}){
  const id = uid(); snap();
  if (t==='ja'||t==='jb') { const used = E.b.items.filter(i => i.t===t).map(i => i.num); let n = 2; while (used.includes(n)) n++; extra.num = n; }
  E.b.items.push({id,t,...extra}); E.b.steps.forEach(s => s.pos[id] = [...p]); return id;
}
function down(e){
  if (E.play!==null || E.t>0) { stopPlay(); return; }
  if (E.drag) return;
  e.preventDefault(); try { $('#cv').setPointerCapture(e.pointerId); } catch {}
  const p = at(e), t = E.tool;
  if (t==='mover') {
    const z = item(E.sel), c = z && isZone(z) && cur().pos[z.id];
    if (c && dist(p,[c[0]+z.w/2,c[1]+z.h/2])*G.k<24) { snap(); E.drag = {k:'size', z, c:[c[0]-z.w/2,c[1]-z.h/2]}; return; }
    const id = hit(p); E.sel = id; if (item(id)) E.drag = {k:'item', id, off:[cur().pos[id][0]-p[0],cur().pos[id][1]-p[1]], moved:false, p0:p}; paint(); paintTools();
  } else if (t in PIECES) { E.sel = addItem(t,p); paint(); paintTools(); }
  else if (t in ZONES) { snap(); const z = {id:uid(), t, w:1, h:1, color:'#ffc629'}; E.b.items.push(z); E.b.steps.forEach(s => s.pos[z.id] = [...p]); E.sel = z.id; E.drag = {k:'size', z, c:p, fresh:true}; }
  else if (t==='texto') { E.pend = p; openForm('texto'); }
  else if (t in LINES) E.drag = {k:'line', line:{id:uid(), t, pts:[p,p]}};
}
function move(e){
  const d = E.drag; if (!d) return; const p = at(e);
  if (d.k==='line') { const l = d.line; if (LINES[l.t].straight) l.pts = [l.pts[0],p]; else if (dist(l.pts[l.pts.length-1],p)>.8) l.pts.push(p); }
  else if (d.k==='size') { const w = Math.max(2,Math.abs(p[0]-d.c[0])), h = Math.max(2,Math.abs(p[1]-d.c[1])), c = [d.c[0]+(p[0]<d.c[0]?-w:w)/2, d.c[1]+(p[1]<d.c[1]?-h:h)/2]; d.z.w = w; d.z.h = h; E.b.steps.forEach((s,i) => { if (d.fresh || i>=E.step) s.pos[d.z.id] = [...c]; }); }
  else { if (!d.moved) { if (dist(p,d.p0)*G.k<5) return; snap(); d.moved = true; } change(() => { cur().pos[d.id] = [p[0]+d.off[0],p[1]+d.off[1]]; }); }
  paint();
}
function up(){
  const d = E.drag; E.drag = null; if (!d) return;
  if (d.k==='size') { if (d.fresh && d.z.w<=2 && d.z.h<=2) d.z.w = d.z.h = 10; E.tool = 'mover'; }
  if (d.k==='line') addLine(d.line);
  paint(); paintTools(); paintSteps();
}
function addLine(l){
  if (dist(l.pts[0],l.pts[l.pts.length-1])<1.2 && l.pts.length<4) return;
  if (l.pts.length>2 && dist(l.pts[0],l.pts[1])<.01) l.pts.splice(1,1);
  snap(); let st = cur();
  if (!LINES[l.t].act) { st.lines.push(l); return; }
  const a = l.pts[0], R = Math.max(4, 30/G.k), ball = i => i.t==='bola', who = l.t==='conduccion'||l.t==='despl' ? isPlayer : ball;
  let id = near(a, st.pos, i => who(i)&&!moves(st,i.id), R);
  if (!id) { const n = near(a, endPos(st), i => who(i)&&moves(st,i.id), R); if (n) { insertStep(); st = cur(); id = n; toast('Se creó el paso '+(E.step+1)+' para esta acción'); } }
  if (!id) { st.lines.push(l); toast(who===ball ? 'Para animarla, parte la flecha desde la pelota' : 'Para animarla, parte la flecha desde un jugador'); return; }
  if (who===ball) l.ball = id;
  else { l.obj = id; if (l.t==='conduccion') { const bp = near(st.pos[id], st.pos, i => ball(i)&&!moves(st,i.id), 6); if (bp) l.ball = bp; } }
  change(() => { l.pts[0] = st.pos[id]; st.lines.push(l); });
}
function insertStep(){ const s = newStep(endPos(cur())); E.b.steps.splice(E.step+1,0,s); E.step++; E.sel = null; }
FORMS.texto = id => { const i = id && item(id); return {title:i?'Editar texto':'Escribir en la cancha', fields:[{k:'txt',label:'Texto',req:1}], values:{txt:i?i.txt:''}, save:v => { if (i) { snap(); i.txt = v.txt; } else E.sel = addItem('texto', E.pend, {txt:v.txt}); E.tool = 'mover'; return 'Texto agregado'; }}; };
FORMS.ficha = id => { const i = item(id); return {title:'Editar jugador', fields:[{k:'num',label:'Número',type:'number',half:1},{k:'name',label:'Nombre bajo la ficha',half:1}], values:{num:i.num,name:i.name||''}, save:v => { snap(); i.num = v.num ?? ''; i.name = v.name; }}; };

/* ----- Barras ----- */
const TOOLIC = {
  ja:'<circle cx="12" cy="12" r="8" fill="#d8261c" stroke="#fff"/>', jb:'<circle cx="12" cy="12" r="8" fill="#fff" stroke="#10264d"/>', pa:'<rect x="5" y="5" width="14" height="14" fill="#d8261c" stroke="#fff"/>', pb:'<rect x="5" y="5" width="14" height="14" fill="#fff" stroke="#10264d"/>', persona:'<circle cx="12" cy="12" r="8" fill="#ffc629" stroke="#10264d"/>', bola:'<circle cx="12" cy="12" r="5" fill="#ffe45c" stroke="#111"/>', cono:'<path d="M12 4l7 15H5z" fill="#ff7a1a"/>', arco:'<path d="M4 18V7h16v11"/>',
  pase:'<path d="M3 12h15M14 7l6 5-6 5"/>', conduccion:'<path d="M2 12c2-6 4-6 5 0s3 6 5 0 3-3 5 0M16 8l5 4-5 4"/>', despl:'<path d="M3 12h13" stroke-dasharray="3 4"/><path d="M15 7l6 5-6 5"/>', tiro:'<path d="M3 9h11M3 15h11M14 5l7 7-7 7z"/>', libre:'<circle cx="6" cy="12" r="4"/><path d="M10 12h9M15 8l5 4-5 4"/>', recta:'<path d="M4 19L20 5"/>', flecha:'<path d="M4 19L19 6M12 6h7v7"/>', punteada:'<path d="M4 19L20 5" stroke-dasharray="3 4"/>', puntflecha:'<path d="M4 19L18 7" stroke-dasharray="3 4"/><path d="M12 6h7v7"/>', mano:'<path d="M3 16c4-12 6-10 8-3s5 5 10-5"/>', manopunt:'<path d="M3 16c4-12 6-10 8-3s5 5 10-5" stroke-dasharray="3 4"/>',
  circulo:'<circle cx="12" cy="12" r="8" fill="#ffc62955"/>', triangulo:'<path d="M12 4l9 16H3z" fill="#ffc62955"/>', rect:'<rect x="3" y="6" width="18" height="12" fill="#ffc62955"/>', texto:'<path d="M5 6V5h14v1M12 5v14M9 19h6"/>', mover:'<path d="M5 3l14 8-6 2-2 6z"/>'};
const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
function paintTools(){
  const el = $('#tools'); if (!el) return;
  const byAct = a => Object.entries(LINES).filter(([,l]) => !!l.act===a).map(([k,l]) => [k,l.n]);
  const sets = {piezas:Object.entries(PIECES), acciones:byAct(true), lineas:byAct(false), zonas:[...Object.entries(ZONES),['texto','Texto']]};
  const i = item(E.sel), l = !i && cur().lines.find(z => z.id===E.sel);
  const hint = {piezas:'Elige una pieza y toca la cancha.', acciones:'Arrastra desde un jugador o la pelota. Cada flecha se anima al reproducir.', lineas:'Arrastra sobre la cancha para dibujar.', zonas:'Arrastra para dar el tamaño.'}[E.tab];
  el.innerHTML = `<div class="tbar"><button class="tool ${E.tool==='mover'?'on':''}" data-a="tool" data-t="mover">${svg(TOOLIC.mover)}<span>Mover</span></button><div class="seg">${[['piezas','Piezas'],['acciones','Acciones'],['lineas','Líneas'],['zonas','Zonas y texto']].map(([k,n]) => `<button class="${E.tab===k?'on':''}" data-a="ttab" data-t="${k}">${n}</button>`).join('')}</div><button class="ic" data-a="deshacer" aria-label="Deshacer" ${E.undo.length?'':'disabled'}>${ICON.undo}</button><button class="ic flip" data-a="rehacer" aria-label="Rehacer" ${E.redo.length?'':'disabled'}>${ICON.undo}</button></div>
  <div class="tgrid">${sets[E.tab].map(([k,n]) => `<button class="tool ${E.tool===k?'on':''}" data-a="tool" data-t="${k}">${svg(TOOLIC[k])}<span>${n}</span></button>`).join('')}</div>
  ${i||l?`<div class="props">${i&&isPlayer(i)?`<button class="btn ghost" data-a="form" data-k="ficha" data-id="${esc(i.id)}">Número y nombre</button>`:''}${i?.t==='texto'?`<button class="btn ghost" data-a="form" data-k="texto" data-id="${esc(i.id)}">Editar</button><button class="btn ghost" data-a="tam" data-v="1.25">Más grande</button><button class="btn ghost" data-a="tam" data-v="0.8">Más chico</button>`:''}${i?.t==='arco'?'<button class="btn ghost" data-a="girar">Girar</button>':''}<span class="sw">${[['#d8261c','rojo'],['#ffffff','blanco'],['#ffc629','amarillo'],['#ff7a1a','naranjo'],['#35c46b','verde'],['#38bdf8','celeste'],['#111827','negro']].map(([c,n]) => `<button style="background:${c}" data-a="color" data-v="${c}" aria-label="Color ${n}"></button>`).join('')}</span><button class="btn ghost danger" data-a="borrarSel">Borrar</button></div>`:`<p class="hint">${hint}</p>`}`;
}
A.tool = el => { E.tool = el.dataset.t; if (E.play!==null||E.t>0) stopPlay(); if (E.tool!=='mover') E.sel = null; paint(); paintTools(); };
A.ttab = el => { E.tab = el.dataset.t; paintTools(); };
const selObj = () => item(E.sel) || cur().lines.find(z => z.id===E.sel);
A.color = el => { const o = selObj(); if (!o) return; snap(); o.color = el.dataset.v; paint(); paintTools(); };
A.tam = el => { snap(); const o = item(E.sel); o.size = Math.max(.6, Math.min(4, (o.size||1)*el.dataset.v)); paint(); };
A.girar = () => { snap(); const o = item(E.sel); o.rot = ((o.rot||0)+45)%360; paint(); };
A.borrarSel = () => {
  snap(); const id = E.sel;
  if (item(id)) { E.b.items = E.b.items.filter(i => i.id!==id); E.b.steps.forEach(s => { delete s.pos[id]; s.lines = s.lines.filter(l => l.obj!==id && !(l.ball===id && !l.obj)); s.lines.forEach(l => { if (l.ball===id) delete l.ball; }); }); }
  else change(() => { cur().lines = cur().lines.filter(l => l.id!==id); });
  E.sel = null; paint(); paintTools();
};

function paintSteps(){
  const el = $('#steps'); if (!el) return; const n = E.b.steps.length;
  el.innerHTML = `<button class="btn play" data-a="play">${E.play!==null?ICON.pause:ICON.play}<span>${E.play!==null?'Pausa':'Reproducir'}</span></button><div class="chips scroll">${E.b.steps.map((s,i) => `<button class="chip ${i===E.step?'on':''}" data-a="paso" data-i="${i}">Paso ${i+1}</button>`).join('')}</div>${E.ro?'':`<button class="btn ghost" data-a="masPaso">Agregar paso</button>${n>1?`<button class="ic" data-a="menosPaso" aria-label="Quitar este paso">${ICON.trash}</button>`:''}<label class="dur"><span>Duración</span><input id="bdur" type="range" min="0.6" max="5" step="0.2" value="${cur().dur}"><output>${cur().dur} s</output></label>`}`;
}
A.paso = el => { stopPlay(); E.step = +el.dataset.i; E.sel = null; paint(); paintSteps(); paintTools(); };
A.masPaso = () => { stopPlay(); snap(); insertStep(); paint(); paintSteps(); paintTools(); };
A.menosPaso = () => { stopPlay(); snap(); E.b.steps.splice(E.step,1); E.step = Math.max(0,E.step-1); E.sel = null; paint(); paintSteps(); paintTools(); };
function stopPlay(){ if (E.play!==null) cancelAnimationFrame(E.play); const was = E.play!==null || E.t>0; E.play = null; E.t = 0; if (was && $('#cv') && E.b) { paint(); paintSteps(); } }
A.play = () => {
  if (E.play!==null) { cancelAnimationFrame(E.play); E.play = null; paintSteps(); return; }
  const tot = duration(E.b); E.sel = null; let last = performance.now(), shown = -1;
  const tick = now => {
    E.t = Math.min(tot, E.t+Math.max(0,Math.min(.1,(now-last)/1000))); last = now; const f = frameAt(E.b,E.t).i;
    if (f!==shown) { shown = E.step = f; paintSteps(); }
    paint();
    if (E.t<tot && $('#cv')) E.play = requestAnimationFrame(tick); else { E.play = null; E.t = 0; E.step = 0; paint(); paintSteps(); }
  };
  E.play = requestAnimationFrame(tick); paintTools();
};
document.addEventListener('input', e => { const b = E.b, t = e.target; if (!b || App.route!=='editor') return;
  if (t.id==='bname') { b.nombre = t.value; E.changed = true; keepDraft(); }
  if (t.id==='bdur') { cur().dur = +t.value; t.nextElementSibling.textContent = t.value+' s'; E.changed = true; keepDraft(); } });
document.addEventListener('change', e => { const b = E.b, t = e.target; if (!b || App.route!=='editor') return;
  if (t.id==='bcourt') { snap(); b.court = t.value; fit(); } if (t.id==='bturf') { snap(); b.turf = t.value; paint(); }
  if (t.id==='bcat') { b.cat = t.value; E.changed = true; keepDraft(); } if (t.id==='bpub') { b.publicada = t.checked; E.changed = true; keepDraft(); } });
A.guardarPizarra = () => { const b = E.b; b.nombre = b.nombre.trim() || 'Pizarra sin nombre'; if (!b.creado || (b.publicada && !S.pizarras[E.id]?.publicada)) b.creado = Date.now(); E.id = put('pizarras', E.id||uid(), clone(b)); E.changed = false; clearTimeout(E.dt); store.set('junior-borrador', null); toast('Pizarra guardada'); render(); };
const leave = () => { stopPlay(); E.b = null; E.changed = false; go('pizarra'); };
A.salirPizarra = () => { if (E.changed && !E.ro) return dialog('<h2>Hay cambios sin guardar</h2><p>¿Qué hacemos con esta pizarra?</p><div class="row end"><button class="btn ghost danger" data-a="descartar">Descartar</button><button class="btn" data-a="guardarSalir">Guardar y salir</button></div>'); leave(); };
A.descartar = () => { closeDialog(); clearTimeout(E.dt); store.set('junior-borrador', null); leave(); };
A.guardarSalir = () => { closeDialog(); A.guardarPizarra(); leave(); };
A.duplicarPizarra = () => { const b = clone(E.b); b.nombre += ' (copia)'; b.publicada = false; delete b.creado; openBoard(null, b, false); toast('Estás en la copia. Guárdala cuando termines.'); };
A.borrarPizarra = el => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Seguro? Eliminar'; return; } del('pizarras', E.id); clearTimeout(E.dt); store.set('junior-borrador', null); leave(); toast('Pizarra eliminada'); };

/* ----- Exportar ----- */
function sheet(width){
  const g = geom(E.b.court, width), bar = Math.round(width*.05), c = document.createElement('canvas'); c.width = Math.round(width/2)*2; c.height = Math.round((g.h+bar)/2)*2; const x = c.getContext('2d'), b = E.b;
  return {c, draw(i, pos){ x.setTransform(1,0,0,1,0,0); x.fillStyle = '#0b2668'; x.fillRect(0,0,c.width,c.height); x.fillStyle = '#fff'; x.font = `700 ${bar*.58}px "Barlow Condensed", sans-serif`; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(b.nombre, bar*.4, bar/2, c.width*.5); x.textAlign = 'right'; const lh = bar*.56, lw = logoImg.naturalWidth ? lh*logoImg.naturalWidth/logoImg.naturalHeight : 0; if (lw) x.drawImage(logoImg, c.width-bar*.4-lw, (bar-lh)/2, lw, lh); x.fillText(`Paso ${i+1} de ${b.steps.length}`, c.width-bar*.8-lw, bar/2); x.translate(0,bar); drawBoard(x,g,b,i,pos?{pos}:{}); }};
}
const blobOf = (c,t,q) => new Promise(r => c.toBlob(r,t,q));
const expW = () => COURTS[E.b.court].rot ? 1200 : 1800;
A.expPNG = async () => { const s = sheet(expW()); s.draw(E.step); saveFile(slug(E.b.nombre)+(E.b.steps.length>1?'-paso-'+(E.step+1):'')+'.png', await blobOf(s.c,'image/png')); };
A.expPDF = async () => { const s = sheet(expW()), pages = [], name = slug(E.b.nombre), n = E.b.steps.length; for (let i=0;i<n;i++) { s.draw(i); pages.push(new Uint8Array(await (await blobOf(s.c,'image/jpeg',.92)).arrayBuffer())); } saveFile(name+'.pdf', makePDF(pages,s.c.width,s.c.height)); };
function makePDF(jpgs, w, h){
  const enc = new TextEncoder(), parts = [], off = []; let len = 0;
  const push = d => { const u = typeof d==='string'?enc.encode(d):d; parts.push(u); len += u.length; }, obj = (n,...d) => { off[n] = len; push(`${n} 0 obj\n`); d.forEach(push); push('\nendobj\n'); };
  const land = w>h, PW = land?842:595, PH = land?595:842, k = Math.min((PW-40)/w,(PH-40)/h), iw = w*k, ih = h*k, N = jpgs.length;
  push('%PDF-1.4\n'); obj(1,'<</Type/Catalog/Pages 2 0 R>>'); obj(2,`<</Type/Pages/Count ${N}/Kids[${jpgs.map((_,i) => `${3+i*3} 0 R`).join(' ')}]>>`);
  jpgs.forEach((j,i) => { const a = 3+i*3, s = `q ${iw.toFixed(2)} 0 0 ${ih.toFixed(2)} ${((PW-iw)/2).toFixed(2)} ${((PH-ih)/2).toFixed(2)} cm /I Do Q`;
    obj(a,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Contents ${a+1} 0 R/Resources<</XObject<</I ${a+2} 0 R>>>>>>`); obj(a+1,`<</Length ${s.length}>>stream\n${s}\nendstream`);
    obj(a+2,`<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>stream\n`,j,'\nendstream'); });
  const x = len, n = 3+N*3; push(`xref\n0 ${n}\n0000000000 65535 f \n`); for (let i=1;i<n;i++) push(String(off[i]).padStart(10,'0')+' 00000 n \n'); push(`trailer<</Size ${n}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts,{type:'application/pdf'});
}
A.expVideo = async () => {
  if (E.rec) return;
  const mime = window.MediaRecorder && ['video/mp4;codecs=avc1.640028','video/mp4','video/webm;codecs=vp9','video/webm'].find(m => MediaRecorder.isTypeSupported(m));
  if (!mime || !HTMLCanvasElement.prototype.captureStream) return toast('Este navegador no puede grabar video. Prueba con Chrome o Safari actualizado.');
  stopPlay(); E.rec = true; const b = E.b, s = sheet(COURTS[b.court].rot?900:1280), run = duration(b), tot = run+.4; s.draw(0);
  dialog('<h2>Grabando el video</h2><p>Se graba a velocidad real. Mantén esta pantalla abierta.</p><progress id="pg" max="1" value="0"></progress>');
  try {
    const rec = new MediaRecorder(s.c.captureStream(30), {mimeType:mime, videoBitsPerSecond:5e6}), ch = []; rec.ondataavailable = e => e.data.size && ch.push(e.data);
    const done = new Promise((r,j) => { rec.onstop = r; rec.onerror = j; }); rec.start(500); const t0 = performance.now();
    await new Promise(r => { const iv = setInterval(() => { const t = (performance.now()-t0)/1000, f = frameAt(b,Math.min(t,run)); s.draw(f.i,f.pos); const p = $('#pg'); if (p) p.value = t/tot; if (t>=tot) { clearInterval(iv); r(); } }, 33); });
    rec.stop(); await done; const type = mime.split(';')[0]; E.video = {name:slug(b.nombre)+(type.endsWith('mp4')?'.mp4':'.webm'), blob:new Blob(ch,{type})};
    dialog('<h2>Video listo</h2><p>La animación también queda en la app con la pizarra, así que los jugadores la pueden reproducir sin descargarla.</p><div class="row end"><button class="btn ghost" data-a="close">Cerrar</button><button class="btn" data-a="bajarVideo">Descargar video</button></div>');
  } catch { closeDialog(); toast('No se pudo grabar el video en este dispositivo.'); }
  E.rec = false;
};
A.bajarVideo = () => { closeDialog(); saveFile(E.video.name, E.video.blob); };
