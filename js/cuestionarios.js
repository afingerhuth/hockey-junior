// Cuestionarios: el cuerpo técnico autorizado arma las preguntas y ve los resultados; el jugador contesta y ve solo lo suyo.
// cuestionarios/<id>: {titulo, activo, preguntas:[{id,t,q,max,min0,max0,ops}], viejas:[], cuando:{t,dias,desde,hasta,fechas}, para:{t,v}}. Las respuestas van en una tabla aparte y se piden solo al mirarlas.
const QT = {escala:'Escala', sino:'Sí o no', opcion:'Alternativas', texto:'Texto'};
// Un cuestionario dirigido a "Defensa" (los de antes) es para laterales y centrales. "Defensa" se conserva para quienes aún no tienen elegido cuál de los dos.
const conZaga = v => (v||[]).includes('Defensa') ? [...new Set([...v,...ZAGA])] : v||[];
const zagaJunta = v => ZAGA.every(z => v.includes(z)) ? [...new Set([...v,'Defensa'])] : v.filter(x => x!=='Defensa');
// La base compara el puesto exacto, así que los de antes se completan una vez, desde la cuenta de quien edita cuestionarios.
{ const vistos = new Set(); setInterval(() => { if (!started || document.hidden || App.vista || !App.staff || !ed('cuestionarios')) return;
  for (const q of list('cuestionarios')) { const v = q.para?.t==='posicion' && conZaga(q.para.v); if (!v || v.length===(q.para.v||[]).length || vistos.has(q.id+v)) continue; vistos.add(q.id+v); patch('cuestionarios',q.id,{para:{...q.para,v}}); } }, 2000); }
const qid = () => 'q'+uid();
const plantillaCuest = () => ({titulo:'Cómo estás hoy', activo:true, preguntas:[
  ['¿Cómo dormiste?','Muy mal','Muy bien'],['¿Qué tan cansado estás?','Nada','Muchísimo'],['¿Tienes dolor?','Nada','Mucho'],['¿Cómo está tu ánimo?','Muy bajo','Muy bueno']].map(([q,a,b]) => ({id:qid(),t:'escala',q,max:5,min0:a,max0:b})), cuando:{t:'semana',dias:[1,2,3,4,5],desde:today(),hasta:''}, para:{t:'todos',v:[]}});
const toca = (d,pid) => d.para?.t==='todos' || (d.para?.t==='posicion' ? conZaga(d.para.v).includes(S.jugadores[pid]?.posicion||'-') : (d.para?.v||[]).includes(pid));
const esDia = (d,f) => d.cuando?.t==='fechas' ? (d.cuando.fechas||[]).includes(f) : (d.cuando?.dias||[]).includes(day(f).getDay()) && f>=(d.cuando.desde||'') && (!d.cuando.hasta || f<=d.cuando.hasta);
const txtCuando = d => d.cuando?.t==='fechas' ? ((d.cuando.fechas||[]).length===1 ? cap(fLong(d.cuando.fechas[0])) : `${(d.cuando.fechas||[]).length} fechas`) : (d.cuando?.dias||[]).length===7 ? 'Todos los días' : cap([1,2,3,4,5,6,0].filter(n => (d.cuando?.dias||[]).includes(n)).map(n => DIA[n]).join(', '));
const txtPara = d => d.para?.t==='todos' ? 'Todo el equipo' : d.para?.t==='posicion' ? PUESTOS.filter(([k]) => conZaga(d.para.v).includes(k)).map(([,n]) => n).join(', ') : (d.para?.v||[]).length===1 ? '1 jugador' : `${(d.para?.v||[]).length} jugadores`;
const verResp = (q,v) => v==null || v==='' ? '·' : q.t==='sino' ? (v?'Sí':'No') : String(v);
const cuests = () => list('cuestionarios').sort((a,b) => (b.creado||0)-(a.creado||0));

/* ---------- Jugador ---------- */
const abiertosHoy = () => !parte1() || !ve('cuestionarios') ? [] : vistaPrevia() ? cuests().filter(q => q.activo && esDia(q,today()) && toca(q,me())) : YO.tocan.map(id => S.cuestionarios[id] && {id,...S.cuestionarios[id]}).filter(Boolean);
const respHoy = id => YO.resp.find(r => r.c===id && r.f===YO.hoy);
const porContestar = () => abiertosHoy().filter(q => !respHoy(q.id));
let RESP = null;                                               // lo que se está contestando
A.cqAbrir = el => { const id = el.dataset.id; RESP = {id, r:{...respHoy(id)?.r}}; if (App.route==='cuestionarios') { render(); $('#view').scrollTop = 0; } else go('cuestionarios'); };
A.cqVolver = () => { RESP = null; render(); };
const boton = (q,v,l,cls='') => `<button type="button" class="${cls} ${RESP.r[q.id]===v?'on':''}" aria-pressed="${RESP.r[q.id]===v}" data-a="cqMarca" data-q="${esc(q.id)}" data-v="${esc(JSON.stringify(v))}">${esc(l)}</button>`;
function contestar(d){
  return `<div class="head"><button class="ic" data-a="cqVolver" aria-label="Volver">${ICON.back}</button><h1>${esc(d.titulo)}</h1></div><form class="cq" data-s="cqEnviar">${d.preguntas.map(q => `<fieldset id="p-${esc(q.id)}"><legend>${esc(q.q)}</legend>${
    q.t==='escala'?`<div class="esc n${q.max===10?10:5}">${Array.from({length:q.max===10?10:5},(_,i) => boton(q,i+1,i+1)).join('')}</div><div class="ext"><span>${esc(q.min0||'')}</span><span>${esc(q.max0||'')}</span></div>`:
    q.t==='sino'?`<div class="esc sn">${boton(q,true,'Sí')}${boton(q,false,'No')}</div>`:
    q.t==='opcion'?`<div class="alt">${(q.ops||[]).map(o => boton(q,o,o)).join('')}</div>`:
    `<textarea rows="2" maxlength="600" data-cqt="${esc(q.id)}" aria-label="${esc(q.q)}" placeholder="Opcional">${esc(RESP.r[q.id]||'')}</textarea>`}</fieldset>`).join('')}<button class="btn">Enviar</button></form>`;
}
A.cqMarca = el => { const {q,v} = el.dataset; RESP.r[q] = JSON.parse(v); el.parentElement.querySelectorAll('button').forEach(b => { b.classList.toggle('on',b===el); b.setAttribute('aria-pressed',b===el); }); el.closest('fieldset').classList.remove('falta'); };
document.addEventListener('input', e => { const k = e.target.dataset?.cqt; if (k && RESP) RESP.r[k] = e.target.value; });
let enviandoCq = false;
A.cqEnviar = async f => {
  const d = S.cuestionarios[RESP?.id]; if (!d || enviandoCq) return; const falta = d.preguntas.filter(q => q.t!=='texto' && RESP.r[q.id]==null);
  if (falta.length) { falta.forEach(q => $('#p-'+CSS.escape(q.id)).classList.add('falta')); $('#p-'+CSS.escape(falta[0].id)).scrollIntoView({block:'center'}); return toast(falta.length===1?'Falta 1 respuesta':`Faltan ${falta.length} respuestas`); }
  if (vistaPrevia()) return toast('Vista previa: no se envió nada'); enviandoCq = true; const b = f.querySelector('.btn'); b.disabled = true;
  try { await App.srv.api('cuest_responder',{c:RESP.id,r:RESP.r}); RESP = null; await cargarYo(); toast('Listo, gracias'); go('inicio'); }
  catch (e) { toast(e.code==='unavailable'?'No se envió. Revisa tu conexión y vuelve a intentar.':e.message); b.disabled = false; } enviandoCq = false;
};
function cuestJugador(){
  if (!me()) return `<h1>Cuestionarios</h1>${empty('Primero elige un jugador.',btnForm('yo','Elegir nombre'))}`;
  if (RESP) { const d = abiertosHoy().find(q => q.id===RESP.id); if (d) return contestar(d); RESP = null; }
  const pen = porContestar(), hechos = abiertosHoy().filter(q => respHoy(q.id)), ver = YO.resp.slice(0,App.ui.cqMas==='1'?999:7);
  return `<h1>Cuestionarios</h1>${pen.length?`<ul class="rows feed">${pen.map(q => filaIni('cuestionarios',q.titulo,'Contéstalo hoy',`data-a="cqAbrir" data-id="${esc(q.id)}"`)).join('')}</ul>`:empty('No tienes cuestionarios pendientes.')}
  ${hechos.length?`<ul class="rows">${hechos.map(q => `<li><span class="grow"><b>${esc(q.titulo)}</b><span class="meta">Contestado hoy</span></span><button class="link" data-a="cqAbrir" data-id="${esc(q.id)}">Corregir</button></li>`).join('')}</ul>`:''}
  ${ver.length?`<h2>Mis respuestas</h2>${ver.map(x => { const d = S.cuestionarios[x.c]; if (!d) return ''; return `<div class="band"><b>${esc(d.titulo)}</b><span class="meta">${cap(fLong(x.f))}</span><dl class="datos">${[...d.preguntas,...(d.viejas||[])].filter(q => x.r[q.id]!=null).map(q => dd(esc(q.q), verResp(q,x.r[q.id])+(q.t==='escala'?` de ${q.max===10?10:5}`:''))).join('')}</dl></div>`; }).join('')}${YO.resp.length>7&&App.ui.cqMas!=='1'?'<button class="btn ghost" data-a="set" data-k="cqMas" data-v="1">Ver más</button>':''}<p class="hint">Tus respuestas las ven solo tú y el cuerpo técnico con permiso.</p>`:''}`;
}

/* ---------- Cuerpo técnico: lista y resultados ---------- */
let RES = null;                                                // resultados ya pedidos
async function pedirRes(id, dias){
  try { const hasta = addDays(today(),1), r = await App.srv.api('cuest_resultados',{c:id,desde:addDays(today(),-dias),hasta}); RES = {id,dias,hoy:r.hoy,filas:r.respuestas}; } catch (e) { if (RES?.id!==id) RES = {id,dias,hoy:today(),filas:[],error:e.message}; }
  if (App.route==='cuestionarios' && App.ui.cq===id) refresh();
}
const rango = () => +(App.ui.cqDias||30);
AFTER.cuestionarios = () => { if (App.staff && App.ui.cq && !CQ && App.srv && (RES?.id!==App.ui.cq || RES.dias!==rango())) pedirRes(App.ui.cq, rango()); };
setInterval(() => { if (started && !document.hidden && App.staff && App.route==='cuestionarios' && App.ui.cq && !CQ && RES?.id===App.ui.cq) pedirRes(App.ui.cq, rango()); }, 20000);
VIEWS.cuestionarios = () => !App.staff ? cuestJugador() : CQ ? editor() : S.cuestionarios[App.ui.cq] ? resultados({id:App.ui.cq,...S.cuestionarios[App.ui.cq]}) : `<div class="head"><h1>Cuestionarios</h1>${ed('cuestionarios')?'<button class="btn" data-a="cqNuevo">Nuevo cuestionario</button>':''}</div>
  ${cuests().length?`<ul class="rows">${cuests().map(q => `<li><button data-a="set" data-k="cq" data-v="${esc(q.id)}"><span class="grow"><b>${esc(q.titulo)}</b><span class="meta">${esc(txtCuando(q))} · ${esc(txtPara(q))}</span></span>${!q.activo?'<span class="tag">Pausado</span>':esDia(q,today())?'<span class="tag red">Hoy</span>':''}</button></li>`).join('')}</ul>`:empty(ed('cuestionarios')?'Crea el primero. Puedes partir de la plantilla de sueño, cansancio, dolor y ánimo.':'Aún no hay cuestionarios.')}`;
function resultados(d){
  const v = App.ui.cqV||'dia', listo = RES?.id===d.id, fs = listo?RES.filas:[], hoy = listo?RES.hoy:today(), de = players().filter(p => toca(d,p.id)), con = new Set(fs.map(x => x.j)), ps = players().filter(p => toca(d,p.id) || con.has(p.id));
  const qs = [...d.preguntas,...(d.viejas||[]).filter(q => fs.some(x => x.r[q.id]!=null))], cab = q => `<th>${esc(q.q)}</th>`;
  const head = `<div class="head"><button class="ic" data-a="set" data-k="cq" data-v="" aria-label="Volver">${ICON.back}</button><h1>${esc(d.titulo)}</h1>${ed('cuestionarios')?`<button class="btn ghost" data-a="cqEditar" data-id="${esc(d.id)}">Editar</button>`:''}</div><p class="meta">${esc(txtCuando(d))} · ${esc(txtPara(d))}${d.activo?'':' · Pausado'}</p>
    <div class="seg">${[['dia','Por día'],['jug','Por jugador'],['tiempo','En el tiempo']].map(([k,n]) => `<button class="${v===k?'on':''}" aria-pressed="${v===k}" data-a="set" data-k="cqV" data-v="${k}">${n}</button>`).join('')}</div>`;
  const dias = chips('cqDias',[[30,'30 días'],[90,'90 días'],[365,'Un año']],rango());
  if (!listo) return head+'<p class="empty">Cargando…</p>'; if (RES.error) return head+empty(esc(RES.error));
  if (v==='dia') {
    const fd = []; for (let i=0;i<=30;i++) { const f = addDays(hoy,-i); if (d.activo&&esDia(d,f)&&f>=iso(new Date(d.creado||0)) || fs.some(x => x.f===f)) fd.push(f); } if (!fd.length) return head+empty('Todavía no hay días para mostrar.');
    const f = fd.includes(App.ui.cqF)?App.ui.cqF:fd[0], rs = Object.fromEntries(fs.filter(x => x.f===f).map(x => [x.j,x.r])), falta = de.filter(p => !rs[p.id]), hechos = ps.filter(p => rs[p.id]);
    return `${head}${chips('cqF',fd.map(x => [x,x===hoy?'Hoy':`${DIA[day(x).getDay()].slice(0,3)} ${fShort(x)}`]),f)}<div class="kpis"><div><b>${hechos.length}</b><span>Contestaron</span></div><div><b>${falta.length}</b><span>${f===hoy?'Faltan':'No contestaron'}</span></div></div>
    ${falta.length?`<h2>${f===hoy?'Faltan':'No contestaron'}</h2><p>${falta.map(p => esc(p.nombre)).join(', ')}</p>`:''}${hechos.length?`<h2>Respuestas</h2><div class="scroll"><table class="cqt"><thead><tr><th class="name">Jugador</th>${qs.map(cab).join('')}</tr></thead><tbody>${hechos.map(p => `<tr><td class="name">${esc(p.nombre)}</td>${qs.map(q => `<td>${esc(verResp(q,rs[p.id][q.id]))}</td>`).join('')}</tr>`).join('')}${promFila(qs,hechos.map(p => rs[p.id]))}</tbody></table></div>${ayuda(qs)}`:''}`;
  }
  if (v==='jug') { const pid = ps.some(p => p.id===App.ui.cqP)?App.ui.cqP:ps[0]?.id, suyas = fs.filter(x => x.j===pid).reverse();
    return `${head}${dias}<div class="field"><label for="cqp">Jugador</label><select id="cqp">${ps.map(p => `<option value="${esc(p.id)}" ${p.id===pid?'selected':''}>${esc(p.nombre)}</option>`).join('')}</select></div>${suyas.length?`<div class="scroll"><table class="cqt"><thead><tr><th class="name">Fecha</th>${qs.map(cab).join('')}</tr></thead><tbody>${suyas.map(x => `<tr><td class="name">${cap(fShort(x.f))}</td>${qs.map(q => `<td>${esc(verResp(q,x.r[q.id]))}</td>`).join('')}</tr>`).join('')}${promFila(qs,suyas.map(x => x.r))}</tbody></table></div>${ayuda(qs)}`:empty('No ha contestado en este período.')}`; }
  const con2 = qs.filter(q => q.t!=='texto'); if (!con2.length) return head+empty('Este cuestionario solo tiene preguntas de texto.');
  const q = con2.find(x => x.id===App.ui.cqQ)||con2[0], ff = [...new Set(fs.map(x => x.f))].sort().reverse(), m = {}; fs.forEach(x => (m[x.j] ??= {})[x.f] = x.r[q.id]);
  const med = l => { const n = l.filter(num); return n.length?dec(+(n.reduce((a,b) => a+b,0)/n.length).toFixed(1)):'·'; };
  return `${head}${dias}${chips('cqQ',con2.map(x => [x.id,x.q]),q.id)}${ff.length?`<div class="scroll"><table class="cqt cort"><thead><tr><th class="name">Jugador</th>${q.t==='escala'?'<th>Prom.</th>':''}${ff.map(f => `<th>${fShort(f)}</th>`).join('')}</tr></thead><tbody>${ps.map(p => `<tr><td class="name">${esc(p.nombre)}</td>${q.t==='escala'?`<td><b>${med(ff.map(f => m[p.id]?.[f]))}</b></td>`:''}${ff.map(f => `<td>${esc(verResp(q,m[p.id]?.[f]))}</td>`).join('')}</tr>`).join('')}${q.t==='escala'?`<tr><td class="name"><b>Promedio</b></td><td><b>${med(fs.map(x => x.r[q.id]))}</b></td>${ff.map(f => `<td><b>${med(ps.map(p => m[p.id]?.[f]))}</b></td>`).join('')}</tr>`:''}</tbody></table></div>${ayuda([q])}`:empty('No hay respuestas en este período.')}`;
}
const promFila = (qs,rs) => rs.length>1 && qs.some(q => q.t==='escala') ? `<tr><td class="name"><b>Promedio</b></td>${qs.map(q => { const c = q.t==='escala'?rs.map(r => r[q.id]).filter(num):[]; return `<td><b>${c.length?dec(+(c.reduce((a,b) => a+b,0)/c.length).toFixed(1)):''}</b></td>`; }).join('')}</tr>` : '';
const ayuda = qs => { const l = qs.filter(q => q.t==='escala' && (q.min0||q.max0)); return l.length?`<p class="hint">${l.map(q => `${esc(q.q)} 1: ${esc((q.min0||'').toLowerCase())}, ${q.max===10?10:5}: ${esc((q.max0||'').toLowerCase())}.`).join(' ')}</p>`:''; };
document.addEventListener('change', e => { if (e.target.id==='cqp') { App.ui.cqP = e.target.value; e.target.blur(); render(); } });

/* ---------- Editor ---------- */
let CQ = null;                                                 // {id, d}: borrador abierto
const abrirCq = (id,d) => { CQ = {id,d}; closeDialog(); render(); $('#view').scrollTop = 0; };
A.cqNuevo = () => dialog('<h2>Nuevo cuestionario</h2><div class="pick"><button data-a="cqPlantilla"><b>Cómo estás hoy</b><span>Sueño, cansancio, dolor y ánimo. Puedes cambiar todo.</span></button><button data-a="cqBlanco"><b>En blanco</b><span>Escribe tus propias preguntas.</span></button></div><div class="row end"><button class="btn ghost" data-a="close">Cancelar</button></div>');
A.cqPlantilla = () => abrirCq(null, plantillaCuest());
A.cqBlanco = () => abrirCq(null, {...plantillaCuest(), titulo:'', preguntas:[{id:qid(),t:'escala',q:'',max:5,min0:'',max0:''}]});
A.cqEditar = el => { const d = clone(S.cuestionarios[el.dataset.id]); if (d.para?.t==='posicion') d.para.v = conZaga(d.para.v); abrirCq(el.dataset.id, d); };
A.cqCancelar = () => { CQ = null; render(); };
const inp = (k,v,l,mas='') => `<div class="field ${mas.includes('half')?'half':''}"><label for="e-${k}">${l}</label><input id="e-${k}" data-e="${k}" value="${esc(v)}" ${mas.replace('half','')}></div>`;
const segE = (k,ops,v) => `<div class="seg">${ops.map(([a,n]) => `<button type="button" class="${v===a?'on':''}" aria-pressed="${v===a}" data-a="cqSet" data-e="${k}" data-v="${a}">${n}</button>`).join('')}</div>`;
const marcas = (k,ops,v) => `<div class="marcas">${ops.map(([a,n]) => `<label class="check"><input type="checkbox" data-el="${k}" value="${esc(a)}" ${v.includes(a)?'checked':''}> <span>${esc(n)}</span></label>`).join('')}</div>`;
function editor(){
  const d = CQ.d, c = d.cuando, n = d.preguntas.length;
  return `<div class="head"><h1>${CQ.id?'Editar cuestionario':'Nuevo cuestionario'}</h1></div><div class="ced">${inp('titulo',d.titulo,'Nombre','maxlength="80"')}
  <h2>Preguntas</h2>${d.preguntas.map((q,i) => `<div class="band"><div class="fields">${inp(`preguntas.${i}.q`,q.q,`Pregunta ${i+1}`,'maxlength="160"')}<div class="field half"><label for="e-t${i}">Tipo</label><select id="e-t${i}" data-e="preguntas.${i}.t" data-re="1">${Object.entries(QT).map(([k,l]) => `<option value="${k}" ${q.t===k?'selected':''}>${l}</option>`).join('')}</select></div>
    ${q.t==='escala'?`<div class="field half"><label for="e-m${i}">Rango</label><select id="e-m${i}" data-e="preguntas.${i}.max" data-n="1"><option value="5" ${q.max!==10?'selected':''}>1 a 5</option><option value="10" ${q.max===10?'selected':''}>1 a 10</option></select></div>${inp(`preguntas.${i}.min0`,q.min0,'Qué significa el más bajo','half maxlength="40"')}${inp(`preguntas.${i}.max0`,q.max0,'Qué significa el más alto','half maxlength="40"')}`:''}
    ${q.t==='opcion'?`<div class="field"><label for="e-o${i}">Alternativas, una por línea</label><textarea id="e-o${i}" rows="4" data-e="preguntas.${i}.ops" data-l="1">${esc((q.ops||[]).join('\n'))}</textarea></div>`:''}</div>
    <div class="row"><button type="button" class="link" data-a="cqMover" data-i="${i}" ${i?'':'disabled'}>Subir</button><button type="button" class="link" data-a="cqQuitar" data-i="${i}" ${n>1?'':'disabled'}>Quitar</button></div></div>`).join('')}
  ${n<20?'<button type="button" class="btn ghost" data-a="cqMas">Agregar pregunta</button>':''}${CQ.id?'<p class="hint">Si cambias una pregunta, parte de cero. Sus respuestas anteriores se conservan aparte.</p>':''}
  <h2>Cuándo</h2>${segE('cuando.t',[['semana','Se repite'],['fechas','Fechas']],c.t)}
  ${c.t==='semana'?`<div class="days">${[1,2,3,4,5,6,0].map(x => `<label><input type="checkbox" data-el="cuando.dias" data-n="1" value="${x}" ${(c.dias||[]).includes(x)?'checked':''}><span>${DIA[x].slice(0,3)}</span></label>`).join('')}</div><div class="fields">${inp('cuando.desde',c.desde||'','Desde','type="date" half')}${inp('cuando.hasta',c.hasta||'','Hasta (opcional)','type="date" half')}</div>`
  :`<div class="row"><input type="date" id="cqfecha" aria-label="Fecha"><button type="button" class="btn ghost" data-a="cqFecha">Agregar fecha</button></div><div class="chips envuelve">${(c.fechas||[]).map(f => `<button type="button" class="chip" data-a="cqSinFecha" data-f="${f}" aria-label="Quitar ${fLong(f)}">${fShort(f)} ✕</button>`).join('')}</div>`}
  <p class="hint">Se contesta solo ese día, hasta las 24:00 de Chile.</p>
  <h2>A quién</h2>${segE('para.t',[['todos','Todos'],['posicion','Posición'],['jugadores','Jugadores']],d.para.t)}${d.para.t==='posicion'?marcas('para.v',PUESTOS,d.para.v)+(players().some(p => p.posicion==='Defensa')?'<p class="hint">En Plantel hay jugadores que siguen como Defensa. A ellos les llega solo si marcas Lateral y Central.</p>':''):d.para.t==='jugadores'?marcas('para.v',players().map(p => [p.id,p.nombre]),d.para.v):''}
  <label class="check"><input type="checkbox" id="cqact" ${d.activo?'checked':''}> <span>Activo. Desmárcalo para pausarlo sin perder nada.</span></label></div>
  <div class="row">${CQ.id?'<button class="btn ghost danger" data-a="cqBorrar">Eliminar</button>':''}<span class="grow"></span><button class="btn ghost" data-a="cqCancelar">Cancelar</button><button class="btn" data-a="cqGuardar">Guardar</button></div>`;
}
const ponerE = (k,v) => { const p = k.split('.'), u = p.pop(); p.reduce((o,x) => o[x],CQ.d)[u] = v; };
const leerE = e => { const t = e.target, {e:k,el,n,l,re} = t.dataset||{}; if (!CQ || !(k||el||t.id==='cqact') || t.tagName==='BUTTON') return;
  if (t.id==='cqact') CQ.d.activo = t.checked;
  else if (el) ponerE(el,[...document.querySelectorAll(`[data-el="${el}"]:checked`)].map(x => n?+x.value:x.value));
  else ponerE(k, n?+t.value : l?[...new Set(t.value.split('\n').map(x => x.trim()).filter(Boolean))].slice(0,12) : t.value);
  if (re && e.type==='change') { t.blur(); render(); } };
document.addEventListener('input',leerE); document.addEventListener('change',leerE);
A.cqSet = el => { ponerE(el.dataset.e,el.dataset.v); if (el.dataset.e==='para.t') CQ.d.para.v = []; if (el.dataset.v==='fechas') CQ.d.cuando.fechas ??= []; if (el.dataset.v==='semana') { CQ.d.cuando.dias ??= []; CQ.d.cuando.desde ??= today(); } render(); };
A.cqMas = () => { CQ.d.preguntas.push({id:qid(),t:'escala',q:'',max:5,min0:'',max0:''}); render(); $(`#e-preguntas\\.${CQ.d.preguntas.length-1}\\.q`)?.focus(); };
A.cqQuitar = el => { CQ.d.preguntas.splice(+el.dataset.i,1); render(); };
A.cqMover = el => { const i = +el.dataset.i, p = CQ.d.preguntas; [p[i-1],p[i]] = [p[i],p[i-1]]; render(); };
A.cqFecha = () => { const f = $('#cqfecha').value; if (!f) return toast('Elige una fecha'); CQ.d.cuando.fechas = [...new Set([...CQ.d.cuando.fechas,f])].sort(); render(); };
A.cqSinFecha = el => { CQ.d.cuando.fechas = CQ.d.cuando.fechas.filter(f => f!==el.dataset.f); render(); };
A.cqGuardar = () => {
  const d = clone(CQ.d), c = d.cuando, no = t => toast(t); d.titulo = d.titulo.trim(); d.preguntas.forEach(q => q.q = q.q.trim());
  if (!d.titulo) return no('Escribe el nombre'); if (d.preguntas.some(q => !q.q)) return no('Hay una pregunta vacía'); if (d.preguntas.some(q => q.t==='opcion' && (q.ops||[]).length<2)) return no('Escribe al menos dos alternativas');
  if (c.t==='semana' ? !c.dias.length : !c.fechas.length) return no(c.t==='semana'?'Elige al menos un día':'Agrega al menos una fecha'); if (c.t==='semana' && c.hasta && c.hasta<c.desde) return no('Revisa las fechas'); if (d.para.t!=='todos' && !d.para.v.length) return no('Elige a quién va'); if (d.para.t==='posicion') d.para.v = zagaJunta(d.para.v);
  const limpia = ({id,t,q,max,min0,max0,ops}) => t==='escala'?{id,t,q,max:max===10?10:5,min0:min0||'',max0:max0||''}:t==='opcion'?{id,t,q,ops}:{id,t,q};
  d.preguntas = d.preguntas.map(limpia);
  // Una pregunta que cambió de sentido recibe un id nuevo, para no mezclar respuestas distintas.
  const antes = S.cuestionarios[CQ.id], viejas = [...(antes?.viejas||[])];
  if (antes) { for (const q of antes.preguntas) { const n = d.preguntas.find(x => x.id===q.id); if (!n) viejas.push(q); else if (JSON.stringify(n)!==JSON.stringify(limpia(q))) { viejas.push(q); n.id = qid(); } } }
  const id = CQ.id||uid(); put('cuestionarios',id,{...d,viejas,creado:antes?.creado||Date.now()}); CQ = null; App.ui.cq = id; toast('Guardado'); render();
};
A.cqBorrar = el => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Seguro? Se borran también las respuestas'; return; } const id = CQ.id; CQ = null; App.ui.cq = ''; del('cuestionarios',id); toast('Eliminado'); render(); };
