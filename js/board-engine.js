// Motor de la pizarra: medidas reales en metros, dibujo y animación.
const L = 91.4, W = 55, CY = W/2, POST = 1.83;
const COURTS = {
  h:{n:'Completa horizontal', x0:-5, x1:L+5, y0:-4, y1:W+4, rot:0},
  v:{n:'Completa vertical', x0:-5, x1:L+5, y0:-4, y1:W+4, rot:1},
  mh:{n:'Media horizontal', x0:L/2-4, x1:L+5, y0:-4, y1:W+4, rot:0},
  mv:{n:'Media vertical', x0:L/2-4, x1:L+5, y0:-4, y1:W+4, rot:1},
  a:{n:'Área y línea de 25', x0:L-29, x1:L+5, y0:1, y1:W-1, rot:1},
};
const TURF = {azul:['#0d4c9e','#1463bd'], verde:['#17633a','#22804c'], blanco:['#e9edf3','#ffffff']};
const TEAMCOL = {A:'#d8261c', B:'#ffffff', N:'#ffc629'};
const LINES = {
  pase:{n:'Pase',act:1,straight:1}, conduccion:{n:'Conducción',act:1}, despl:{n:'Desplazamiento',act:1}, tiro:{n:'Tiro al arco',act:1,straight:1}, libre:{n:'Tiro libre',act:1,straight:1},
  recta:{n:'Recta',straight:1}, flecha:{n:'Flecha',straight:1}, punteada:{n:'Punteada',straight:1}, puntflecha:{n:'Punteada con flecha',straight:1}, mano:{n:'Mano alzada'}, manopunt:{n:'Curva punteada'},
};
const PIECES = {ja:'Equipo rojo', jb:'Equipo blanco', pa:'Portero rojo', pb:'Portero blanco', persona:'Persona', bola:'Pelota', cono:'Cono', lenteja:'Lenteja', neumatico:'Neumático', barrera:'Barrera', arco:'Arquito'};
const ZONES = {circulo:'Círculo', triangulo:'Triángulo', rect:'Rectángulo', poligono:'Forma libre'};
const isPlayer = i => ['ja','jb','pa','pb','persona'].includes(i.t), isZone = i => i.t in ZONES;
const dist = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);

// giro: la misma cancha se puede mostrar acostada o parada, porque todo se guarda en metros
function geom(court, w, rot){ const o = COURTS[court]||COURTS.h, c = rot===undefined ? o : {...o, rot}, cw = c.rot ? c.y1-c.y0 : c.x1-c.x0, ch = c.rot ? c.x1-c.x0 : c.y1-c.y0, k = w/cw;
  return {c, k, w, h:ch*k, ratio:cw/ch, giro:(o.rot-c.rot)*90,
    s:([x,y]) => c.rot ? [(y-c.y0)*k, (c.x1-x)*k] : [(x-c.x0)*k, (y-c.y0)*k],
    m:([sx,sy]) => c.rot ? [c.x1-sy/k, sx/k+c.y0] : [sx/k+c.x0, sy/k+c.y0]}; }

const newStep = pos => ({pos:clone(pos||{}), lines:[]});
/* Un paso es como una diapositiva. Dentro del paso, cada flecha tiene su turno (m): las que comparten turno se mueven a la vez.
   Las pizarras antiguas no traen turno y sus pasos traen duración (dur): se reproducen igual que antes. */
const turno = l => l.m||0, fin = l => l.pts[l.pts.length-1];
const acts = st => st.lines.filter(l => l.obj||l.ball).sort((a,b) => turno(a)-turno(b));
const turnos = st => [...new Set(acts(st).map(turno))];
const grupos = st => turnos(st).map(m => acts(st).filter(l => turno(l)===m));       // las filas de la lista: lo que parte junto
const choca = (a,b) => !!(a.obj && a.obj===b.obj || a.ball && a.ball===b.ball);      // mismo jugador o misma pelota
function llegar(p, l){ const e = fin(l); if (l.obj) p[l.obj] = e; if (l.ball) p[l.ball] = l.t==='conduccion' ? [e[0]+.9,e[1]+.9] : e; }
function endPos(st){ const p = {...st.pos}; acts(st).forEach(l => llegar(p,l)); return p; }
function along(pts, u){
  let tot = 0; const seg = []; for (let i=1;i<pts.length;i++) { const d = dist(pts[i-1],pts[i]); seg.push(d); tot += d; }
  let t = u*tot; for (let i=0;i<seg.length;i++) { if (t<=seg[i] || i===seg.length-1) { const f = seg[i]?Math.min(1,t/seg[i]):1, a = pts[i], b = pts[i+1]; return [a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f]; } t -= seg[i]; }
  return pts[pts.length-1];
}
const ease = u => u<.5 ? 2*u*u : 1-((-2*u+2)**2)/2;
const SPEED = {pase:.6, tiro:.4, libre:.5};                            // parte de la duración fija (pizarras antiguas)
const VEL = {pase:24, tiro:34, libre:26, conduccion:8.5, despl:10};      // metros por segundo
const GAP = .35, TAIL = .6, ENTRE = .12;
const largo = pts => pts.reduce((a,p,i) => i ? a+dist(p,pts[i-1]) : 0, 0);
function plan(st){                          // turnos del paso, con el inicio y el fin de cada flecha
  const ms = turnos(st); if (!ms.length) return [{m:0, dur:st.dur||.8, ls:[]}];
  return ms.map(m => {
    const ls = acts(st).filter(l => turno(l)===m).map(l => ({l, a:0, b:(st.dur ? st.dur*(SPEED[l.t]||1) : Math.max(.45, Math.min(3.2, largo(l.pts)/(VEL[l.t]||10))))/(l.rap||1)}));   // rap: velocidad propia de la flecha
    if (!st.dur) for (const x of ls) if (!x.l.obj) { const c = ls.find(y => y.l.obj && y.b>x.b && dist(fin(y.l),fin(x.l))<3.5); if (c) { x.a = c.b-x.b; x.b = c.b; } }   // pase al espacio: pelota y jugador llegan juntos
    return {m, ls, dur:st.dur && !ls.some(x => x.l.rap) ? st.dur : Math.max(...ls.map(x => x.b))};
  });
}
const largoPaso = pl => pl.reduce((a,g) => a+g.dur, ENTRE*(pl.length-1));
function duration(b){ return b.steps.reduce((a,s,i) => a+largoPaso(plan(s))+(i<b.steps.length-1?GAP:TAIL), 0)/(b.vel||1); }
function inicio(b, i, n){                 // segundo en que parte el turno n del paso i
  const t = b.steps.slice(0,i).reduce((a,s) => a+largoPaso(plan(s))+GAP, 0);
  return plan(b.steps[i]).slice(0,n).reduce((a,g) => a+g.dur+ENTRE, t)/(b.vel||1);
}
function frameAt(b, t){
  t *= b.vel||1; let g = 0;
  for (let i=0;i<b.steps.length;i++) {
    const st = b.steps[i], pl = plan(st), p = {...st.pos};
    for (let n=0;n<pl.length;n++) {
      const gr = pl[n]; g = gr.m;
      if (t<=gr.dur) { const ini = {...p};
        for (const {l,a,b:z} of gr.ls) { const u = Math.max(0, Math.min(1, (t-a)/(z-a))); if (u===0) continue; const q = along(l.pts, ease(u));
          if (l.obj) p[l.obj] = q;
          if (l.ball) { if (l.t!=='conduccion') p[l.ball] = q; else { const f = Math.min(1,u*5), o = ini[l.ball]||q, s = ini[l.obj]||q; p[l.ball] = [q[0]+(o[0]-s[0])*(1-f)+.9*f, q[1]+(o[1]-s[1])*(1-f)+.9*f]; } } }
        return {i, g, pos:p}; }
      t -= gr.dur; gr.ls.forEach(x => llegar(p,x.l));
      if (n<pl.length-1) { if (t<=ENTRE) return {i, g, pos:p}; t -= ENTRE; }
    }
    const next = b.steps[i+1], gap = next?GAP:TAIL;
    if (t<=gap) { if (!next) return {i, g, pos:p}; const u = ease(t/gap), q = {}; for (const id in next.pos) { const e = next.pos[id], s = p[id]||e; q[id] = [s[0]+(e[0]-s[0])*u, s[1]+(e[1]-s[1])*u]; } return {i, g, pos:q}; }
    t -= gap;
  }
  const i = b.steps.length-1; return {i, g, pos:endPos(b.steps[i])};
}

function drawCourt(x, g, turf){
  const [out, inn] = TURF[turf]||TURF.azul, {s,k} = g;
  const path = (pts, close) => { x.beginPath(); pts.forEach((p,i) => { const q = s(p); i ? x.lineTo(...q) : x.moveTo(...q); }); if (close) x.closePath(); };
  x.save(); x.beginPath(); x.rect(0,0,g.w,g.h); x.clip();
  x.fillStyle = out; x.fillRect(0,0,g.w,g.h);
  path([[0,0],[L,0],[L,W],[0,W]], 1); x.fillStyle = inn; x.fill();
  x.strokeStyle = turf==='blanco'?'#1b3f77':'#fff'; x.fillStyle = x.strokeStyle; x.lineWidth = Math.max(1.2, .16*k); x.stroke();
  for (const lx of [22.9, L/2, L-22.9]) { path([[lx,0],[lx,W]]); x.stroke(); }
  const area = (r, dash) => { for (const side of [0,1]) { const X = d => side ? L-d : d, p = [];
      for (let i=0;i<=24;i++) { const a = Math.PI/2*i/24; p.push([X(r*Math.sin(a)), CY-POST-r*Math.cos(a)]); }
      for (let i=0;i<=24;i++) { const a = Math.PI/2*i/24; p.push([X(r*Math.cos(a)), CY+POST+r*Math.sin(a)]); }
      x.setLineDash(dash ? [.9*k,1.3*k] : []); path(p); x.stroke(); } x.setLineDash([]); };
  area(14.63); area(19.63, 1);
  for (const side of [0,1]) { const X = d => side ? L-d : d, q = s([X(6.475), CY]);
    x.beginPath(); x.arc(q[0],q[1],Math.max(1.6,.22*k),0,7); x.fill();
    for (const o of [5,10]) for (const d of [-1,1]) { const y = CY+d*(POST+o); path([[X(0),y],[X(-.9),y]]); x.stroke(); }
    path([[X(0),CY-POST],[X(-1.6),CY-POST],[X(-1.6),CY+POST],[X(0),CY+POST]], 1); x.save(); x.globalAlpha = .3; x.fill(); x.restore(); x.stroke(); }
  x.restore();
}
function drawLine(x, g, l, o={}){
  const p = l.pts.map(g.s); if (p.length<2) return; const u = Math.max(4.5, .66*g.k);   // u: unidad visual en px
  x.save(); x.strokeStyle = x.fillStyle = l.color || (o.light?'#111827':l.obj||l.ball||LINES[l.t]?.act?'#ffd84a':'#fff'); x.lineWidth = Math.max(2, .26*u); x.lineJoin = x.lineCap = 'round';
  if (o.sel) { x.shadowColor = '#ffc629'; x.shadowBlur = 12; }
  const arrow = !['recta','punteada','mano','manopunt'].includes(l.t);
  if (['despl','punteada','puntflecha','manopunt'].includes(l.t)) x.setLineDash([.7*u,.9*u]);
  const e = p[p.length-1]; let b = p[p.length-2]; for (let i=p.length-2;i>=0;i--) { b = p[i]; if (Math.hypot(e[0]-b[0],e[1]-b[1])>u) break; }
  const an = Math.atan2(e[1]-b[1], e[0]-b[0]);
  const curve = q => { x.beginPath(); x.moveTo(...q[0]); if (q.length<3) q.slice(1).forEach(z => x.lineTo(...z)); else { for (let i=1;i<q.length-1;i++) x.quadraticCurveTo(q[i][0],q[i][1],(q[i][0]+q[i+1][0])/2,(q[i][1]+q[i+1][1])/2); x.lineTo(...q[q.length-1]); } x.stroke(); };
  if (l.t==='conduccion') { let tot = 0; for (let i=1;i<p.length;i++) tot += dist(p[i],p[i-1]);
    const n = Math.max(2,Math.floor(tot/3)), w = []; for (let i=0;i<=n;i++) { const f = i/n, a = along(p,f), c = along(p,Math.min(1,f+.02)), d = along(p,Math.max(0,f-.02)), t = Math.atan2(c[1]-d[1],c[0]-d[0]), amp = f*tot>tot-1.5*u||f*tot<.5*u?0:.45*u*Math.sin(f*tot/(1.6*u)*Math.PI*1.2); w.push([a[0]-Math.sin(t)*amp,a[1]+Math.cos(t)*amp]); } curve(w); }
  else if (l.t==='tiro') { const nx = -Math.sin(an)*.28*u, ny = Math.cos(an)*.28*u, z = [e[0]-Math.cos(an)*u,e[1]-Math.sin(an)*u]; for (const d of [-1,1]) curve([[p[0][0]+nx*d,p[0][1]+ny*d],[z[0]+nx*d,z[1]+ny*d]]); }
  else curve(p);
  x.setLineDash([]);
  if (arrow) { const z = l.t==='tiro'?1.7:1.35; x.beginPath(); x.moveTo(e[0]+Math.cos(an)*.2*u,e[1]+Math.sin(an)*.2*u); for (const d of [-1,1]) x.lineTo(e[0]-z*u*Math.cos(an+d*.45), e[1]-z*u*Math.sin(an+d*.45)); x.closePath(); x.fill(); }
  if (l.t==='libre') { x.beginPath(); x.arc(p[0][0],p[0][1],1.3*u,0,7); x.stroke(); }
  x.restore();
}
const radius = g => Math.max(7.5, Math.min(1.25*g.k, 17, Math.max(g.w,g.h)*.02));
function zonePts(i, c){ const a = i.w/2, b = i.h/2; return i.t==='triangulo' ? [[c[0]+a,c[1]],[c[0]-a,c[1]-b],[c[0]-a,c[1]+b]] : [[c[0]-a,c[1]-b],[c[0]+a,c[1]-b],[c[0]+a,c[1]+b],[c[0]-a,c[1]+b]]; }
const LETRA = (g,i) => `700 ${Math.max(13,radius(g)*1.15)*(i.size||1)}px Barlow, sans-serif`;
function caja(x, g, i){      // texto, arquito y barrera se toman por su rectángulo: mitad del ancho y del alto en px, y giro
  const r = radius(g), z = i.size||1;
  if (i.t==='texto') { x.save(); x.font = LETRA(g,i); const w = x.measureText(i.txt).width; x.restore(); return {w:w/2, h:Math.max(13,r*1.15)*z*.62, a:(i.rot||0)*Math.PI/180}; }
  const a = ((i.rot||0)+g.giro)*Math.PI/180;
  if (i.t==='barrera') return {w:r*2*z, h:r*.3*(i.ancho||1), a};
  if (i.t==='arco') return {w:r*1.1*z, h:r*.6*z, a};
  return null;
}
const verticesDe = (i, c) => i.pts.map(([dx,dy]) => [c[0]+dx, c[1]+dy]);       // forma libre: puntos respecto de su centro
function dentro(p, v){ let si = false; for (let a=0,b=v.length-1;a<v.length;b=a++) if ((v[a][1]>p[1])!==(v[b][1]>p[1]) && p[0]<(v[b][0]-v[a][0])*(p[1]-v[a][1])/(v[b][1]-v[a][1])+v[a][0]) si = !si; return si; }
function drawItem(x, g, i, at, o={}){
  const p = g.s(at), r = radius(g); x.save(); if (o.alpha) x.globalAlpha = o.alpha;
  if (o.sel) { x.shadowColor = '#ffc629'; x.shadowBlur = 14; }
  if (isZone(i)) {
    x.beginPath();
    if (i.t==='circulo') x.ellipse(p[0],p[1],(g.c.rot?i.h:i.w)/2*g.k,(g.c.rot?i.w:i.h)/2*g.k,0,0,7);
    else { (i.t==='poligono' ? verticesDe(i,at) : zonePts(i,at)).forEach((q,n) => { const z = g.s(q); n?x.lineTo(...z):x.moveTo(...z); }); x.closePath(); }
    x.fillStyle = x.strokeStyle = i.color||'#ffc629'; x.globalAlpha = .28; x.fill(); x.globalAlpha = 1; x.lineWidth = o.sel?3:1.6; x.stroke();
    if (o.sel) for (const q of i.t==='poligono' ? verticesDe(i,at) : [[at[0]+i.w/2,at[1]+i.h/2]]) { const h = g.s(q); x.shadowBlur = 0; x.beginPath(); x.arc(h[0],h[1],i.t==='poligono'?7:9,0,7); x.fillStyle = '#fff'; x.fill(); x.strokeStyle = '#111'; x.stroke(); }
  } else if (i.t==='texto') {
    x.translate(...p); x.rotate((i.rot||0)*Math.PI/180); x.font = LETRA(g,i); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = i.color||(o.light?'#111827':'#fff'); x.fillText(i.txt,0,0);
    if (o.sel) { const c = caja(x,g,i); x.shadowBlur = 0; x.setLineDash([5,4]); x.lineWidth = 1.5; x.strokeStyle = '#ffc629'; x.strokeRect(-c.w-7,-c.h-4,2*c.w+14,2*c.h+8); }
  } else if (i.t==='bola') { x.beginPath(); x.arc(p[0],p[1],r*.42,0,7); x.fillStyle = i.color||'#ffe45c'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#111'; x.stroke(); }
  else if (i.t==='cono') { x.beginPath(); x.moveTo(p[0],p[1]-r*.65); x.lineTo(p[0]+r*.6,p[1]+r*.5); x.lineTo(p[0]-r*.6,p[1]+r*.5); x.closePath(); x.fillStyle = i.color||'#ff7a1a'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 1.2; x.stroke(); }
  else if (i.t==='lenteja') { const c = i.color||'#c6f135'; x.beginPath(); x.arc(p[0],p[1],r*.55,0,7); x.fillStyle = c; x.fill(); x.shadowBlur = 0; x.lineWidth = o.sel?2.5:1.2; x.strokeStyle = o.sel?'#ffc629':'#10264d'; x.stroke(); x.beginPath(); x.arc(p[0],p[1],r*.18,0,7); x.fillStyle = '#10264d'; x.fill(); }
  else if (i.t==='neumatico') { x.beginPath(); x.arc(p[0],p[1],r*.68,0,7); x.lineWidth = r*.42; x.strokeStyle = i.color||'#15171c'; x.stroke(); x.shadowBlur = 0; x.lineWidth = 1.2; x.strokeStyle = o.sel?'#ffc629':'#c9ced8'; for (const k of [.89,.47]) { x.beginPath(); x.arc(p[0],p[1],r*k,0,7); x.stroke(); } }
  else if (i.t==='barrera') { const c = caja(x,g,i); x.translate(...p); x.rotate(c.a); x.fillStyle = i.color||'#b9803f'; x.fillRect(-c.w,-c.h,2*c.w,2*c.h); x.shadowBlur = 0; x.lineWidth = o.sel?2.5:1.4; x.strokeStyle = o.sel?'#ffc629':'#4a2c10'; x.strokeRect(-c.w,-c.h,2*c.w,2*c.h);
    x.lineWidth = 1; x.strokeStyle = '#4a2c1099'; x.beginPath(); x.moveTo(-c.w+3,-c.h*.2); x.lineTo(c.w-3,-c.h*.2); x.moveTo(-c.w*.6,c.h*.45); x.lineTo(c.w*.7,c.h*.45); x.stroke(); }
  else if (i.t==='arco') { const z = i.size||1; x.translate(...p); x.rotate(((i.rot||0)+g.giro)*Math.PI/180); x.scale(z,z); x.lineWidth = Math.max(2.5,r*.22); x.strokeStyle = i.color||'#ffc629'; x.beginPath(); x.moveTo(-r*1.1,r*.6); x.lineTo(-r*1.1,-r*.5); x.lineTo(r*1.1,-r*.5); x.lineTo(r*1.1,r*.6); x.stroke(); }
  else {
    const team = i.t==='persona'?'N':i.t.endsWith('a')?'A':'B', gk = i.t==='pa'||i.t==='pb', c = i.color||TEAMCOL[team];
    x.beginPath(); if (gk) x.rect(p[0]-r*.92,p[1]-r*.92,r*1.84,r*1.84); else x.arc(p[0],p[1],r,0,7);
    x.fillStyle = c; x.fill(); x.shadowBlur = 0; x.lineWidth = o.sel?3:1.8; x.strokeStyle = o.sel?'#ffc629':team==='A'?'#fff':'#10264d'; x.stroke();
    const n = parseInt(c.slice(1),16), lum = (n>>16)*.3+(n>>8&255)*.59+(n&255)*.11; x.fillStyle = lum>150?'#10264d':'#fff';
    x.font = `700 ${r*1.15}px "Barlow Condensed", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(gk&&!i.num?'P':i.num??'', p[0], p[1]+r*.06);
    if (i.name) { x.font = `600 ${Math.max(10,r*.85)}px Barlow, sans-serif`; x.fillStyle = o.light?'#10264d':'#fff'; x.fillText(i.name,p[0],p[1]+r*1.7); }
  }
  x.restore();
}
function drawTurno(x, g, l, n){             // número de orden sobre la flecha
  const p = g.s(along(l.pts,.5)), z = Math.max(6.5, Math.min(.85*g.k, 11));
  x.save(); x.beginPath(); x.rect(p[0]-z,p[1]-z,2*z,2*z); x.fillStyle = '#0b2668'; x.fill(); x.strokeStyle = '#ffd84a'; x.lineWidth = 1.2; x.stroke();
  x.fillStyle = '#fff'; x.font = `700 ${z*1.55}px "Barlow Condensed", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, p[0], p[1]+z*.08); x.restore();
}
function drawBoard(x, g, b, stepIx, o={}){  // o.g: turno en movimiento; o.sombra: muestra dónde termina cada uno
  const light = b.turf==='blanco', st = b.steps[stepIx], pos = o.pos || st.pos, it = b.items.filter(i => pos[i.id]);
  const ms = turnos(st), act = l => l.obj||l.ball, ls = o.g===undefined ? st.lines : st.lines.filter(l => !act(l) || turno(l)===o.g);
  const e = o.sombra ? endPos(st) : {}, som = o.sombra ? it.filter(i => !isZone(i) && e[i.id] && dist(e[i.id],pos[i.id])>.5) : [];
  drawCourt(x, g, b.turf);
  it.filter(isZone).forEach(i => drawItem(x,g,i,pos[i.id],{sel:o.sel===i.id,light}));
  som.filter(isPlayer).forEach(i => drawItem(x,g,{...i,name:''},e[i.id],{alpha:.5,light}));
  ls.forEach(l => drawLine(x,g,l,{sel:o.sel===l.id||o.luz?.includes(l.id),light}));
  if (o.draft) drawLine(x,g,o.draft,{light});
  if (o.g===undefined && ms.length>1) ls.filter(act).forEach(l => drawTurno(x,g,l,ms.indexOf(turno(l))+1));
  som.filter(i => !isPlayer(i)).forEach(i => drawItem(x,g,i,e[i.id],{alpha:.7,light}));
  const ord = i => i.t==='bola'?3:i.t==='texto'?2:isPlayer(i)?1:0;
  it.filter(i => !isZone(i)).sort((a,b) => ord(a)-ord(b)).forEach(i => drawItem(x,g,i,pos[i.id],{sel:o.sel===i.id,light}));
}
function thumb(cv, b){
  const w = cv.clientWidth||300, H = w*.62, r = devicePixelRatio||1, g = geom(b.court, Math.min(w, H*geom(b.court,100).ratio)), x = cv.getContext('2d');
  cv.width = w*r; cv.height = H*r; x.scale(r,r); x.fillStyle = (TURF[b.turf]||TURF.azul)[0]; x.fillRect(0,0,w,H); x.translate((w-g.w)/2,(H-g.h)/2); drawBoard(x,g,b,0);
}

/* ---------- Plantillas ---------- */
function plantilla(kind){
  const b = {nombre:'', cat:'Ejercicio', court:'h', turf:'azul', items:[], steps:[]}, pos = {}; let n = 0;
  const add = (t,x,y,e={}) => { const id = 'i'+(++n); b.items.push({id,t,...e}); pos[id] = [x,y]; return id; };
  const team = (t, arr) => arr.map(([x,y,num]) => add(num===1?(t==='ja'?'pa':'pb'):t,x,y,{num}));
  if (kind==='once') {
    const f = [[3,CY,1],[20,8,2],[17,21,3],[17,34,4],[20,47,5],[33,15,6],[30,CY,8],[33,40,7],[42,9,11],[42.5,CY+5,9],[42,46,10]];
    team('ja',f); team('jb',f.map(([x,y,k]) => [L-x,W-y,k])); add('bola',L/2,CY); b.cat = 'Sistema de juego';
  } else if (kind==='corto') {
    b.court = 'a'; b.cat = 'Corto';
    const inj = add('ja',L+.8,15,{num:7}); add('ja',74.6,28.8,{num:6}); const hit = add('ja',73.4,23.6,{num:9}); add('ja',76,37,{num:10}); add('ja',79,14.5,{num:11}); add('ja',84,43,{num:8});
    add('pb',90,CY,{num:1}); const d = [[L+1,22.6,4],[L+1,25.2,5],[L+1,29.8,2],[L+1,32.4,3]].map(([x,y,k]) => add('jb',x,y,{num:k})), ball = add('bola',L,15.67);
    const s1 = newStep(pos); s1.lines = [{id:'a1',t:'pase',pts:[[L,15.67],[75.7,27.2]],ball}, {id:'a2',t:'despl',pts:[pos[d[0]],[82.5,22.6]],obj:d[0]}, {id:'a3',t:'despl',pts:[pos[d[2]],[83,31.5]],obj:d[2]}, {id:'a4',t:'despl',pts:[pos[inj],[86.5,17.5]],obj:inj}];
    const s2 = newStep(endPos(s1)); s2.dur = 1; s2.lines = [{id:'a5',t:'pase',pts:[[75.7,27.2],[78,25]],ball}, {id:'a6',t:'despl',pts:[pos[hit],[76.4,23.6]],obj:hit}];
    const s3 = newStep(endPos(s2)); s3.dur = 1.2; s3.lines = [{id:'a7',t:'tiro',pts:[[78,25],[L+.6,28.9]],ball}];
    b.steps = [s1,s2,s3]; return b;
  } else if (kind==='presion') {
    b.court = 'mh'; b.cat = 'Presión';
    team('jb',[[L-3,CY,1],[L-17,10,2],[L-13,22,3],[L-13,33,4],[L-17,46,5],[L-30,18,6],[L-30,37,8]]);
    const a = team('ja',[[70,CY,9],[66,11,11],[66,44,10],[56,20,6],[56,35,8],[48,CY,7]]), ball = add('bola',L-14.5,23.5);
    add('rect',L-17,9,{w:20,h:15,color:'#ffc629'});
    const s = newStep(pos); s.lines = [[a[0],76,20],[a[1],70.5,9],[a[3],62.8,17],[a[4],62,31],[a[2],69,36]].map(([id,x,y]) => ({id:'p'+id,t:'despl',pts:[pos[id],[x,y]],obj:id})); s.lines.unshift({id:'p0',t:'pase',pts:[pos[ball],[L-18.6,11.4]],ball});
    b.steps = [s, newStep(endPos(s))]; return b;
  }
  b.steps = [newStep(pos)]; return b;
}
