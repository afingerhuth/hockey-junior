// Pizarra: lista, visor y editor.
const CATS = ['Ejercicio','Corto','Presión','Sistema de juego','Salida','Otro'];
const E = {b:null, id:null, step:0, tool:'mover', sel:null, full:false, pid:null, undo:[], redo:[], play:null, t:0, drag:null, ro:true, changed:false, lista:null, luz:null, junto:false, notas:false, abiertas:new Set(), pts:[]};
VIEWS.pizarra = () => {
  const cat = App.ui.pcat || 'Todas', all = list('pizarras').filter(b => (App.staff || b.publicada) && (cat==='Todas' || b.cat===cat)).sort((a,b) => (b.creado||0)-(a.creado||0));
  return `<div class="head"><h1>Pizarra</h1>${ed('pizarra')?'<button class="btn" data-a="nuevaPizarra">Nueva pizarra</button>':''}</div>${chips('pcat',['Todas',...CATS].map(c => [c,c]),cat)}
  ${all.length?`<div class="cards">${all.map(b => `<article class="card board"><button class="thumb" data-a="verPizarra" data-id="${esc(b.id)}" aria-label="Abrir ${esc(b.nombre)}"><canvas data-th="${esc(b.id)}"></canvas></button><div class="pad"><h3>${esc(b.nombre)}</h3><p class="meta">${esc(b.cat)} · ${b.steps.length} ${b.steps.length===1?'paso':'pasos'}${App.staff?` · ${b.publicada?'La ven los jugadores':'Solo cuerpo técnico'}`:''}</p></div></article>`).join('')}</div>`:empty(App.staff?'Todavía no hay pizarras en esta categoría.':'El cuerpo técnico aún no publica pizarras aquí.')}`;
};
AFTER.pizarra = () => document.querySelectorAll('canvas[data-th]').forEach(c => thumb(c, S.pizarras[c.dataset.th]));
A.nuevaPizarra = () => dialog(`<h2>Nueva pizarra</h2><div class="pick">${[['vacia','Cancha vacía','Empieza desde cero'],['once','11 contra 11','Los dos equipos en 4-3-3'],['corto','Corto a favor','Con la salida y el remate animados'],['presion','Presión alta','Seis presionan la salida rival']].map(([k,t,d]) => `<button data-a="crearPizarra" data-k="${k}"><b>${t}</b><span>${d}</span></button>`).join('')}</div><div class="row end"><button class="btn ghost" data-a="close">Cancelar</button></div>`);
A.crearPizarra = el => { closeDialog(); const b = plantilla(el.dataset.k); b.nombre = 'Pizarra '+fShort(today()); if (innerHeight>innerWidth) b.court = {h:'v',mh:'mv'}[b.court]||b.court; openBoard(null, b, false); };
A.verPizarra = el => openBoard(el.dataset.id, clone(S.pizarras[el.dataset.id]), !ed('pizarra'));
function openBoard(id, b, ro){ if (E.play!==null) cancelAnimationFrame(E.play); Object.assign(E, {id, b, ro, step:0, tool:'mover', sel:null, full:false, undo:[], redo:[], play:null, t:0, drag:null, changed:!id, luz:null, junto:false, notas:false, abiertas:new Set(), pts:[]}); go('editor'); }

VIEWS.editor = () => {
  if (!E.b) return empty('Abre una pizarra desde la lista.', '<button class="btn" data-a="go" data-r="pizarra">Ver pizarras</button>');
  const b = E.b;
  return `<div class="ed ${E.ro?'ro':''}"><div class="edtop"><button class="ic" data-a="salirPizarra" aria-label="Volver">${ICON.back}</button>
    ${E.ro?`<h1>${esc(b.nombre)}</h1>`:`<input id="bname" aria-label="Nombre de la pizarra" value="${esc(b.nombre)}" maxlength="70"><button class="btn" data-a="guardarPizarra">Guardar</button>`}<button class="ic" data-a="opciones" aria-label="${E.ro?'Exportar':'Cancha y opciones'}">${svg(TOOLIC.menu)}</button></div>
  <div class="mid ${listaAbierta()?'conlista':''}" id="mid"><aside class="lista" id="lista" aria-label="Movimientos"></aside><div class="cancha"><div class="stage" id="stage"><canvas id="cv" role="img" aria-label="Cancha"></canvas><button class="lbtn" data-a="verLista" aria-label="Ver la lista de movimientos">${svg(TOOLIC.lista)}</button><button class="nbtn" id="nbtn" data-a="verNotas" hidden>Notas</button></div><div class="notas" id="notas" hidden></div></div></div>
  <div class="steps" id="steps"></div>${E.ro?'':'<div class="props" id="props"></div><div class="tbar" id="tools"></div>'}</div>`;
};
let G = null, stageRO = null;
const botFull = () => `<button class="ic" data-a="completa" aria-label="${E.full?'Salir de pantalla completa':'Pantalla completa'}">${svg(E.full?TOOLIC.achicar:TOOLIC.agrandar)}</button>`;
AFTER.editor = () => {
  if (!E.b) return;
  document.body.classList.toggle('pizfull', E.full);
  stageRO?.disconnect(); stageRO = new ResizeObserver(fit); stageRO.observe($('#stage')); fit(); paintSteps(); paintTools();
  const c = $('#cv'); if (E.ro) return;
  c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', e => { if (e.pointerId===E.pid) up(e); });
};
// Pantalla completa propia: esconde el menú de la app. No usa la del navegador, que en iPhone no existe y en iPad se cierra sola.
A.completa = () => { E.full = !E.full; render(); };
addEventListener('hashchange', () => { if (location.hash!=='#editor') { E.full = false; document.body.classList.remove('pizfull'); } });
addEventListener('keydown', e => { if (e.key==='Escape' && E.full && !$('#dlg').open) A.completa(); });
function fit(){
  const st = $('#stage'), c = $('#cv'); if (!st || !c || !E.b || !st.clientWidth || !st.clientHeight) return;
  const cabe = rot => Math.floor(Math.min(st.clientWidth, st.clientHeight*geom(E.b.court,100,rot).ratio)), own = COURTS[E.b.court].rot, k = rot => geom(E.b.court, cabe(rot), rot).k;
  const rot = E.full && k(1-own)>k(own)*1.05 ? 1-own : own, r = Math.min(3, devicePixelRatio||1);      // en pantalla completa la cancha gira para aprovechar el espacio
  G = geom(E.b.court, cabe(rot), rot); c.style.width = G.w+'px'; c.style.height = G.h+'px'; c.width = Math.round(G.w*r); c.height = Math.round(G.h*r); c.getContext('2d').setTransform(r,0,0,r,0,0); paint();
}
function paint(){
  const c = $('#cv'); if (!c || !G || !E.b) return; const x = c.getContext('2d');
  if (E.play!==null || E.t>0) { const f = frameAt(E.b,E.t); drawBoard(x,G,E.b,f.i,{pos:f.pos,g:f.g}); } else { drawBoard(x,G,E.b,E.step,{sel:E.sel, luz:E.luz, draft:E.drag?.line, sombra:!E.ro}); if (E.pts.length) pintaPuntos(x); }
}
function pintaPuntos(x){                    // la forma libre mientras se marca; el primer punto es donde se cierra
  const q = E.pts.map(G.s); x.save(); x.beginPath(); q.forEach((p,i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.strokeStyle = '#ffc629'; x.lineWidth = 2; x.setLineDash([6,4]); x.stroke(); x.setLineDash([]);
  q.forEach((p,i) => { x.beginPath(); x.arc(p[0],p[1],i?5:9,0,7); x.fillStyle = i?'#ffc629':'#fff'; x.fill(); x.strokeStyle = '#111'; x.lineWidth = 1.5; x.stroke(); });
  x.restore();
}
function marcaPunto(p){
  const px = q => dist(q,p)*G.k;
  if (E.pts.length>2 && px(E.pts[0])<24) return cierraForma();
  if (E.pts.length && px(E.pts[E.pts.length-1])<10) return;      // toque repetido
  E.pts.push(p); paint(); paintTools();
}
function cierraForma(){
  const v = E.pts; if (v.length<3) return; snap();
  const xs = v.map(p => p[0]), ys = v.map(p => p[1]), c = [(Math.min(...xs)+Math.max(...xs))/2, (Math.min(...ys)+Math.max(...ys))/2];
  const z = {id:uid(), t:'poligono', pts:v.map(p => [p[0]-c[0], p[1]-c[1]]), color:'#ffc629'}; E.b.items.push(z); E.b.steps.forEach(s => s.pos[z.id] = [...c]);
  E.pts = []; E.sel = z.id; E.tool = 'mover'; paint(); paintTools();
}
A.cerrarForma = cierraForma;
A.cancelarForma = () => { E.pts = []; paint(); paintTools(); };
const cur = () => E.b.steps[E.step];

/* ----- Historial y propagación entre pasos ----- */
function snap(){ E.undo.push(JSON.stringify(E.b)); if (E.undo.length>60) E.undo.shift(); E.redo = []; E.changed = true; keepDraft(); }
function keepDraft(){ clearTimeout(E.dt); E.dt = setTimeout(() => { if (E.b && !E.ro && E.changed) store.set('junior-borrador', {id:E.id, b:E.b, mode:App.mode}); }, 500); }
function travel(from, to){
  if (!from.length) return; stopPlay(); to.push(JSON.stringify(E.b)); const {nombre,cat,publicada,modo,vel} = E.b;
  E.b = {...JSON.parse(from.pop()), nombre, cat, publicada:!!publicada, modo:modo||'auto', vel:vel||1}; E.step = Math.min(E.step, E.b.steps.length-1); E.sel = null; E.luz = null; fit(); paintSteps(); paintTools(); keepDraft();
}
A.deshacer = () => { if (E.pts.length) { E.pts.pop(); paint(); paintTools(); } else travel(E.undo, E.redo); }; A.rehacer = () => travel(E.redo, E.undo);
function change(fn){                        // lo que cambia en un paso se arrastra a los siguientes
  const old = E.b.steps.map(endPos); fn();
  E.b.steps.forEach((st,j) => {
    if (j>0) { const ne = endPos(E.b.steps[j-1]); for (const id in st.pos) if (old[j-1]?.[id] && ne[id] && dist(st.pos[id],old[j-1][id])<.01) st.pos[id] = ne[id]; }
    encadenar(st);
  });
}
function mudar(l, n, p){ const d = [p[0]-l.pts[n][0], p[1]-l.pts[n][1]], z = l.pts.length-1; if (d[0]||d[1]) l.pts = l.pts.map((q,i) => { const f = n ? i/z : 1-i/z; return [q[0]+d[0]*f, q[1]+d[1]*f]; }); }   // mueve una punta y acomoda la curva
function encadenar(st){                     // cada flecha parte donde quedó su jugador o su pelota
  const p = {...st.pos}, cola = acts(st).map(l => ({l, m:turno(l)})); let n = 0;
  while (cola.length) {
    const m = cola[0].m, usados = new Set(), g = [];
    while (cola.length && cola[0].m===m) { const {l} = cola[0]; if (l.t==='conduccion') { const b = near(p[l.obj], p, i => i.t==='bola', 6); if (b) l.ball = b; else delete l.ball; } if ([l.obj,l.ball].some(id => id && usados.has(id))) break; [l.obj,l.ball].forEach(id => id && usados.add(id)); g.push(l); cola.shift(); }
    for (const l of g) { l.m = n; mudar(l, 0, p[l.obj||l.ball]); }
    g.filter(l => l.obj).forEach(l => llegar(p,l));
    for (const l of g) if (!l.obj) { if (l.to) { const q = p[l.to], a = l.pts[0], d = q && dist(a,q); if (!q) delete l.to; else if (d>1.5) mudar(l, l.pts.length-1, [q[0]+(a[0]-q[0])*1.35/d, q[1]+(a[1]-q[1])*1.35/d]); } llegar(p,l); }
    n++;
  }
}

/* ----- Toques en la cancha ----- */
const at = e => { const r = $('#cv').getBoundingClientRect(); return G.m([e.clientX-r.left, e.clientY-r.top]); };
const item = id => E.b.items.find(i => i.id===id);
function hit(p){
  const st = cur(); let best = null, bd = Math.max(radius(G)*1.25, 20)/G.k;
  const rect = i => i.t==='texto'||i.t==='arco'||i.t==='barrera';
  for (const i of E.b.items) { if (isZone(i) || rect(i) || !st.pos[i.id]) continue; const d = dist(st.pos[i.id],p)-(i.t==='bola'?.3:0); if (d<bd) { bd = d; best = i.id; } }
  if (best) return best;
  const x = $('#cv').getContext('2d'), s = G.s(p); let cerca = Infinity;
  for (const i of E.b.items) { if (!rect(i) || !st.pos[i.id]) continue; const c = caja(x,G,i), o = G.s(st.pos[i.id]), dx = s[0]-o[0], dy = s[1]-o[1], u = dx*Math.cos(c.a)+dy*Math.sin(c.a), v = dy*Math.cos(c.a)-dx*Math.sin(c.a), d = Math.hypot(dx,dy);
    if (Math.abs(u)<=Math.max(c.w+10,24) && Math.abs(v)<=Math.max(c.h+10,24) && d<cerca) { cerca = d; best = i.id; } }
  if (best) return best;
  for (const l of st.lines) for (let n=1;n<l.pts.length;n++) { const a = l.pts[n-1], b = l.pts[n], q = (b[0]-a[0])**2+(b[1]-a[1])**2, t = q?Math.max(0,Math.min(1,((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/q)):0; if (dist(p,[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])<14/G.k) return l.id; }
  for (const i of [...E.b.items].reverse()) { const c = st.pos[i.id]; if (isZone(i) && c && (i.t==='poligono' ? dentro(p, verticesDe(i,c)) : Math.abs(p[0]-c[0])<i.w/2 && Math.abs(p[1]-c[1])<i.h/2)) return i.id; }
  return null;
}
function near(p, pos, test, r){ let b = null, bd = r; for (const i of E.b.items) if (pos[i.id] && test(i)) { const d = dist(pos[i.id],p); if (d<bd) { bd = d; b = i.id; } } return b; }
function addItem(t, p, extra={}){
  const id = uid(); snap();
  if (t==='ja'||t==='jb') { const used = E.b.items.filter(i => i.t===t).map(i => i.num); let n = 2; while (used.includes(n)) n++; extra.num = n; }
  E.b.items.push({id,t,...extra}); E.b.steps.forEach(s => s.pos[id] = [...p]); return id;
}
function punta(p){ let b = null, bd = Math.max(radius(G)*1.25, 20)/G.k; for (const l of cur().lines) { const d = dist(fin(l),p); if (d<bd) { bd = d; b = l; } } return b; }
function down(e){
  if (E.play!==null || E.t>0) { stopPlay(); return; }
  if (E.drag) return;
  E.luz = null; e.preventDefault(); E.pid = e.pointerId; try { $('#cv').setPointerCapture(e.pointerId); } catch {}
  const p = at(e), t = E.tool;
  if (t==='poligono') marcaPunto(p);
  else if (t==='mover') {
    const z = item(E.sel), c = z && isZone(z) && cur().pos[z.id];
    if (c && z.t==='poligono') { const n = verticesDe(z,c).findIndex(q => dist(q,p)*G.k<22); if (n>=0) { E.drag = {k:'vertice', z, n, c, p0:p, moved:false}; return; } }
    if (c && dist(p,[c[0]+z.w/2,c[1]+z.h/2])*G.k<24) { snap(); E.drag = {k:'size', z, c:[c[0]-z.w/2,c[1]-z.h/2]}; return; }
    let id = hit(p); const l = (!item(id) || isZone(item(id)) || item(id).t==='barrera') && punta(p); if (l) id = l.id;
    E.sel = id; E.drag = l ? {k:'punta', l, moved:false, p0:p} : item(id) ? {k:'item', id, off:[cur().pos[id][0]-p[0],cur().pos[id][1]-p[1]], moved:false, p0:p} : null; paint(); paintTools();
  } else if (t==='borrar') { E.sel = hit(p) || punta(p)?.id || null; if (E.sel) A.borrarSel(); }
  else if (t in PIECES) { E.sel = addItem(t,p); paint(); paintTools(); }
  else if (t in ZONES) { snap(); const z = {id:uid(), t, w:1, h:1, color:'#ffc629'}; E.b.items.push(z); E.b.steps.forEach(s => s.pos[z.id] = [...p]); E.sel = z.id; E.drag = {k:'size', z, c:p, fresh:true}; }
  else if (t==='texto') { E.pend = p; openForm('texto'); }
  else if (t in LINES) { E.sel = null; E.drag = {k:'line', line:{id:uid(), t, pts:[p,p]}}; }
}
function move(e){
  const d = E.drag; if (!d || e.pointerId!==E.pid) return; const p = at(e);
  if (d.k==='line') { const l = d.line; if (LINES[l.t].straight) l.pts = [l.pts[0],p]; else if (dist(fin(l),p)>.8) l.pts.push(p); }
  else if (d.k==='vertice') { if (!d.moved) { if (dist(p,d.p0)*G.k<5) return; snap(); d.moved = true; } d.z.pts[d.n] = [p[0]-d.c[0], p[1]-d.c[1]]; }
  else if (d.k==='size') { const w = Math.max(2,Math.abs(p[0]-d.c[0])), h = Math.max(2,Math.abs(p[1]-d.c[1])), c = [d.c[0]+(p[0]<d.c[0]?-w:w)/2, d.c[1]+(p[1]<d.c[1]?-h:h)/2]; d.z.w = w; d.z.h = h; E.b.steps.forEach((s,i) => { if (d.fresh || i>=E.step) s.pos[d.z.id] = [...c]; }); }
  else { if (!d.moved) { if (dist(p,d.p0)*G.k<5) return; snap(); d.moved = true; }
    change(() => { if (d.k==='item') cur().pos[d.id] = [p[0]+d.off[0],p[1]+d.off[1]]; else { delete d.l.to; mudar(d.l, d.l.pts.length-1, p); } }); }
  paint();
}
function up(e){
  if (e.pointerId!==E.pid) return; const d = E.drag; E.drag = null; if (!d) return;
  if (d.k==='size') { if (d.fresh && d.z.w<=2 && d.z.h<=2) d.z.w = d.z.h = 10; E.tool = 'mover'; }
  if (d.k==='punta' && d.moved && (d.l.t==='pase'||d.l.t==='libre')) change(() => { const r = receptor(d.l, near(d.l.pts[0], cur().pos, isPlayer, 2.5)); if (r) d.l.to = r; });
  if (d.k==='line') addLine(d.line);
  paint(); paintTools(); paintSteps();
}

/* ----- Acciones: quién parte, quién recibe y en qué momento ----- */
const esBola = i => i.t==='bola';
function receptor(l, no){                   // a quién le llega un pase
  const e = fin(l), R = Math.max(2.6, 24/G.k), ya = endPos(cur()), q = i => isPlayer(i) && i.id!==no;
  return near(e, ya, q, R) || near(e, cur().pos, q, R);
}
function addLine(l){
  if (dist(l.pts[0],fin(l))<1.2 && l.pts.length<4) return;
  if (l.pts.length>2 && dist(l.pts[0],l.pts[1])<.01) l.pts.splice(1,1);
  const st = cur();
  if (!LINES[l.t].act) { snap(); st.lines.push(l); E.sel = l.id; return; }
  const a = l.pts[0], R = Math.max(3, 28/G.k), ya = endPos(st), conBola = l.t!=='despl', soloBola = conBola && l.t!=='conduccion';
  let jug = near(a, ya, isPlayer, R) || near(a, st.pos, isPlayer, R), bola = null;
  if (conBola) {
    const toc = near(a, ya, esBola, R);
    if (toc && (!jug || dist(ya[toc],a)<dist(ya[jug],a))) { bola = toc; jug = near(ya[toc], ya, isPlayer, 3) || (soloBola ? null : jug); }
    else if (jug) bola = near(ya[jug], ya, esBola, 3);
  }
  if (!jug && !bola) return toast(soloBola ? 'Parte la flecha desde el jugador que tiene la pelota' : 'Parte la flecha desde un jugador');
  if (l.t==='conduccion' && !jug) return toast('Parte la conducción desde un jugador');
  const nueva = conBola && !bola && !E.b.items.some(esBola);
  if (conBola && !bola && !nueva) { const i = item(jug); return toast(`${i.num?'El '+i.num:'Ese jugador'} no tiene la pelota en este momento. Pásasela antes o ponle otra al lado.`); }
  snap();
  if (nueva) { bola = uid(); const c = [ya[jug][0]+.9, ya[jug][1]+.9]; E.b.items.push({id:bola,t:'bola'}); E.b.steps.forEach(s => s.pos[bola] = [...c]); }
  if (bola) l.ball = bola; if (!soloBola) l.obj = jug;
  if (l.t==='pase' || l.t==='libre') { const r = receptor(l, jug); if (r) l.to = r; }
  // Turno: en automático va después de lo último; por pasos, apenas puede partir.
  const hechas = acts(st), ult = Math.max(-1, ...hechas.map(turno));
  if (E.junto && hechas.length) { const c = hechas.find(q => turno(q)===ult && choca(q,l)); l.m = c ? ult+1 : ult; if (c) avisaChoque(c,l); }
  else if (E.b.modo!=='pasos') { const suelta = l.t==='despl' && hechas.find(q => turno(q)===ult && !q.obj && !q.to && q.t!=='tiro' && dist(fin(q),fin(l))<3.5); l.m = suelta && !hechas.some(q => turno(q)===ult && q.obj===jug) ? ult : ult+1; }
  else { l.m = Math.max(-1, ...hechas.filter(q => (jug && (q.obj===jug||(q.to===jug&&conBola))) || (bola && q.ball===bola)).map(turno))+1; if (l.to) l.m = Math.max(l.m, ...hechas.filter(q => q.obj===l.to).map(turno)); }
  change(() => st.lines.push(l)); E.sel = l.id;
}
function insertStep(){ const s = newStep(endPos(cur())); E.b.steps.splice(E.step+1,0,s); E.step++; E.sel = null; }
A.modo = () => { E.b.modo = E.b.modo==='pasos' ? 'auto' : 'pasos'; E.changed = true; keepDraft(); paintSteps(); toast(E.b.modo==='pasos' ? 'Por pasos: las flechas parten juntas. Toca "+ Paso" para seguir con lo que viene.' : 'Automático: cada flecha parte cuando termina la anterior.'); };
FORMS.texto = id => { const i = id && item(id); return {title:i?'Editar texto':'Escribir en la cancha', fields:[{k:'txt',label:'Texto',req:1}], values:{txt:i?i.txt:''}, save:v => { if (i) { snap(); i.txt = v.txt; } else E.sel = addItem('texto', E.pend, {txt:v.txt}); E.tool = 'mover'; return 'Texto agregado'; }}; };
FORMS.ficha = id => { const i = item(id); return {title:'Editar jugador', fields:[{k:'num',label:'Número',type:'number',half:1},{k:'name',label:'Nombre bajo la ficha',half:1}], values:{num:i.num,name:i.name||''}, save:v => { snap(); i.num = v.num ?? ''; i.name = v.name; }}; };

/* ----- Barras ----- */
const TOOLIC = {
  ja:'<circle cx="12" cy="12" r="8" fill="#d8261c" stroke="#fff"/>', jb:'<circle cx="12" cy="12" r="8" fill="#fff" stroke="#10264d"/>', pa:'<rect x="5" y="5" width="14" height="14" fill="#d8261c" stroke="#fff"/>', pb:'<rect x="5" y="5" width="14" height="14" fill="#fff" stroke="#10264d"/>', persona:'<circle cx="12" cy="12" r="8" fill="#ffc629" stroke="#10264d"/>', bola:'<circle cx="12" cy="12" r="5" fill="#ffe45c" stroke="#111"/>', cono:'<path d="M12 4l7 15H5z" fill="#ff7a1a"/>', lenteja:'<circle cx="12" cy="12" r="7" fill="#c6f135" stroke="#10264d"/><circle cx="12" cy="12" r="2" fill="#10264d"/>', neumatico:'<circle cx="12" cy="12" r="7" stroke-width="4"/>', barrera:'<rect x="2" y="9" width="20" height="6" fill="#b9803f"/>', arco:'<path d="M4 18V7h16v11"/>',
  pase:'<path d="M3 12h15M14 7l6 5-6 5"/>', conduccion:'<path d="M2 12c2-6 4-6 5 0s3 6 5 0 3-3 5 0M16 8l5 4-5 4"/>', despl:'<path d="M3 12h13" stroke-dasharray="3 4"/><path d="M15 7l6 5-6 5"/>', tiro:'<path d="M3 9h11M3 15h11M14 5l7 7-7 7z"/>', libre:'<circle cx="6" cy="12" r="4"/><path d="M10 12h9M15 8l5 4-5 4"/>', recta:'<path d="M4 19L20 5"/>', flecha:'<path d="M4 19L19 6M12 6h7v7"/>', punteada:'<path d="M4 19L20 5" stroke-dasharray="3 4"/>', puntflecha:'<path d="M4 19L18 7" stroke-dasharray="3 4"/><path d="M12 6h7v7"/>', mano:'<path d="M3 16c4-12 6-10 8-3s5 5 10-5"/>', manopunt:'<path d="M3 16c4-12 6-10 8-3s5 5 10-5" stroke-dasharray="3 4"/>',
  circulo:'<circle cx="12" cy="12" r="8" fill="#ffc62955"/>', triangulo:'<path d="M12 4l9 16H3z" fill="#ffc62955"/>', rect:'<rect x="3" y="6" width="18" height="12" fill="#ffc62955"/>', texto:'<path d="M5 6V5h14v1M12 5v14M9 19h6"/>', mover:'<path d="M5 3l14 8-6 2-2 6z"/>', borrar:'<path d="M8 20h12M4 14l9-9 7 7-8 8H8z"/>', mas:'<path d="M12 5v14M5 12h14"/>', menu:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', agrandar:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', achicar:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'};
TOOLIC.lista = '<path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1"/>'; TOOLIC.x = '<path d="M6 6l12 12M18 6L6 18"/>';
TOOLIC.poligono = '<path d="M5 8l9-4 6 7-4 9-12-3z" fill="#ffc62955"/>';
const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const FIJAS = [['mover','Mover'],['ja','Rojo'],['jb','Blanco'],['bola','Pelota'],['mas','Más'],['pase','Pase'],['conduccion','Conducción'],['despl','Desplazar'],['tiro','Tiro'],['borrar','Borrar']];
const OTRAS = [['Piezas',['pa','pb','persona','cono','lenteja','neumatico','barrera','arco']],['Flechas y líneas',['libre','flecha','puntflecha','recta','punteada','mano','manopunt']],['Zonas y texto',['circulo','rect','triangulo','poligono','texto']]];
const nomTool = k => PIECES[k] || LINES[k]?.n || ZONES[k] || 'Texto';
const botTool = (k, n, on) => `<button class="tool ${on?'on':''}" aria-pressed="${!!on}" data-a="${k==='mas'?'masTools':'tool'}" data-t="${k}" aria-label="${n}">${svg(TOOLIC[k])}<span>${n}</span></button>`;
A.masTools = () => dialog(`${OTRAS.map(([t,ks]) => `<h3>${t}</h3><div class="tgrid">${ks.map(k => botTool(k,nomTool(k),E.tool===k)).join('')}</div>`).join('')}<div class="row end"><button class="btn ghost" data-a="close">Cerrar</button></div>`, 'mast');
function pista(){
  const t = E.tool; if (t==='poligono') return E.pts.length<3 ? 'Toca cada esquina de la forma.' : 'Toca el primer punto para cerrarla.'; if (t==='mover') return cur().lines.length ? 'Arrastra un jugador o la punta de una flecha.' : 'Arrastra para mover. Toca algo para editarlo.';
  if (t==='borrar') return 'Toca lo que quieras borrar.'; if (t in PIECES) return 'Toca la cancha para ponerlo.'; if (t==='texto') return 'Toca dónde va el texto.'; if (t in ZONES) return 'Arrastra para dar el tamaño.';
  return t==='despl' ? 'Arrastra desde un jugador hasta donde corre.' : LINES[t].act ? 'Arrastra desde el jugador con la pelota.' : 'Arrastra para dibujar.';
}
function paintTools(){
  paintList(); const el = $('#tools'); if (!el) return; const extra = !FIJAS.some(f => f[0]===E.tool);
  el.innerHTML = FIJAS.map(([k,n]) => k==='mas' && extra ? `<button class="tool on" data-a="masTools">${svg(TOOLIC[E.tool])}<span>${nomTool(E.tool)}</span></button>` : botTool(k,n,E.tool===k)).join('');
  const i = item(E.sel), l = !i && cur().lines.find(z => z.id===E.sel);
  const sw = LINES[E.tool]?.act ? `<button class="btn ghost junto ${E.junto?'on':''}" role="switch" aria-checked="${E.junto}" data-a="junto"><i></i>Junto con el anterior</button>` : '';
  const bt = (a,t,v='') => `<button class="btn ghost" data-a="${a}" ${v?`data-v="${v}"`:''}>${t}</button>`;
  const forma = E.tool==='poligono' && E.pts.length ? (E.pts.length>2?bt('cerrarForma','Cerrar forma'):'')+bt('cancelarForma','Cancelar') : '';
  $('#props').innerHTML = `<div class="scroll">${sw}${forma}${i||l?`${i&&isPlayer(i)?`<button class="btn ghost" data-a="form" data-k="ficha" data-id="${esc(i.id)}">Número y nombre</button>`:''}${i?.t==='texto'?`<button class="btn ghost" data-a="form" data-k="texto" data-id="${esc(i.id)}">Editar</button>`:''}${['texto','arco','barrera'].includes(i?.t)?bt('girar','Girar')+(i.t==='barrera'?bt('tam','Más larga','1.25')+bt('tam','Más corta','0.8')+bt('ancho','Más ancha','1.4')+bt('ancho','Más angosta',String(1/1.4)):bt('tam','Más grande','1.25')+bt('tam','Más chico','0.8')):''}<button class="btn ghost danger" data-a="borrarSel">Borrar</button><span class="sw">${[['#d8261c','rojo'],['#ffffff','blanco'],['#ffc629','amarillo'],['#ff7a1a','naranjo'],['#35c46b','verde'],['#38bdf8','celeste'],['#111827','negro']].map(([c,n]) => `<button style="background:${c}" data-a="color" data-v="${c}" aria-label="Color ${n}"></button>`).join('')}</span>`:`<span class="hint">${pista()}</span>`}</div><button class="btn ghost dup" data-a="duplicar">Duplicar</button><button class="ic" data-a="deshacer" aria-label="Deshacer" ${E.undo.length||E.pts.length?'':'disabled'}>${ICON.undo}</button><button class="ic flip" data-a="rehacer" aria-label="Rehacer" ${E.redo.length?'':'disabled'}>${ICON.undo}</button>${botFull()}`;
}
A.tool = el => { closeDialog(); E.tool = el.dataset.t; if (E.play!==null||E.t>0) stopPlay(); E.sel = null; E.luz = null; E.pts = []; paint(); paintTools(); };

/* ----- Lista de movimientos ----- */
const listaAbierta = () => E.lista ?? (innerWidth>=700 && innerHeight>520);
A.verLista = () => { E.lista = !listaAbierta(); $('#mid').classList.toggle('conlista', E.lista); paintList(); };
A.junto = () => { E.junto = !E.junto; paintTools(); };
function quienes(st){                       // cada fila con su jugador; un pase o un tiro lo hace quien tenía la pelota
  const p = {...st.pos};
  return grupos(st).map(g => { const r = g.map(l => ({l, id:l.obj || p[l.ball] && near(p[l.ball], p, isPlayer, 3.6)})); g.forEach(l => llegar(p,l)); return r; });
}
const nombre = i => i.num!==undefined && i.num!=='' ? 'el '+i.num : i.name || (i.t==='pa'||i.t==='pb' ? 'el portero' : i.t==='persona' ? 'una persona' : 'un jugador');
const de = i => nombre(i).startsWith('el ') ? 'del '+nombre(i).slice(3) : 'de '+nombre(i);
const al = i => nombre(i).startsWith('el ') ? 'al '+nombre(i).slice(3) : 'a '+nombre(i);
function frase({l, id}){
  const q = item(id), to = l.to && item(l.to);
  if (l.t==='despl') return q ? nombre(q)+' se desplaza' : 'desplazamiento';
  return LINES[l.t].n+(q?' '+de(q):'')+((l.t==='pase'||l.t==='libre')&&to ? ' '+al(to) : '');
}
const mayus = t => t[0].toUpperCase()+t.slice(1);
const RAPS = [.25,.5,.75,1,1.5,2,3], veces = v => String(v).replace('.',',')+'×';
/* Velocidad propia de un movimiento. Se aplica a la flecha elegida o, si se eligió una fila, a todas las de la fila. */
const elegidos = () => { const ms = acts(cur()), uno = ms.find(l => l.id===E.sel); return uno ? [uno] : ms.filter(l => E.luz?.includes(l.id)); };
function ritmo(){
  const ls = E.play===null ? elegidos() : [], v = [...new Set(ls.map(l => l.rap||1))], x = v.length===1 ? v[0] : null;
  const bt = (d,n,no) => `<button class="btn ghost" data-a="ritmo" data-v="${d}" ${no?'disabled':''}>${n}</button>`;
  return `<div class="rit"><small>${ls.length?'Velocidad de este movimiento':'Toca un movimiento para cambiar su velocidad'}</small><div>${bt(-1,'Más lento',!ls.length||ls.every(l => (l.rap||1)<=RAPS[0]))}<output>${ls.length?(x?veces(x):'Varias'):'–'}</output>${bt(1,'Más rápido',!ls.length||ls.every(l => (l.rap||1)>=RAPS.at(-1)))}</div></div>`;
}
A.ritmo = el => {
  const ls = elegidos(), d = +el.dataset.v; if (!ls.length) return; stopPlay(); snap();
  ls.forEach(l => { const v = l.rap||1, n = d>0 ? RAPS.find(r => r>v) : RAPS.findLast(r => r<v); if (n===1) delete l.rap; else if (n) l.rap = n; });
  paint(); paintTools();
};
const punto = id => { const i = item(id); return i ? i.color || TEAMCOL[i.t==='persona'?'N':i.t.endsWith('a')?'A':'B'] : '#ffe45c'; };
function avisaChoque(a, b){
  const i = a.obj && a.obj===b.obj && item(a.obj);
  toast(`${i ? mayus(nombre(i)) : 'La pelota'} no puede hacer dos cosas a la vez. Quedaron seguidas.`);
}
function paintList(){
  const el = $('#lista'); if (!el || !E.b) return;
  const b = E.b, y = el.querySelector('.lbody')?.scrollTop || 0, varios = b.steps.length>1, hay = b.steps.some(s => acts(s).length);
  $('#mid').classList.toggle('sinmov', E.ro && !hay);
  const html = b.steps.map((st,s) => {
    const filas = quienes(st).map((g,k) => {
      const on = E.play===null && s===E.step && g.some(({l}) => l.id===E.sel || E.luz?.includes(l.id));
      const bts = (on?`<button class="btn" data-a="desde" data-s="${s}" data-k="${k}">${ICON.play}Desde aquí</button>`:'') + (!E.ro&&k>0?`<button class="btn ghost" data-a="conAnterior" data-s="${s}" data-k="${k}">Con el anterior</button>`:'');
      return `<li class="fila ${on?'on':''}" data-a="fila" data-drop data-s="${s}" data-k="${k}" data-m="${turno(g[0].l)}"><button class="num" ${E.ro?'':'data-grip="fila"'} aria-label="Movimiento ${k+1}">${k+1}</button><div class="movs">${g.map((x,n) => `<div class="mov"><button data-a="fila" data-s="${s}" data-k="${k}" data-id="${esc(x.l.id)}"><i style="background:${esc(punto(x.id))}"></i><span>${n?'+ '+esc(frase(x)):esc(mayus(frase(x)))}</span>${x.l.rap?`<em>${veces(x.l.rap)}</em>`:''}</button>${E.ro?'':`<span class="grip" data-grip="mov" data-id="${esc(x.l.id)}" aria-hidden="true">⠿</span>`}</div>`).join('')}${bts?`<div class="acc">${bts}</div>`:''}</div></li>`;
    }).join('');
    return (varios||!E.ro?`<li class="titulo" data-drop data-s="${s}">Paso ${s+1}${E.ro?'':campoNota(s)}</li>`:'') + (filas || (varios?`<li class="vacio" data-drop data-s="${s}">Sin movimientos</li>`:''));
  }).join('');
  el.innerHTML = `<div class="lhead"><b>Movimientos</b><button class="ic" data-a="verLista" aria-label="Ocultar la lista">${svg(TOOLIC.x)}</button></div><div class="lbody">${E.ro?'':`<div class="general">${campoNota('g')}</div>`}${hay?'':`<p class="hint">${E.ro?'Esta pizarra no tiene movimientos.':'Dibuja un pase, una conducción o un desplazamiento y aparecerá aquí.'}</p>`}<ol>${html}</ol></div>${E.ro||!hay?'':ritmo()}`;
  el.querySelectorAll('textarea').forEach(crecer); el.querySelector('.lbody').scrollTop = y;
}
function marcaFila(){                       // fila que se está reproduciendo
  const el = $('#lista'); if (!el) return; const f = E.play!==null || E.t>0 ? frameAt(E.b,E.t) : null;
  el.querySelectorAll('.fila').forEach(li => { const on = !!f && +li.dataset.s===f.i && +li.dataset.m===f.g;
    if (on && !li.classList.contains('sonando')) { const c = el.querySelector('.lbody'), r = li.getBoundingClientRect(), z = c.getBoundingClientRect(); if (r.top<z.top || r.bottom>z.bottom) c.scrollTop += r.top-z.top-8; }
    li.classList.toggle('sonando', on); });
}
A.fila = el => {
  stopPlay(); E.step = +el.dataset.s; const ids = grupos(cur())[+el.dataset.k].map(l => l.id);
  E.luz = ids; E.sel = el.dataset.id || (ids.length===1 ? ids[0] : null); paint(); paintSteps(); paintTools();
};
A.desde = el => { stopPlay(); const s = +el.dataset.s; E.volver = E.step = s; E.t = inicio(E.b, s, +el.dataset.k)+.001; A.play(); };
A.conAnterior = el => { const s = +el.dataset.s, k = +el.dataset.k; acomodar(grupos(E.b.steps[s])[k].map(l => l.id), {s, k:k-1, w:'junto'}); };
/* ----- Notas: objetivo de la jugada (b.nota) y una por paso (st.nota). Son opcionales ----- */
const notaDe = k => ((k==='g' ? E.b.nota : E.b.steps[k]?.nota) || '');
const hayNotas = b => [b, ...b.steps].some(x => x.nota?.trim());
function campoNota(k){
  const t = notaDe(k), n = k==='g' ? 'Objetivo de la jugada' : 'Nota del paso '+(k+1);
  return t || E.abiertas.has(k) ? `<textarea class="nota" data-nota="${k}" rows="1" aria-label="${n}" placeholder="${n}">${esc(t)}</textarea>`
    : `<button class="mas-nota" data-a="abrirNota" data-k="${k}">+ ${k==='g'?'Objetivo':'Nota'}</button>`;
}
const crecer = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight+2+'px'; };
A.abrirNota = el => { const k = el.dataset.k==='g' ? 'g' : +el.dataset.k; E.abiertas.add(k); paintList(); $(`#lista textarea[data-nota="${k}"]`)?.focus(); };
let escribiendo = null;                     // una sola entrada en deshacer por cada vez que se entra a un campo
document.addEventListener('input', e => {
  const t = e.target; if (!t.dataset?.nota || !E.b) return; const k = t.dataset.nota;
  if (escribiendo!==t) { snap(); escribiendo = t; const u = $('[data-a=deshacer]'); if (u) u.disabled = false; }
  if (k==='g') E.b.nota = t.value; else E.b.steps[+k].nota = t.value;
  E.changed = true; keepDraft(); crecer(t); paintNotas();
});
document.addEventListener('focusout', e => { if (e.target===escribiendo) escribiendo = null; });
document.addEventListener('focusin', e => { if (e.target.dataset?.nota) setTimeout(() => e.target.scrollIntoView({block:'nearest'}), 350); });   // cuando ya subió el teclado
A.verNotas = () => { E.notas = !E.notas; paintNotas(); };
function paintNotas(){                      // debajo de la cancha, solo si la piden
  const el = $('#notas'), bt = $('#nbtn'); if (!el || !E.b) return;
  const hay = hayNotas(E.b), g = E.b.nota?.trim(), p = E.b.steps[E.step]?.nota?.trim();
  bt.hidden = !hay; bt.classList.toggle('on', E.notas); bt.setAttribute('aria-pressed', E.notas); el.hidden = !(hay && E.notas);
  if (el.hidden) return;
  el.innerHTML = (g?`<h3>Objetivo</h3><p>${esc(g)}</p>`:'') + (p?`<h3>${E.b.steps.length>1?'Paso '+(E.step+1):'Qué hacer'}</h3><p>${esc(p)}</p>`:'') || '<p class="hint">Este paso no tiene nota.</p>';
}

/* Mueve movimientos en la lista. d: paso s, fila k (null = al final) y w: 'junto', 'antes' o 'despues'. */
function acomodar(ids, d){
  stopPlay(); const G = E.b.steps.map(grupos), firma = x => JSON.stringify(x.map(gs => gs.map(g => g.map(l => l.id).sort())));
  const antes = firma(G), mov = G.flat(2).filter(l => ids.includes(l.id)), ref = d.k===null ? null : G[d.s][d.k]; if (!mov.length) return;
  let w = d.w, choque = null;
  if (w==='junto') { for (const a of ref) if (!mov.includes(a)) { const b = mov.find(z => choca(a,z)); if (b) { choque = [a,b]; w = 'despues'; break; } } }
  if (w==='junto' && mov.every(l => ref.includes(l))) return;
  G.forEach(gs => gs.forEach(g => { for (let i=g.length-1;i>=0;i--) if (mov.includes(g[i])) g.splice(i,1); }));
  if (w==='junto') ref.push(...mov); else G[d.s].splice(ref ? G[d.s].indexOf(ref)+(w==='despues'?1:0) : G[d.s].length, 0, mov);
  const N = G.map(gs => gs.filter(g => g.length));
  const conBola = G.flat(2).filter(l => l.t==='conduccion' && l.ball);
  if (firma(N)!==antes) {
    snap(); change(() => E.b.steps.forEach((st,i) => { const l = N[i].flat(); N[i].forEach((g,m) => g.forEach(z => z.m = m));
      st.lines = [...st.lines.filter(z => !(z.obj||z.ball) || l.includes(z)), ...l.filter(z => !st.lines.includes(z))]; }));
    E.step = d.s; E.sel = mov.length===1 ? mov[0].id : null; E.luz = mov.map(l => l.id);
  }
  const sin = conBola.find(l => !l.ball);
  if (sin) toast(`Ojo: en ese momento ${nombre(item(sin.obj))} todavía no tiene la pelota.`);
  else if (choque) avisaChoque(...choque); else if (w==='junto' && mov.some(l => l.m!==ref[0].m)) toast('No pueden ir a la vez. Quedaron seguidas.');
  paint(); paintSteps(); paintTools();
}

/* Arrastrar en la lista (con el dedo o el mouse, desde el número o el asa) */
let D = null;
const soltarEn = (x, y) => {
  const t = document.elementFromPoint(x,y); if (!t?.closest('#lista')) return {fuera:true};
  const li = t.closest('[data-drop]');
  if (!li) { const s = E.b.steps.length-1; return t.closest('.lbody') ? {s, k:null, w:'despues', li:null} : null; }
  const s = +li.dataset.s;
  if (li.classList.contains('titulo')) return grupos(E.b.steps[s]).length ? {s, k:0, w:'antes', li} : {s, k:null, w:'antes', li};
  if (li.classList.contains('vacio')) return {s, k:null, w:'antes', li};
  const r = li.getBoundingClientRect(), f = (y-r.top)/r.height; return {s, k:+li.dataset.k, w:f<.28?'antes':f>.72?'despues':'junto', li};
};
function marcaDestino(d){
  document.querySelectorAll('#lista [data-w]').forEach(e => delete e.dataset.w);
  if (d?.li) d.li.dataset.w = d.li.classList.contains('fila') ? d.w : 'junto';
}
function finArrastre(){ clearInterval(D.iv); D.fantasma?.remove(); marcaDestino(null); D = null; }
document.addEventListener('pointerdown', e => {
  const h = e.target.closest?.('#lista [data-grip]'); if (!h || D || E.ro) return;
  e.preventDefault(); const li = h.closest('.fila'), s = +li.dataset.s, k = +li.dataset.k;
  D = {pid:e.pointerId, x:e.clientX, y:e.clientY, s, k, fila:h.dataset.grip==='fila', ids:h.dataset.grip==='fila' ? grupos(E.b.steps[s])[k].map(l => l.id) : [h.dataset.id], txt:(h.dataset.grip==='fila' ? li.querySelector('.movs') : h.parentElement).querySelectorAll('span:not(.grip)')};
});
addEventListener('pointermove', e => {
  if (!D || e.pointerId!==D.pid) return;
  if (!D.fantasma) { if (Math.hypot(e.clientX-D.x, e.clientY-D.y)<7) return; stopPlay();
    D.fantasma = document.body.appendChild(Object.assign(document.createElement('div'), {className:'fantasma', textContent:[...D.txt].map(s => s.textContent).join(' ')}));
    D.iv = setInterval(() => { if (D.dir) $('#lista .lbody').scrollTop += D.dir*9; }, 30); }
  D.fantasma.style.transform = `translate(${Math.min(e.clientX+12, innerWidth-D.fantasma.offsetWidth-4)}px,${e.clientY-44}px)`;
  const r = $('#lista .lbody').getBoundingClientRect(); D.dir = e.clientX>r.left && e.clientX<r.right ? (e.clientY<r.top+34?-1:e.clientY>r.bottom-34?1:0) : 0;
  marcaDestino(soltarEn(e.clientX, e.clientY));
});
addEventListener('pointerup', e => {
  if (!D || e.pointerId!==D.pid) return; const {ids, s, k, fantasma} = D, d = fantasma && soltarEn(e.clientX, e.clientY); finArrastre(); if (!fantasma) return;
  const traga = ev => { ev.stopPropagation(); ev.preventDefault(); }; addEventListener('click', traga, {capture:true, once:true}); setTimeout(() => removeEventListener('click', traga, true), 0);   // soltar no es tocar
  if (!d) return;
  if (!d.fuera) acomodar(ids, d);
  else if (grupos(E.b.steps[s])[k].length>ids.length) acomodar(ids, {s, k, w:'despues'});   // sacarlo de la lista lo separa
});
addEventListener('pointercancel', e => { if (D && e.pointerId===D.pid) finArrastre(); });

/* ----- Opciones: cancha, publicación y exportar ----- */
const VISTAS = {completa:['h','v'], media:['mh','mv'], area:['a','a']};
A.opciones = () => {
  stopPlay(); const b = E.b, v = Object.keys(VISTAS).find(k => VISTAS[k].includes(b.court)), rot = COURTS[b.court].rot;
  const seg = (k, ops, on) => `<div class="seg">${ops.map(([x,n]) => `<button class="${x===on?'on':''}" aria-pressed="${x===on}" data-a="cancha" data-k="${k}" data-v="${x}">${n}</button>`).join('')}</div>`;
  dialog(`${E.ro?'':`<h2>Cancha</h2><div class="opc">${seg('vista',[['completa','Completa'],['media','Media'],['area','Área y 25']],v)}${v==='area'?'':seg('rot',[['0','Horizontal'],['1','Vertical']],String(rot))}${seg('turf',[['azul','Azul'],['verde','Verde'],['blanco','Para imprimir']],b.turf)}</div>
  <h2>Guardar como</h2><div class="opc"><select id="bcat" aria-label="Categoría">${CATS.map(c => `<option ${b.cat===c?'selected':''}>${c}</option>`).join('')}</select><label class="check"><input id="bpub" type="checkbox" ${b.publicada?'checked':''}> <span>La ven los jugadores</span></label></div>`}
  <h2>Exportar</h2><div class="row">${[['expPNG','Imagen PNG'],['expPDF','PDF'],['expVideo','Video']].map(([k,n]) => `<button class="btn ghost" data-a="opc" data-t="${k}">${n}</button>`).join('')}</div>
  <div class="row fin">${!E.ro&&E.id?'<button class="btn ghost" data-a="opc" data-t="duplicarPizarra">Duplicar</button><button class="btn ghost danger" data-a="borrarPizarra">Eliminar</button>':''}<span class="grow"></span><button class="btn" data-a="close">Listo</button></div>`, 'opcs');
};
A.opc = el => { const t = el.dataset.t; closeDialog(); A[t](el); };
A.cancha = el => {
  const b = E.b, {k,v} = el.dataset, antes = COURTS[b.court].rot; snap();
  if (k==='turf') b.turf = v; else b.court = k==='vista' ? VISTAS[v][antes] : VISTAS[b.court.startsWith('m')?'media':'completa'][+v];
  const g = (antes-COURTS[b.court].rot)*90; if (g) b.items.forEach(i => { if (i.t==='arco'||i.t==='barrera') i.rot = ((i.rot||0)+g+360)%360; });
  fit(); paintTools(); A.opciones();
};
const selObj = () => item(E.sel) || cur().lines.find(z => z.id===E.sel);
A.color = el => { const o = selObj(); if (!o) return; snap(); o.color = el.dataset.v; paint(); paintTools(); };
A.tam = el => { snap(); const o = item(E.sel); o.size = Math.max(.6, Math.min(4, (o.size||1)*el.dataset.v)); paint(); paintTools(); };
A.ancho = el => { snap(); const o = item(E.sel); o.ancho = Math.max(.7, Math.min(6, (o.ancho||1)*el.dataset.v)); paint(); paintTools(); };
A.girar = () => { snap(); const o = item(E.sel); o.rot = ((o.rot||0)+(o.t==='barrera'?15:45))%360; paint(); paintTools(); };
/* Duplica lo elegido tal como está: tamaño, ancho, giro, color y forma. La copia queda un poco corrida y elegida. */
A.duplicar = () => {
  const i = item(E.sel), l = !i && cur().lines.find(z => z.id===E.sel);
  if (!i && !(l && !l.obj && !l.ball)) return toast(l ? 'Las flechas de movimiento no se duplican.' : 'Primero toca la figura o pieza que quieres duplicar.');
  stopPlay(); const o = COURTS[E.b.court], D = 2.5, cabe = ([x,y]) => x>o.x0+1 && x<o.x1-1 && y>o.y0+1 && y<o.y1-1; snap();
  if (l) { const d = l.pts.every(([x,y]) => cabe([x+D,y+D])) ? D : -D, n = {...clone(l), id:uid(), pts:l.pts.map(([x,y]) => [x+d,y+d])}; cur().lines.push(n); E.sel = n.id; }
  else {
    const n = {...clone(i), id:uid()}, at = cur().pos[i.id], p = [D,-D].map(d => [at[0]+d, at[1]+d]).find(cabe) || [(o.x0+o.x1)/2, (o.y0+o.y1)/2];
    if (n.t==='ja'||n.t==='jb') { const usados = E.b.items.filter(q => q.t===n.t).map(q => +q.num); let k = 2; while (usados.includes(k)) k++; n.num = k; delete n.name; }
    E.b.items.push(n); E.b.steps.forEach(s => s.pos[n.id] = [...p]); E.sel = n.id;
  }
  E.luz = null; E.pts = []; E.tool = 'mover'; paint(); paintTools();
};
A.borrarSel = () => {
  snap(); const id = E.sel;
  if (item(id)) { E.b.items = E.b.items.filter(i => i.id!==id); E.b.steps.forEach(s => { delete s.pos[id]; s.lines = s.lines.filter(l => l.obj!==id && !(l.ball===id && !l.obj)); s.lines.forEach(l => { if (l.ball===id) delete l.ball; }); }); }
  else change(() => { cur().lines = cur().lines.filter(l => l.id!==id); });
  E.sel = null; E.luz = null; paint(); paintTools();
};

const VELS = [.5,.75,1,1.5,2];
function paintSteps(){
  paintNotas(); const el = $('#steps'); if (!el) return; const n = E.b.steps.length, v = E.b.vel||1;
  el.innerHTML = `<button class="btn play" data-a="play" aria-label="${E.play!==null?'Pausa':'Reproducir'}">${E.play!==null?ICON.pause:ICON.play}<span>${E.play!==null?'Pausa':'Reproducir'}</span></button><button class="btn ghost vel" data-a="vel" aria-label="Velocidad">${String(v).replace('.',',')}×</button><div class="chips scroll">${n>1||!E.ro?E.b.steps.map((s,i) => `<button class="chip ${i===E.step?'on':''}" aria-label="Paso ${i+1}" data-a="paso" data-i="${i}">${i+1}</button>`).join(''):''}${E.ro?'':`<button class="chip mp" data-a="masPaso">+ Paso</button>${n>1?`<button class="ic" data-a="menosPaso" aria-label="Quitar este paso">${ICON.trash}</button>`:''}`}</div>${E.ro?'':`<button class="btn ghost modo" data-a="modo" aria-label="Orden de las flechas">${E.b.modo==='pasos'?'Por pasos':'Automático'}</button>`}${E.ro?botFull():''}`;
  const on = el.querySelector('.chip.on'); if (on) { const p = on.parentElement; if (on.offsetLeft+on.offsetWidth+90>p.scrollLeft+p.clientWidth || on.offsetLeft<p.scrollLeft) p.scrollLeft = on.offsetLeft-20; }
}
A.vel = () => { const b = E.b, v = VELS[(VELS.indexOf(b.vel||1)+1)%VELS.length]; E.t *= (b.vel||1)/v; b.vel = v; if (!E.ro) { E.changed = true; keepDraft(); } paintSteps(); };
A.paso = el => { stopPlay(); E.step = +el.dataset.i; E.sel = null; E.luz = null; E.pts = []; paint(); paintSteps(); paintTools(); };
A.masPaso = () => { stopPlay(); snap(); E.luz = null; insertStep(); paint(); paintSteps(); paintTools(); };
A.menosPaso = () => { stopPlay(); snap(); E.b.steps.splice(E.step,1); E.step = Math.max(0,E.step-1); E.sel = null; E.luz = null; paint(); paintSteps(); paintTools(); };
function stopPlay(){ if (E.play!==null) cancelAnimationFrame(E.play); const was = E.play!==null || E.t>0; E.play = null; E.t = 0; if (was && $('#cv') && E.b) { paint(); paintSteps(); marcaFila(); } }
A.play = () => {
  if (E.play!==null) { cancelAnimationFrame(E.play); E.play = null; paintSteps(); return; }
  E.sel = null; E.luz = null; E.pts = []; if (E.t===0) E.volver = E.step; let last = performance.now(), shown = -1;
  const tick = now => {
    const tot = duration(E.b); E.t = Math.min(tot, E.t+Math.max(0,Math.min(.1,(now-last)/1000))); last = now; const f = frameAt(E.b,E.t).i;
    if (f!==shown) { shown = E.step = f; paintSteps(); }
    paint(); marcaFila();
    if (E.t<tot && $('#cv')) E.play = requestAnimationFrame(tick); else { E.play = null; E.t = 0; E.step = E.ro ? 0 : Math.min(E.volver||0, E.b.steps.length-1); paint(); paintSteps(); paintTools(); }
  };
  E.play = requestAnimationFrame(tick); paintTools();
};
document.addEventListener('input', e => { const b = E.b, t = e.target; if (!b || App.route!=='editor') return;
  if (t.id==='bname') { b.nombre = t.value; E.changed = true; keepDraft(); } });
document.addEventListener('change', e => { const b = E.b, t = e.target; if (!b || App.route!=='editor') return;
  if (t.id==='bcat') { b.cat = t.value; E.changed = true; keepDraft(); } if (t.id==='bpub') { b.publicada = t.checked; E.changed = true; keepDraft(); } });
A.guardarPizarra = () => { const b = E.b; b.nombre = b.nombre.trim() || 'Pizarra sin nombre'; if (!b.creado || (b.publicada && !S.pizarras[E.id]?.publicada)) b.creado = Date.now(); E.id = put('pizarras', E.id||uid(), clone(b)); E.changed = false; clearTimeout(E.dt); store.set('junior-borrador', null); toast('Pizarra guardada'); render(); };
const leave = () => { stopPlay(); E.full = false; document.body.classList.remove('pizfull'); E.b = null; E.changed = false; go('pizarra'); };
A.salirPizarra = () => { if (E.changed && !E.ro) return dialog('<h2>Hay cambios sin guardar</h2><p>¿Qué hacemos con esta pizarra?</p><div class="row end"><button class="btn ghost danger" data-a="descartar">Descartar</button><button class="btn" data-a="guardarSalir">Guardar y salir</button></div>'); leave(); };
A.descartar = () => { closeDialog(); clearTimeout(E.dt); store.set('junior-borrador', null); leave(); };
A.guardarSalir = () => { closeDialog(); A.guardarPizarra(); leave(); };
A.duplicarPizarra = () => { const b = clone(E.b); b.nombre += ' (copia)'; b.publicada = false; delete b.creado; openBoard(null, b, false); toast('Estás en la copia. Guárdala cuando termines.'); };
A.borrarPizarra = el => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Seguro? Eliminar'; return; } del('pizarras', E.id); clearTimeout(E.dt); store.set('junior-borrador', null); closeDialog(); leave(); toast('Pizarra eliminada'); };

/* ----- Exportar ----- */
function sheet(width){
  const g = geom(E.b.court, width), bar = Math.round(width*.05), c = document.createElement('canvas'); c.width = Math.round(width/2)*2; c.height = Math.round((g.h+bar)/2)*2; const x = c.getContext('2d'), b = E.b;
  return {c, draw(i, pos, gr){ x.setTransform(1,0,0,1,0,0); x.fillStyle = '#0b2668'; x.fillRect(0,0,c.width,c.height); franja(x, c.width, bar, pasoDe(i)); x.translate(0,bar); drawBoard(x,g,b,i,pos?{pos,g:gr}:{}); }};
}
const blobOf = (c,t,q) => new Promise(r => c.toBlob(r,t,q));
const expW = () => COURTS[E.b.court].rot ? 1200 : 1800;

/* Texto en el lienzo: bloques {t, f: tamaño, b: negrita, gap: espacio antes} cortados en líneas que caben en el ancho */
const fuente = l => `${l.b?700:500} ${l.f}px Barlow, sans-serif`;
function partir(x, bloques, ancho){
  const out = [];
  for (const q of bloques) {
    x.font = fuente(q); let gap = q.gap||0;
    const pon = t => { out.push({...q, t, gap}); gap = 0; };
    for (const parrafo of q.t.trim().split('\n')) {
      let linea = '';
      for (let w of parrafo.split(/\s+/)) {
        const junta = linea ? linea+' '+w : w;
        if (x.measureText(junta).width<=ancho) { linea = junta; continue; }
        if (linea) pon(linea);
        while (w.length>1 && x.measureText(w).width>ancho) { let n = w.length-1; while (n>1 && x.measureText(w.slice(0,n)).width>ancho) n--; pon(w.slice(0,n)); w = w.slice(n); }
        linea = w;
      }
      pon(linea);
    }
  }
  return out;
}
const altoLinea = l => l.f*1.4+l.gap;
function paginar(lineas, alto){              // reparte las líneas en páginas; un título no queda solo al final
  const pags = [[]]; let y = 0;
  lineas.forEach((l,i) => {
    const sig = lineas[i+1], junto = altoLinea(l)+(l.b&&sig ? altoLinea(sig) : 0);
    if (y+junto>alto && pags[pags.length-1].length) { pags.push([]); y = 0; }
    const z = pags[pags.length-1].length ? l : {...l, gap:0}; pags[pags.length-1].push(z); y += altoLinea(z);
  });
  return pags;
}
function escribe(x, lineas, x0, y, color){
  x.textAlign = 'left'; x.textBaseline = 'top'; x.fillStyle = color;
  for (const l of lineas) { y += l.gap; x.font = fuente(l); x.fillText(l.t, x0, y); y += l.f*1.4; }
}
const bloquesNotas = (pasos, f) => {         // objetivo y notas de los pasos pedidos
  const b = E.b, out = [], suma = (tit, t) => { if (t?.trim()) out.push({t:tit, f:f*1.15, b:1, gap:out.length?f:0}, {t, f, gap:f*.2}); };
  suma('Objetivo', b.nota); pasos.forEach(i => suma(b.steps.length>1 ? 'Paso '+(i+1) : 'Qué hacer', b.steps[i].nota)); return out;
};
function franja(x, ancho, bar, der){          // barra azul con el nombre, el logo y el dato de la derecha
  x.fillStyle = '#0b2668'; x.fillRect(0,0,ancho,bar); x.fillStyle = '#fff'; x.font = `700 ${bar*.58}px "Barlow Condensed", sans-serif`; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(E.b.nombre, bar*.4, bar/2, ancho*.5);
  x.textAlign = 'right'; const lh = bar*.56, lw = logoImg.naturalWidth ? lh*logoImg.naturalWidth/logoImg.naturalHeight : 0; if (lw) x.drawImage(logoImg, ancho-bar*.4-lw, (bar-lh)/2, lw, lh); x.fillText(der, ancho-bar*.8-lw, bar/2);
}
const pasoDe = i => E.b.steps.length>1 ? `Paso ${i+1} de ${E.b.steps.length}` : '';
A.expPNG = async () => {
  const s = sheet(expW()), i = E.step; s.draw(i); let c = s.c;
  const f = Math.round(c.width*.024), m = f*1.3, medir = document.createElement('canvas').getContext('2d'), ls = partir(medir, bloquesNotas([i], f), c.width-2*m);
  if (ls.length) {                            // con notas, la imagen crece hacia abajo
    c = document.createElement('canvas'); c.width = s.c.width; c.height = Math.ceil(s.c.height+ls.reduce((a,l) => a+altoLinea(l),0)+2*m);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(s.c,0,0); escribe(x, ls, m, s.c.height+m, '#10264d');
  }
  saveFile(slug(E.b.nombre)+(E.b.steps.length>1?'-paso-'+(i+1):'')+'.png', await blobOf(c,'image/png'));
};
/* PDF en hojas A4 paradas: una por paso con la cancha y la lista de movimientos; las notas van aparte, al final. */
const PW = 1240, PH = 1754, PM = 60, BAR = 84;
function paginasPDF(){
  const b = E.b, c = Object.assign(document.createElement('canvas'), {width:PW, height:PH}), x = c.getContext('2d'), pags = [];
  const hoja = der => { x.setTransform(1,0,0,1,0,0); x.fillStyle = '#fff'; x.fillRect(0,0,PW,PH); franja(x, PW, BAR, der); };
  b.steps.forEach((st,i) => {
    let g = geom(b.court, PW-2*PM); const maxH = PH*.6; if (g.h>maxH) g = geom(b.court, maxH*g.ratio);
    const movs = quienes(st).map((fila,n) => ({t:`${n+1}. ${fila.map((q,j) => j ? frase(q) : mayus(frase(q))).join(' + ')}`, f:27, gap:8}));
    const ls = movs.length ? partir(x, [{t:'Movimientos', f:32, b:1}, ...movs], PW-2*PM) : [], top = BAR+30+g.h+34;
    const [primera, ...resto] = paginar(ls, PH-top-PM), sigue = resto.length ? paginar(resto.flat(), PH-BAR-2*PM) : [];
    pags.push(() => { hoja(pasoDe(i)); x.save(); x.translate((PW-g.w)/2, BAR+30); drawBoard(x,g,b,i); x.restore(); escribe(x, primera, PM, top, '#10264d'); });
    sigue.forEach(p => pags.push(() => { hoja(pasoDe(i)); escribe(x, p, PM, BAR+PM, '#10264d'); }));
  });
  const notas = partir(x, bloquesNotas(b.steps.map((_,i) => i), 30), PW-2*PM);
  if (notas.length) paginar(notas, PH-BAR-2*PM).forEach(p => pags.push(() => { hoja('Notas'); escribe(x, p, PM, BAR+PM, '#10264d'); }));
  return {c, pags};
}
A.expPDF = async () => { const {c, pags} = paginasPDF(), jpgs = []; for (const dibuja of pags) { dibuja(); jpgs.push(new Uint8Array(await (await blobOf(c,'image/jpeg',.92)).arrayBuffer())); } saveFile(slug(E.b.nombre)+'.pdf', makePDF(jpgs,c.width,c.height)); };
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
/* Pantallas de notas al comienzo del video, con el tiempo que toma leerlas (unas 180 palabras por minuto) */
function intro(c){
  const x = c.getContext('2d'), f = Math.round(Math.max(c.width,c.height)*.028), m = f*1.6, bar = Math.round(c.width*.05);
  const ls = partir(x, bloquesNotas(E.b.steps.map((_,i) => i), f), c.width-2*m); let t = 0;
  const pags = paginar(ls, c.height-bar-2*m).map(p => { const dur = Math.max(3, p.map(l => l.t).join(' ').split(/\s+/).filter(Boolean).length/3); t += dur; return {p, hasta:t}; });
  return {dur:t, draw(at){ const n = pags.findIndex(q => at<q.hasta), q = pags[n<0 ? pags.length-1 : n]; x.setTransform(1,0,0,1,0,0); x.fillStyle = '#0b2668'; x.fillRect(0,0,c.width,c.height); franja(x, c.width, bar, pags.length>1?`Notas ${n+1} de ${pags.length}`:'Notas'); escribe(x, q.p, m, bar+m, '#fff'); }};
}
A.expVideo = () => {
  if (E.rec) return; if (!hayNotas(E.b)) return grabar(false);
  const seg = Math.ceil(intro(sheet(COURTS[E.b.court].rot?900:1280).c).dur);
  dialog(`<h2>¿Incluir las notas?</h2><p>Se muestran al comienzo, unos ${seg<90 ? seg+' segundos' : Math.round(seg/60)+' minutos'} de lectura, y después empieza la jugada.</p><div class="row end"><button class="btn ghost" data-a="videoNotas" data-v="0">Sin notas</button><button class="btn" data-a="videoNotas" data-v="1">Con las notas</button></div>`);
};
A.videoNotas = el => { closeDialog(); grabar(el.dataset.v==='1'); };
async function grabar(conNotas){
  if (E.rec) return;
  const mime = window.MediaRecorder && ['video/mp4;codecs=avc1.640028','video/mp4','video/webm;codecs=vp9','video/webm'].find(m => MediaRecorder.isTypeSupported(m));
  if (!mime || !HTMLCanvasElement.prototype.captureStream) return toast('Este navegador no puede grabar video. Prueba con Chrome o Safari actualizado.');
  stopPlay(); E.rec = true; const b = E.b, s = sheet(COURTS[b.court].rot?900:1280), n = conNotas ? intro(s.c) : null, pre = n?.dur||0, run = duration(b), tot = pre+run+.4; n ? n.draw(0) : s.draw(0);
  dialog('<h2>Grabando el video</h2><p>Se graba a velocidad real. Mantén esta pantalla abierta.</p><progress id="pg" max="1" value="0"></progress>');
  try {
    const rec = new MediaRecorder(s.c.captureStream(30), {mimeType:mime, videoBitsPerSecond:5e6}), ch = []; rec.ondataavailable = e => e.data.size && ch.push(e.data);
    const done = new Promise((r,j) => { rec.onstop = r; rec.onerror = j; }); rec.start(500); const t0 = performance.now();
    await new Promise(r => { const iv = setInterval(() => { const t = (performance.now()-t0)/1000; if (t<pre) n.draw(t); else { const f = frameAt(b,Math.min(t-pre,run)); s.draw(f.i,f.pos,f.g); } const p = $('#pg'); if (p) p.value = t/tot; if (t>=tot) { clearInterval(iv); r(); } }, 33); });
    rec.stop(); await done; const type = mime.split(';')[0]; E.video = {name:slug(b.nombre)+(type.endsWith('mp4')?'.mp4':'.webm'), blob:new Blob(ch,{type})};
    dialog('<h2>Video listo</h2><p>La animación también queda en la app con la pizarra, así que los jugadores la pueden reproducir sin descargarla.</p><div class="row end"><button class="btn ghost" data-a="close">Cerrar</button><button class="btn" data-a="bajarVideo">Descargar video</button></div>');
  } catch { closeDialog(); toast('No se pudo grabar el video en este dispositivo.'); }
  E.rec = false;
};
A.bajarVideo = () => { closeDialog(); saveFile(E.video.name, E.video.blob); };
