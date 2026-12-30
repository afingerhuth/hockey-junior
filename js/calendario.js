// Calendario: mes, semana y agenda; copiar, pegar y arrastrar; importar y exportar.
const CAL = { porta:null, pegando:false, sel:new Set(), dia:'', ultimo:'', sobre:{}, pila:[], borrar:new Map(), suelto:0 };
const PXH = 44;                                            // alto de una hora en la semana
const angosto = () => innerWidth<600, compacto = () => innerWidth<1100;    // compacto: importar y exportar van en ⋯
const lunesDe = f => addDays(f, -((day(f).getDay()+6)%7));
const foco = () => App.ui.calF || sesiones().find(s => !pasada(s) && s.fecha>=today())?.fecha || today();
const vistaCal = () => App.ui.calV || 'mes';
const minutos = h => +h.slice(0,2)*60 + +h.slice(3,5), aHora = m => pad(Math.floor(m/60))+':'+pad(m%60);
const corrido = (s,n) => { const d = {...s, fecha:addDays(s.fecha,n)}; delete d.id; if (s.hasta) d.hasta = addDays(s.hasta,n); return d; };
const enBarra = s => !s.hora || finDe(s)>s.fecha;          // de todo el día o de varios días: barra continua
const color = s => 't'+Math.max(0,TIPOS.indexOf(s.tipo));

/* ---------- Guardar, deshacer ---------- */
function avisarDeshacer(txt, fn){
  CAL.pila.push(fn); if (CAL.pila.length>30) CAL.pila.shift();
  let b = $('#deshacer'); if (!b) { b = document.createElement('div'); b.id = 'deshacer'; b.setAttribute('role','status'); document.body.append(b); }
  b.innerHTML = `<span>${esc(txt)}</span><button class="btn" data-a="calDeshacer">Deshacer</button>`; b.hidden = false;
  clearTimeout(CAL.barra); CAL.barra = setTimeout(() => b.hidden = true, 8000);
}
A.calDeshacer = () => { const f = CAL.pila.pop(); if (!f) return; f(); const b = $('#deshacer'); if (b) b.hidden = true; toast('Deshecho'); render(); };
// Muchas a la vez: en el servidor van en tandas.
async function guardarVarias(cambios){        // [[id, datos o null]]
  const c = {...S.sesiones}; for (const [id,d] of cambios) d ? c[id] = d : delete c[id];
  if (!App.srv) { for (const [id,d] of cambios) d ? put('sesiones',id,d) : del('sesiones',id); return; }
  S.sesiones = c;
  for (let k=0; k<cambios.length; k+=100) await App.srv.api('escribir',{ops:cambios.slice(k,k+100).map(([i,d]) => d ? {op:'poner',c:'sesiones',i,d} : {op:'borrar',c:'sesiones',i})});
  await App.srv.pedir();
}
// La asistencia de una actividad eliminada se borra un rato después: mientras tanto, deshacer la devuelve.
function borrarAsistencia(id){ clearTimeout(CAL.borrar.get(id)?.t); const ya = () => { CAL.borrar.delete(id); if (S.sesiones[id]) return; Object.keys(S.asistencia).filter(k => k===id || k.startsWith(id+'~')).forEach(k => del('asistencia',k)); }; CAL.borrar.set(id, {t:setTimeout(ya,12000), ya}); }
addEventListener('pagehide', () => CAL.borrar.forEach(x => x.ya()));
function eliminarAct(id){
  const antes = clone(S.sesiones[id]); del('sesiones',id); borrarAsistencia(id);
  setTimeout(() => avisarDeshacer(`Se eliminó «${antes.titulo}»`, () => { clearTimeout(CAL.borrar.get(id)?.t); CAL.borrar.delete(id); put('sesiones',id,antes); }), 0);
}
function mover(id, dias, mins=0){
  const s = S.sesiones[id]; if (!s || (!dias && !mins)) return;
  const antes = clone(s), d = corrido(s,dias);
  if (mins && s.hora) { const dur = s.fin ? minutos(s.fin)-minutos(s.hora) : 0, a = Math.max(0, Math.min(1439-Math.max(0,dur), minutos(s.hora)+mins)); d.hora = aHora(a); if (s.fin) d.fin = aHora(Math.min(1439, a+dur)); }
  put('sesiones',id,d); render(); avisarDeshacer(`Se movió «${d.titulo}» al ${fLong(d.fecha)}${mins&&d.hora?', '+d.hora:''}`, () => put('sesiones',id,antes));
}
function pegar(fechas){
  const p = CAL.porta; if (!p || !fechas.length) return;
  const nuevas = fechas.map(f => { const d = corrido(p, diffDays(p.fecha,f)); delete d.uid; const id = uid(); put('sesiones',id,d); return id; });
  render(); avisarDeshacer(nuevas.length===1?`«${p.titulo}» pegado el ${fLong(fechas[0])}`:`«${p.titulo}» pegado en ${nuevas.length} días`, () => nuevas.forEach(id => del('sesiones',id)));
}
function copiarAct(id){ const s = S.sesiones[id]; if (!s) return false; CAL.porta = {...clone(s)}; return true; }
A.calCopiar = el => { if (!copiarAct(el.dataset.id)) return; CAL.pegando = true; CAL.sel.clear(); closeDialog(); if (App.route==='calendario') render(); };
A.calDuplicar = el => { const s = S.sesiones[el.dataset.id]; if (!s) return; const d = clone(s), id = uid(); delete d.uid; put('sesiones',id,d); closeDialog(); render(); avisarDeshacer(`«${s.titulo}» duplicado. Arrástralo a otro día.`, () => del('sesiones',id)); };
A.calPegar = () => { const f = [...CAL.sel].sort(); CAL.pegando = false; CAL.sel.clear(); f.length ? pegar(f) : render(); };
A.calNoPegar = () => { CAL.pegando = false; CAL.sel.clear(); render(); };

/* ---------- Dibujo ---------- */
// Reparte en filas las actividades que caen en una semana, para que las de varios días se vean continuas.
function filasSem(lun, ss){
  const dom = addDays(lun,6), ocupada = [];
  return ss.filter(s => s.fecha<=dom && finDe(s)>=lun)
    .sort((a,b) => (enBarra(b)-enBarra(a)) || a.fecha.localeCompare(b.fecha) || finDe(b).localeCompare(finDe(a)) || (a.hora||'').localeCompare(b.hora||''))
    .map(s => { const c0 = Math.max(0,diffDays(lun,s.fecha)), c1 = Math.min(6,diffDays(lun,finDe(s))); let f = 0; while (ocupada[f]?.slice(c0,c1+1).some(Boolean)) f++; ocupada[f] ??= []; for (let c=c0; c<=c1; c++) ocupada[f][c] = true; return {s, c0, c1, f, antes:s.fecha<lun, sigue:finDe(s)>dom}; });
}
function barra(x, fila){
  const s = x.s, punto = !enBarra(s), t = punto ? (angosto() ? s.hora : `${s.hora} ${s.titulo}`) : s.titulo;
  return `<button class="ev ${color(s)} ${punto?'punto':''} ${x.antes?'izq':''} ${x.sigue?'der':''}" style="grid-column:${x.c0+1}/span ${x.c1-x.c0+1};grid-row:${fila}" data-a="calEv" data-ev="${esc(s.id)}" aria-label="${esc(`${s.titulo}, ${rangoF(s)}${s.hora?', '+horario(s):''}`)}"><span>${esc(t)}</span></button>`;
}
const marcaDia = f => `${f===today()?'today':''} ${CAL.sel.has(f)?'sel':''} ${angosto()&&!CAL.pegando&&CAL.dia===f?'elegido':''}`;
function vistaMes(ss){
  const f = foco(), mes = f.slice(0,7), ini = lunesDe(mes+'-01'), [y,m] = mes.split('-').map(Number), n = Math.ceil((diffDays(ini, iso(new Date(y,m,0)))+1)/7), max = angosto() ? 3 : 4;
  const semanas = Array.from({length:n}, (_,i) => { const lun = addDays(ini,7*i), fs = filasSem(lun,ss), mas = Array(7).fill(0); fs.filter(x => x.f>=max).forEach(x => { for (let c=x.c0; c<=x.c1; c++) mas[c]++; });
    return `<div class="sem mes" data-l="${lun}"><div class="dias">${Array.from({length:7},(_,c) => { const d = addDays(lun,c), hay = ss.filter(s => enDia(s,d)); return `<button class="dia ${d.slice(0,7)===mes?'':'off'} ${marcaDia(d)}" data-a="calDia" data-f="${d}" aria-label="${fLong(d)}${hay.length?': '+esc(hay.map(s => s.titulo).join(', ')):''}"><i>${+d.slice(8)}</i>${mas[c]?`<em>+${mas[c]}</em>`:''}</button>`; }).join('')}</div><div class="capa">${fs.filter(x => x.f<max).map(x => barra(x, x.f+2)).join('')}</div></div>`; });
  const sel = CAL.dia.slice(0,7)===mes ? CAL.dia : today().slice(0,7)===mes ? today() : '', del_ = sel ? ss.filter(s => enDia(s,sel)) : [];
  return `<div class="dow">${[1,2,3,4,5,6,0].map(d => `<span>${angosto()?DIA[d][0].toUpperCase():cap(DIA[d].slice(0,3))}</span>`).join('')}</div>${semanas.join('')}
    ${angosto()&&sel&&!CAL.pegando?`<h2>${cap(fLong(sel))}</h2>${del_.length?lista(del_):'<p class="meta">Sin actividades.</p>'}${ed('calendario')?`<button class="btn ghost" data-a="calNueva" data-f="${sel}">Agregar en este día</button>`:''}`:''}`;
}
function vistaSemana(ss){
  const lun = lunesDe(foco()), dias = Array.from({length:7},(_,i) => addDays(lun,i)), barras = filasSem(lun, ss.filter(enBarra));
  const cortas = ss.filter(s => !enBarra(s) && s.fecha>=lun && s.fecha<=dias[6]), fin = s => s.fin && s.fin>s.hora ? minutos(s.fin) : Math.min(1440, minutos(s.hora)+90);
  const h0 = Math.min(7, ...cortas.map(s => Math.floor(minutos(s.hora)/60))), h1 = Math.max(23, ...cortas.map(s => Math.ceil(fin(s)/60)));
  const columna = d => { const del_ = cortas.filter(s => s.fecha===d).sort((a,b) => a.hora.localeCompare(b.hora)), lados = [];
    const pos = del_.map(s => { let k = 0; while (lados[k]>minutos(s.hora)) k++; lados[k] = fin(s); return k; });
    return `<div class="col ${marcaDia(d)}" data-f="${d}" data-h="${h0}" data-a="calHueco">${del_.map((s,i) => `<button class="ev ${color(s)}" data-a="calEv" data-ev="${esc(s.id)}" style="top:${(minutos(s.hora)/60-h0)*PXH}px;height:${Math.max(22,(fin(s)-minutos(s.hora))/60*PXH-2)}px;left:${pos[i]/lados.length*100}%;width:${100/lados.length}%" aria-label="${esc(`${s.titulo}, ${fLong(d)}, ${horario(s)}`)}"><b>${esc(s.hora)}</b> <span>${esc(s.titulo)}</span></button>`).join('')}</div>`; };
  return `<div class="semana"><div class="shead"><span></span>${dias.map(d => `<button class="${marcaDia(d)}" data-a="calDia" data-f="${d}">${DIA[day(d).getDay()].slice(0,angosto()?1:3)} <b>${+d.slice(8)}</b></button>`).join('')}</div>
    <div class="todo"><span>todo el día</span><div class="sem" data-l="${lun}"><div class="dias">${dias.map(d => `<button class="dia ${marcaDia(d)}" data-a="calDia" data-f="${d}" aria-label="${fLong(d)}, todo el día"></button>`).join('')}</div><div class="capa">${barras.map(x => barra(x, x.f+1)).join('')}</div></div></div>
    <div class="horas" style="height:${(h1-h0)*PXH}px"><div class="nums">${Array.from({length:h1-h0},(_,i) => `<span>${h0+i}:00</span>`).join('')}</div>${dias.map(columna).join('')}</div></div>`;
}
const lista = ss => `<ul class="rows">${ss.map(s => `<li><button data-a="calEv" data-ev="${esc(s.id)}" data-lista="1"><span class="date"><b>${+s.fecha.slice(8)}</b>${DIA[day(s.fecha).getDay()].slice(0,3)}</span><span class="grow"><b>${esc(s.titulo)}</b><span class="meta">${esc([finDe(s)>s.fecha?cap(rangoF(s)):'',horario(s)||'Todo el día',s.lugar,s.gym&&'Gimnasio '+s.gym,s.nota].filter(Boolean).join(' · '))}</span></span><span class="tag ${color(s)}">${esc(s.tipo)}</span></button></li>`).join('')}</ul>`;
function titulo(){
  const f = foco(), d = day(f);
  if (vistaCal()!=='semana') return `${cap(MES[d.getMonth()])} ${d.getFullYear()}`;
  const a = day(lunesDe(f)), b = day(addDays(lunesDe(f),6));
  return a.getMonth()===b.getMonth() ? `${a.getDate()} a ${b.getDate()} ${MES[a.getMonth()]}` : `${a.getDate()} ${MES[a.getMonth()].slice(0,3)} a ${b.getDate()} ${MES[b.getMonth()].slice(0,3)}`;
}
VIEWS.calendario = () => {
  const ss = sesiones(), v = vistaCal(), edita = ed('calendario'), mes = foco().slice(0,7);
  if (!edita) { CAL.pegando = false; CAL.sel.clear(); }
  const delMes = ss.filter(s => s.fecha.slice(0,7)<=mes && finDe(s).slice(0,7)>=mes);
  const nueva = `<button class="btn" data-a="calNueva" aria-label="Agregar actividad">${angosto()?'+':'+ Actividad'}</button>`;
  const acciones = !edita ? '' : `<div class="row acc">${compacto()?`<button class="btn ghost" data-a="calMas" aria-label="Importar, exportar y repetir">⋯</button>`:btnForm('repetir','Repetir por semana','ghost')+btnForm('importCal','Importar','ghost')+btnForm('exportar','Exportar','ghost')}${nueva}</div>`;
  return `<div class="calhead">${CAL.pegando&&CAL.porta?`<div class="pegar"><span class="grow"><b>Copiado: ${esc(CAL.porta.titulo)}${CAL.porta.hora?' '+esc(CAL.porta.hora):''}</b><span>Toca los días donde pegarlo</span></span><button class="btn white" data-a="calNoPegar">Cancelar</button><button class="btn" data-a="calPegar" ${CAL.sel.size?'':'disabled'}>Pegar${CAL.sel.size?' en '+CAL.sel.size:''}</button></div>`:''}
    <div class="head"><h1>${titulo()}</h1><div class="row nav"><button class="ic" data-a="calIr" data-n="-1" aria-label="Anterior">${ICON.back}</button><button class="btn ghost" data-a="calHoy">Hoy</button><button class="ic flip" data-a="calIr" data-n="1" aria-label="Siguiente">${ICON.back}</button></div></div>
    <div class="row"><div class="seg">${[['mes','Mes'],['semana','Semana'],['agenda','Agenda']].map(([k,n]) => `<button class="${v===k?'on':''}" aria-pressed="${v===k}" data-a="calVista" data-v="${k}">${n}</button>`).join('')}</div><span class="grow"></span>${acciones}</div></div>
  <div class="cal ${v} ${CAL.pegando?'pegando':''}">${v==='mes'?vistaMes(ss):v==='semana'?vistaSemana(ss):delMes.length?lista(delMes):empty('No hay actividades este mes.')}</div>
  ${edita?'':'<button class="btn ghost" data-a="ics">Pasar al calendario del teléfono</button>'}`;
};

/* ---------- Tocar ---------- */
function irCal(n){
  const f = foco(); if (vistaCal()==='semana') App.ui.calF = addDays(f,7*n);
  else { const d = day(f); App.ui.calF = iso(new Date(d.getFullYear(), d.getMonth()+n, 1)); }
  render();
}
A.calIr = el => irCal(+el.dataset.n);
A.calHoy = () => { App.ui.calF = CAL.dia = today(); render(); };
A.calVista = el => { App.ui.calV = el.dataset.v; App.ui.calF = CAL.dia || foco(); render(); };
A.calNueva = el => openForm('sesion', null, {fecha:el.dataset.f || CAL.dia || (foco()<today()&&foco().slice(0,7)===today().slice(0,7)?today():foco())});
A.calMas = () => dialog(`<h2>Calendario</h2><div class="pick"><button data-a="form" data-k="repetir"><b>Repetir por semana</b><span>Crea los entrenamientos de varias semanas.</span></button><button data-a="form" data-k="importCal"><b>Importar</b><span>Archivo .ics, Excel o CSV.</span></button><button data-a="form" data-k="exportar"><b>Exportar</b><span>Para el teléfono, o en Excel.</span></button></div><div class="row end"><button class="btn ghost" data-a="close">Cerrar</button></div>`);
function tocarDia(f){
  if (Date.now()-CAL.suelto<400) return;
  if (CAL.pegando) { CAL.sel.has(f) ? CAL.sel.delete(f) : CAL.sel.add(f); return render(); }
  CAL.dia = f; const hay = sesiones().filter(s => enDia(s,f));
  if (angosto()) { if (f.slice(0,7)!==foco().slice(0,7)) App.ui.calF = f; render(); if (!hay.length && ed('calendario')) openForm('sesion', null, {fecha:f}); return; }
  render();
  if (ed('calendario')) openForm('sesion', null, {fecha:f}); else if (hay.length) dialog(`<h2>${cap(fLong(f))}</h2>${lista(hay)}<div class="row end"><button class="btn ghost" data-a="close">Cerrar</button></div>`);
}
A.calDia = el => tocarDia(el.dataset.f);
A.calHueco = (el,e) => {
  if (Date.now()-CAL.suelto<400) return; const f = el.dataset.f;
  if (CAL.pegando || !ed('calendario')) { if (CAL.pegando) tocarDia(f); return; }
  const m = Math.max(0, Math.min(1380, Math.floor((+el.dataset.h*60 + (e.clientY-el.getBoundingClientRect().top)/PXH*60)/30)*30));
  CAL.dia = f; openForm('sesion', null, {fecha:f, hora:aHora(m), fin:aHora(Math.min(1439,m+90))});
};
A.calEv = (el,e) => {
  if (Date.now()-CAL.suelto<400) return;
  const id = el.dataset.ev, sem = el.closest('.sem');
  // qué día se tocó dentro de una barra de varios días
  if (sem && e?.clientX) CAL.dia = addDays(sem.dataset.l, columnaDe(sem, e.clientX)); else if (el.closest('.col')) CAL.dia = el.closest('.col').dataset.f;
  if (sem && vistaCal()==='mes' && (angosto() || CAL.pegando) && e?.clientX) return tocarDia(CAL.dia);
  verAct(id);
};
function verAct(id){
  const s = S.sesiones[id]; if (!s) return; CAL.ultimo = id;
  const dias = ed('asistencia') ? diasLista([{id,...s}]) : [], dl = dias.find(x => x.fecha===CAL.dia) || dias.find(x => x.fecha===today()) || dias[0];
  dialog(`<h2><i class="punto ${color(s)}"></i>${esc(s.titulo)}</h2><p>${esc(cap(rangoF(s)))}${s.hora?', '+esc(horario(s)):' · todo el día'}</p>${[s.lugar, gimnasio(s), s.nota].filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('')}<p class="meta">${esc(s.tipo)}${soloArq(s)?' · solo arqueros':''}${conLista(s)?dias.length>1?` · se pasa lista cada día`:'':' · sin lista de asistencia'}</p>
    <div class="acciones">${dl?`<button class="btn" data-a="irLista" data-id="${esc(dl.id)}">Pasar lista${dias.length>1?', '+fShort(dl.fecha):''}</button>`:''}${ed('calendario')?`<button class="btn ghost" data-a="form" data-k="sesion" data-id="${esc(id)}">Editar</button><button class="btn ghost" data-a="calCopiar" data-id="${esc(id)}">Copiar</button><button class="btn ghost" data-a="calDuplicar" data-id="${esc(id)}">Duplicar</button>`:''}</div><div class="row end"><button class="btn ghost" data-a="close">Cerrar</button></div>`);
}
A.irLista = el => { closeDialog(); A.lista(el); };
// Desde Inicio: abre el calendario en ese día.
A.dia = el => { CAL.dia = App.ui.calF = el.dataset.f; const hay = sesiones().filter(s => enDia(s,el.dataset.f)); if (App.route!=='calendario') go('calendario'); else render(); if (hay.length===1) verAct(hay[0].id); };

/* ---------- Crear y editar ---------- */
FORMS.sesion = id => { const s = S.sesiones[id]; return {title:s?'Editar actividad':'Nueva actividad',
  fields:[{k:'titulo',label:'Nombre',req:1},{k:'tipo',label:'Tipo',type:'select',opts:TIPOS,half:1},{k:'todo',label:'Todo el día',type:'check',half:1},{k:'fecha',label:'Fecha',type:'date',req:1,half:1},{k:'hasta',label:'Termina el, si dura varios días',type:'date',half:1},{k:'hora',label:'Empieza',type:'time',half:1},{k:'fin',label:'Termina',type:'time',half:1},{k:'lugar',label:'Lugar',half:1},{k:'gym',label:'Gimnasio',ph:'17:00 a 18:00',half:1},{k:'para',label:'Para quién es la lista',type:'select',opts:[['todos','Todo el plantel'],['arqueros','Solo arqueros']]},{k:'nota',label:'Indicaciones para los jugadores',type:'textarea'}],
  values:s?{...s, todo:!s.hora, para:soloArq(s)?'arqueros':'todos'}:{titulo:'Entrenamiento',tipo:'Entrenamiento',fecha:today(),hasta:'',hora:'19:30',todo:false},
  save:v => {
    if (v.hasta && v.hasta<v.fecha) { toast('La fecha de término es anterior a la de inicio'); return false; }
    if (v.todo) v.hora = v.fin = ''; delete v.todo; if (v.hasta===v.fecha) v.hasta = '';
    if (v.hora && v.fin && !v.hasta && v.fin<=v.hora) { toast('La hora de término tiene que ser después de la de inicio'); return false; }
    const antes = s && clone(s), nid = id||uid(), d = {...(S.sesiones[id]||{}), ...v}; if (!d.hasta) delete d.hasta;
    put('sesiones', nid, d); CAL.dia = App.ui.calF = d.fecha;
    if (antes && antes.fecha!==d.fecha) setTimeout(() => avisarDeshacer(`Se movió «${d.titulo}» al ${fLong(d.fecha)}`, () => put('sesiones',nid,antes)), 0);
  },
  del:s && (() => eliminarAct(id))}; };
// "Todo el día" esconde las horas; elegir un tipo de varios días lo marca solo.
function ajustarForm(){ const t = $('#f-todo'); if (form?.kind!=='sesion' || !t) return; for (const k of ['hora','fin']) $('#f-'+k).closest('.field').hidden = t.checked; }
document.addEventListener('change', e => {
  if (form?.kind!=='sesion') return;
  if (e.target.id==='f-tipo') { const n = $('#f-titulo'); if (!n.value || TIPOS.includes(n.value)) n.value = e.target.value; if (!form.id && ['Torneo','Concentración','Viaje'].includes(e.target.value)) $('#f-todo').checked = true; }
  if (e.target.id==='f-titulo' && nombreArq(e.target.value)) $('#f-para').value = 'arqueros';
  ajustarForm();
});
new MutationObserver(ajustarForm).observe($('#dlg'), {childList:true});

/* ---------- Importar ---------- */
const COLUMNAS = ['ID','Nombre','Tipo','Fecha','Termina','Hora','Fin','Lugar','Gimnasio','Indicaciones','Para'], CAMPOS_AC = [null,'titulo','tipo','fecha','hasta','hora','fin','lugar','gym','nota','para'];
const tipoDe = t => { const n = norm(t); return /partido|amistoso/.test(n)?'Partido':/viaje|vuelo|traslado/.test(n)?'Viaje':/torneo|copa|sudamericano|panamericano|mundial|campeonato/.test(n)?'Torneo':/concentrac/.test(n)?'Concentración':/reunion|charla/.test(n)?'Reunión':/entren/.test(n)?'Entrenamiento':/fisic|gimnasio/.test(n)?'Físico':/test|evalua/.test(n)?'Evaluación':''; };
// CSV con comillas, como el que exporta la app o Excel.
function leerCSV(t){
  t = t.replace(/^\ufeff/,''); const sep = [';','\t',','].sort((a,b) => t.split('\n')[0].split(b).length - t.split('\n')[0].split(a).length)[0], out = []; let f = [], c = '', q = false;
  for (let i=0; i<t.length; i++) { const x = t[i];
    if (q) { if (x==='"') { if (t[i+1]==='"') { c += '"'; i++; } else q = false; } else c += x; }
    else if (x==='"' && !c) q = true; else if (x===sep) { f.push(c); c = ''; } else if (x==='\n') { f.push(c.replace(/\r$/,'')); out.push(f); f = []; c = ''; } else c += x; }
  if (c || f.length) { f.push(c.replace(/\r$/,'')); out.push(f); }
  return out.filter(r => r.some(x => x.trim()));
}
// La planilla que exporta la app.
function deColumnas(rows){
  const h = rows[0]?.map(norm) || [], en = COLUMNAS.map(c => h.indexOf(norm(c))); if (en[1]<0 || en[3]<0 || en[0]<0) return [];
  return rows.slice(1).map(r => { const x = {}; CAMPOS_AC.forEach((k,i) => { if (k && en[i]>=0) x[k] = String(r[en[i]]??'').trim().replace(/^'(?=[=+\-@])/,''); }); x.uid = String(r[en[0]]??'').trim();
    x.fecha = parseDate(x.fecha); x.hasta = x.hasta ? parseDate(x.hasta)||'' : ''; for (const k of ['hora','fin']) { const m = (x[k]||'').match(/^(\d{1,2}):(\d\d)/); x[k] = m ? pad(+m[1])+':'+m[2] : ''; }
    if (!TIPOS.includes(x.tipo)) delete x.tipo; const q = norm(x.para); if (/arquer|porter/.test(q)) x.para = 'arqueros'; else if (/^tod/.test(q)) x.para = 'todos'; else delete x.para; return x; }).filter(x => x.fecha && x.titulo);
}
// Filas sueltas: fecha, hora, lugar y nombre.
function deFilas(rows){
  return rows.flatMap(r => { const fi = r.findIndex(x => parseDate(x)); if (fi<0) return []; const fecha = parseDate(r[fi]), hi = r.findIndex((x,i) => i!==fi && /^\d{1,2}:\d{2}/.test(x)), h = hi>=0 && r[hi].match(/^(\d{1,2}):(\d{2})/), rest = r.filter((x,i) => i!==fi && i!==hi && x && !DIA.includes(norm(x).replace('miercoles','miércoles').replace('sabado','sábado')));
    const ti = rest.findIndex(x => /partido|amistoso|entren|fisic|test|evalua|torneo/.test(norm(x))), titulo = ti>=0?rest[ti]:rest[1]||'Entrenamiento';
    return [{fecha, hora:h?pad(h[1])+':'+h[2]:'', lugar:rest.find(x => x!==titulo)||'', titulo, tipo:tipoDe(titulo)||'Entrenamiento'}]; });
}
async function leerImport(v){
  const a = v.archivo;
  if (a && /\.ics$/i.test(a.name) || !a && v.txt.includes('BEGIN:VCALENDAR')) return ICS.parse(a ? await a.text() : v.txt);
  const rows = a ? /\.(csv|tsv|txt)$/i.test(a.name) ? leerCSV(await a.text()) : await readSheet(a, true) : leerCSV(v.txt);
  if (!rows.length) return [];
  const conHoja = a && !/\.(csv|tsv|txt)$/i.test(a.name) ? rows.slice(1) : rows;       // en Excel la primera fila es el nombre de la hoja
  const propias = deColumnas(conHoja); if (propias.length) return propias;
  const mens = calMensual(rows); if (mens.length) return mens.map(x => ({titulo:'Entrenamiento', tipo:'Entrenamiento', ...x, mensual:true}));
  return deFilas(rows);
}
// Dice qué pasaría con cada una: nueva, actualiza algo que ya está, o ya está igual. Así importar dos veces no duplica.
function comparar(evs){
  const ss = sesiones(), tomadas = new Set();
  return evs.sort((a,b) => (a.fecha+(a.hora||'')).localeCompare(b.fecha+(b.hora||''))).map(x => {
    const {uid:u, aviso, mensual, ...d} = x, propio = u?.match(/^([A-Za-z0-9_.~-]+)@hockey-junior$/)?.[1];
    const libre = s => !tomadas.has(s.id), mismo = s => s.fecha===d.fecha && (s.hora||'')===(d.hora||'');
    const y = ss.find(s => libre(s) && (propio ? s.id===propio : u && s.uid===u)) || ss.find(s => libre(s) && mismo(s) && (mensual || norm(s.titulo)===norm(d.titulo)));
    if (mensual && y) { delete d.titulo; delete d.tipo; }       // la planilla mensual no cambia el nombre que ya tiene
    if (y) tomadas.add(y.id);
    const cambia = y && Object.keys(d).some(k => k==='para' ? soloArq(y)!==soloArq({...y,...d}) : (y[k]||'')!==(d[k]||''));
    const nuevo = {...(y||{}), ...d}; delete nuevo.id; nuevo.titulo ||= 'Entrenamiento'; nuevo.tipo ||= tipoDe(nuevo.titulo)||'Otro'; if (u && !propio) nuevo.uid = u;
    for (const k of ['hasta','uid']) if (!nuevo[k]) delete nuevo[k];
    return {id:y?.id || propio || null, antes:y && S.sesiones[y.id], d:nuevo, estado:y ? cambia?'cambia':'igual' : 'nueva', aviso, va:(!y || cambia) && finDe(nuevo)>=addDays(today(),-31)};
  });
}
let porImportar = [];
function verImport(todas){
  const corte = addDays(today(),-31), viejas = porImportar.filter(x => finDe(x.d)<corte).length, ver_ = porImportar.map((x,i) => [x,i]).filter(([x]) => todas || finDe(x.d)>=corte);
  const n = porImportar.filter(x => x.va).length, cuenta = e => porImportar.filter(x => x.estado===e).length;
  dialog(`<h2>Revisa antes de importar</h2><p>${porImportar.length} en el archivo: ${cuenta('nueva')} nuevas, ${cuenta('cambia')} con cambios, ${cuenta('igual')} ya están.</p>
    <ul class="rows imp">${ver_.map(([x,i]) => `<li><label class="check"><input type="checkbox" data-imp="${i}" ${x.va?'checked':''} ${x.estado==='igual'?'disabled':''}><span><b>${esc(x.d.titulo)}</b><span class="meta">${esc([cap(rangoF(x.d)), horario(x.d)||'todo el día', x.d.lugar].filter(Boolean).join(' · '))}</span><span class="meta">${x.estado==='nueva'?'Nueva':x.estado==='cambia'?'Actualiza la que ya está':'Ya está'}${x.aviso?' · '+esc(x.aviso):''}</span></span></label><select data-imptipo="${i}" aria-label="Tipo de ${esc(x.d.titulo)}" ${x.estado==='igual'?'disabled':''}>${TIPOS.map(t => `<option ${x.d.tipo===t?'selected':''}>${t}</option>`).join('')}</select></li>`).join('')}</ul>
    ${viejas&&!todas?`<button class="btn ghost" data-a="impTodas">Ver también ${viejas} de hace más de un mes (hoy quedan fuera)</button>`:''}
    <div class="row end"><button class="btn ghost" data-a="close">Cancelar</button><button class="btn" id="impOk" data-a="impOk" ${n?'':'disabled'}>Importar ${n}</button></div>`);
}
const contarImp = () => { const n = porImportar.filter(x => x.va).length, b = $('#impOk'); if (b) { b.textContent = 'Importar '+n; b.disabled = !n; } };
document.addEventListener('change', e => { const {imp,imptipo} = e.target.dataset||{}; if (imp!=null) { porImportar[imp].va = e.target.checked; contarImp(); } if (imptipo!=null) porImportar[imptipo].d.tipo = e.target.value; });
A.impTodas = () => verImport(true);
A.impOk = async el => {
  el.disabled = true; const elegidas = porImportar.filter(x => x.va).map(x => ({...x, id:x.id||uid()}));
  try {
    await guardarVarias(elegidas.map(x => [x.id, x.d])); closeDialog(); CAL.dia = App.ui.calF = (elegidas.find(x => finDe(x.d)>=today())||elegidas[0]).d.fecha; go('calendario'); render();
    avisarDeshacer(elegidas.length===1?'1 actividad importada':`${elegidas.length} actividades importadas`, () => guardarVarias(elegidas.map(x => [x.id, x.antes||null])).then(render, e => toast(e.message)));
  } catch (e) { toast(e.message); el.disabled = false; }
};
FORMS.importCal = () => ({title:'Importar calendario', ok:'Revisar', fields:[{type:'note',label:'Archivo .ics (Google Calendar, Calendario del Mac u Outlook), Excel o CSV. También sirve el Excel mensual del cuerpo técnico. Antes de guardar verás lo que va a entrar.'},{k:'archivo',label:'Archivo',type:'file',accept:'.ics,.xlsx,.xls,.csv,.tsv,text/calendar'},{k:'txt',label:'O pega aquí las celdas copiadas',type:'textarea',rows:4,ph:'05-01-2027\t19:30\tCancha 1\tEntrenamiento'}], values:{},
  save:async v => {
    if (!v.archivo && !v.txt) { toast('Elige un archivo o pega las celdas'); return false; }
    let evs; try { evs = await leerImport(v); } catch { toast('No se pudo leer el archivo. Si es de Google, descomprime primero el .zip.'); return false; }
    if (!evs.length) { toast('No encontré actividades en el archivo'); return false; }
    porImportar = comparar(evs); form = null; verImport(false); return false;
  }});

/* ---------- Exportar ---------- */
const paraIcs = s => ({...s, uid:s.uid || s.id+'@hockey-junior', desc:[gimnasio(s), s.gym&&s.hora&&`Cancha de ${horario(s)}`, s.nota].filter(Boolean).join('. ')});
const filasExport = ss => [COLUMNAS, ...ss.map(s => [s.uid||s.id+'@hockey-junior', s.titulo, s.tipo, s.fecha, s.hasta||'', s.hora||'', s.fin||'', s.lugar||'', s.gym||'', s.nota||'', soloArq(s)?'Arqueros':'Todos'])];
FORMS.exportar = () => ({title:'Exportar calendario', ok:'Exportar', fields:[{k:'desde',label:'Desde',type:'date',req:1,half:1},{k:'hasta',label:'Hasta',type:'date',req:1,half:1},{k:'formato',label:'Formato',type:'select',opts:[['ics','Calendario (.ics), para el teléfono o el computador'],['xlsx','Excel'],['csv','CSV']]}], values:{desde:today(), hasta:addDays(today(),365), formato:'ics'},
  save:async v => {
    const ss = sesiones().filter(s => finDe(s)>=v.desde && s.fecha<=v.hasta); if (!ss.length) { toast('No hay actividades en esas fechas'); return false; }
    const nombre = `calendario-${v.desde}-a-${v.hasta}`;
    if (v.formato==='ics') await saveFile(nombre+'.ics', ICS.escribir(ss.map(paraIcs)));
    else if (v.formato==='csv') await saveFile(nombre+'.csv', csv(filasExport(ss)));
    else try { await cargarXLSX(); const h = XLSX.utils.aoa_to_sheet(filasExport(ss)), l = XLSX.utils.book_new(); h['!cols'] = COLUMNAS.map((_,i) => ({wch:i===0?24:16})); XLSX.utils.book_append_sheet(l,h,'Calendario'); await saveFile(nombre+'.xlsx', new Blob([XLSX.write(l,{type:'array',bookType:'xlsx'})])); }
    catch { toast('No se pudo preparar el Excel. Usa CSV.'); return false; }
    return `${ss.length} actividades exportadas`;
  }});
A.ics = () => { const f = sesiones().filter(s => finDe(s)>=today()); if (!f.length) return toast('No hay actividades futuras'); saveFile('calendario-junior.ics', ICS.escribir(f.map(paraIcs))); };

/* ---------- Arrastrar, deslizar y teclado ---------- */
const columnaDe = (el,x) => { const r = el.getBoundingClientRect(); return Math.max(0, Math.min(6, Math.floor((x-r.left)/(r.width/7)))); };
function lugarEn(x,y){
  const el = document.elementFromPoint(x,y), sem = el?.closest('.cal .sem'), col = el?.closest('.cal .col');
  if (sem) return {f:addDays(sem.dataset.l, columnaDe(sem,x)), el:sem.querySelectorAll('.dia')[columnaDe(sem,x)]};
  if (col) return {f:col.dataset.f, min:+col.dataset.h*60 + (y-col.getBoundingClientRect().top)/PXH*60, el:col};
  return null;
}
let arr = null;
const marcar = el => { if (arr.sobre!==el) { arr.sobre?.classList.remove('destino'); (arr.sobre = el)?.classList.add('destino'); } };
function empezar(boton, x, y){ arr = {id:boton.dataset.ev, boton, x, y, activo:false, origen:lugarEn(x,y)}; }
function activar(){
  if (!arr?.origen) return; arr.activo = window.arrastrando = true; navigator.vibrate?.(15);
  const g = document.createElement('div'); g.className = 'fantasma'; g.textContent = S.sesiones[arr.id]?.titulo||''; document.body.append(g); arr.g = g; arr.boton.classList.add('llevando'); seguir(arr.x, arr.y);
}
function seguir(x,y){
  arr.g.style.transform = `translate(${x+12}px,${y-44}px)`; marcar(lugarEn(x,y)?.el);
  const v = $('#view'), r = v.getBoundingClientRect(); if (y>r.bottom-60) v.scrollTop += 12; else if (y<r.top+60) v.scrollTop -= 12;
}
function soltar(x,y){
  const a = arr; arr = null; window.arrastrando = false; if (!a) return; clearTimeout(a.t); if (!a.activo) return;
  a.g.remove(); a.boton.classList.remove('llevando'); a.sobre?.classList.remove('destino'); CAL.suelto = Date.now();
  const d = x!=null && lugarEn(x,y); if (!d) return render();
  const s = S.sesiones[a.id], mins = d.min!=null && a.origen.min!=null && s?.hora && !enBarra(s) ? Math.round((d.min-a.origen.min)/15)*15 : 0;
  mover(a.id, diffDays(a.origen.f, d.f), mins);
}
const delCal = e => App.route==='calendario' && !CAL.pegando && ed('calendario') && e.target.closest?.('.cal [data-ev]:not([data-lista])');
addEventListener('pointerdown', e => { if (e.pointerType!=='mouse' || e.button) return; const b = delCal(e); if (b) empezar(b, e.clientX, e.clientY); });
addEventListener('pointermove', e => {
  if (e.pointerType!=='mouse') return;
  if (App.route==='calendario') CAL.sobre = {f:lugarEn(e.clientX,e.clientY)?.f, ev:e.target.closest?.('.cal [data-ev]')?.dataset.ev};
  if (!arr) return; if (!arr.activo && Math.hypot(e.clientX-arr.x, e.clientY-arr.y)>5) activar(); if (arr?.activo) seguir(e.clientX, e.clientY);
});
addEventListener('pointerup', e => { if (e.pointerType==='mouse' && arr) soltar(e.clientX, e.clientY); });
// Con el dedo: mantener apretado toma la actividad; antes de eso la pantalla se desliza normal.
let dedo = null;
addEventListener('touchstart', e => {
  if (arr) soltar(); const t = e.touches[0];
  dedo = e.touches.length===1 && App.route==='calendario' && e.target.closest?.('.cal') && !$('#dlg').open ? {x:t.clientX, y:t.clientY} : null;
  const b = e.touches.length===1 && delCal(e); if (b) { empezar(b, t.clientX, t.clientY); arr.t = setTimeout(activar, 380); }
}, {passive:true});
addEventListener('touchmove', e => {
  if (!arr) return; const t = e.touches[0];
  if (arr.activo) { e.preventDefault(); seguir(t.clientX, t.clientY); } else if (Math.hypot(t.clientX-arr.x, t.clientY-arr.y)>8) { clearTimeout(arr.t); arr = null; }
}, {passive:false});
addEventListener('touchend', e => {
  const t = e.changedTouches[0], tomado = arr?.activo;
  if (arr) { if (tomado) { e.preventDefault(); const quieto = Math.hypot(t.clientX-arr.x, t.clientY-arr.y)<8, id = arr.id; soltar(quieto?null:t.clientX, t.clientY); if (quieto) verAct(id); } else soltar(); }
  if (dedo && !tomado) { const dx = t.clientX-dedo.x, dy = t.clientY-dedo.y; if (Math.abs(dx)>60 && Math.abs(dx)>Math.abs(dy)*1.5) { CAL.suelto = Date.now(); irCal(dx<0?1:-1); } }
  dedo = null;
}, {passive:false});
addEventListener('touchcancel', () => { if (arr) soltar(); dedo = null; });
addEventListener('contextmenu', e => { if (e.target.closest?.('.cal [data-ev]')) e.preventDefault(); });
addEventListener('keydown', e => {
  if (App.route!=='calendario' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || form) return;
  const k = e.key.toLowerCase(), cmd = e.metaKey||e.ctrlKey, abierto = $('#dlg').open;
  if (cmd && k==='c' && ed('calendario') && !String(getSelection())) { const id = abierto ? CAL.ultimo : CAL.sobre.ev||CAL.ultimo; if (copiarAct(id)) { e.preventDefault(); toast('Copiado. Pon el cursor en un día y pega.'); } }
  else if (cmd && k==='v' && CAL.porta && ed('calendario')) { const f = CAL.sobre.f||CAL.dia; if (f) { e.preventDefault(); if (abierto) closeDialog(); pegar([f]); } }
  else if (cmd && k==='z' && !e.shiftKey && CAL.pila.length) { e.preventDefault(); A.calDeshacer(); }
  else if (!cmd && !abierto && (e.key==='ArrowLeft'||e.key==='ArrowRight')) irCal(e.key==='ArrowLeft'?-1:1);
  else if (e.key==='Escape' && CAL.pegando) A.calNoPegar();
});
const ancho = () => `${angosto()} ${compacto()}`;
let eraAncho = ancho(); addEventListener('resize', () => { if (ancho()!==eraAncho) { eraAncho = ancho(); if (App.route==='calendario') render(); } });
addEventListener('hashchange', () => { if (location.hash!=='#calendario') { CAL.pegando = false; CAL.sel.clear(); const b = $('#deshacer'); if (b) b.hidden = true; } });
