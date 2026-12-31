// Inicio y perfil del jugador, aviso de lesión y texto de privacidad. La base manda a cada jugador solo lo suyo (SQL de la Parte 1).
const YO = {hoy:'', desde:0, vistos:{}, tocan:[], resp:[], listo:false};
const vistaPrevia = () => App.canStaff;                       // alguien del cuerpo técnico mirando la app como jugador
const miPerfil = () => vistaPrevia() ? perfilesDe(me())[0]||{} : S.perfiles[App.uid]||{};
async function cargarYo(){
  if (App.srv?.rol!=='jugador' || !parte1()) return; let r; try { r = await App.srv.api('mi_inicio',{}); } catch { return; }
  const n = {hoy:r.hoy, desde:r.desde, vistos:Object.fromEntries(r.vistos.map(([c,i,t]) => [c+'/'+i,t])), tocan:r.tocan, resp:r.respuestas, listo:true};
  if (JSON.stringify(n)!==JSON.stringify(YO)) { Object.assign(YO,n); if (started) refresh(); }
}
{ // apenas la base responde, y después cada minuto
  let clave = ''; setInterval(() => { if (!started || document.hidden) return; const k = parte1()+'|'+Object.keys(S.cuestionarios).length; if (k!==clave) { clave = k; cargarYo(); } }, 400);
  setInterval(() => { if (started && !document.hidden) cargarYo(); }, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden && started) cargarYo(); });
}

/* ---------- Nuevo para ti: videos y pizarras sin abrir ---------- */
const VISTOS = 'junior-vistos';                                // respaldo en el aparato, si la base aún no lo guarda
const abierto = (c,x) => (YO.vistos[c+'/'+x.id] || store.get(VISTOS)?.[c+'/'+x.id] || 0) >= (x.creado||0);
function sinAbrir(){ const d = YO.desde || Date.now()-30*864e5;
  return [['videos','videos'],['pizarras','pizarra']].filter(([,s]) => ve(s)).flatMap(([c,s]) => list(c).filter(x => (c==='videos'||x.publicada) && (x.creado||0)>=d && !abierto(c,x)).map(x => ({c,s,...x}))).sort((a,b) => b.creado-a.creado); }
function marcarVisto(c,i){
  if (!i || App.srv?.rol!=='jugador' || !S[c][i]) return; const t = Math.max(Date.now(), S[c][i].creado||0);
  YO.vistos[c+'/'+i] = t; store.set(VISTOS,{...store.get(VISTOS),[c+'/'+i]:t}); if (parte1()) App.srv.api('marcar_visto',{c,i}).catch(() => {});
}
{ const v = A.verVideo, p = A.verPizarra;
  A.verVideo = (el,e) => { v(el,e); marcarVisto('videos',el.dataset.id); if (App.route==='inicio') render(); };
  A.verPizarra = el => { marcarVisto('pizarras',el.dataset.id); p(el); }; }

/* ---------- Inicio del jugador ---------- */
const cuando = f => { const n = diffDays(today(),f); return n===0?'Hoy':n===1?'Mañana':cap(fLong(f)); };
const faltanDatos = () => { const x = miPerfil(), p = S.jugadores[me()]||{}; return (ve('datos')?DATOS.filter(([k]) => !x[k]).length:0) + (x.numero||p.numero?0:1) + (x.posicion||p.posicion?0:1); };
const filaIni = (icono, titulo, meta, at) => `<li><button ${at}>${ICON[icono]}<span class="grow"><b>${esc(titulo)}</b><span class="meta">${esc(meta)}</span></span></button></li>`;
function inicioJugador(){
  const T = today(), ss = sesiones(), next = ss.find(s => !pasada(s)), hoy = ss.filter(s => enDia(s,T) && s.id!==next?.id), luego = next && next.fecha<=T && ss.find(s => s.fecha>T), otras = [...hoy,...(luego?[luego]:[])];
  const hero = `<section class="hero"><svg class="pitch" viewBox="0 0 400 240" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><path d="M400 20H60v200h340M230 20v200M400 44a76 76 0 000 152"/><path class="dash" d="M400 18a102 102 0 000 204"/></svg><div><img class="hlogo" src="${LOGO_H}" alt="Chile Hockey">
    ${next?`<p>${next.fecha<=T?'Hoy':'Próxima actividad: '+(diffDays(T,next.fecha)===1?'mañana':`en ${diffDays(T,next.fecha)} días`)}</p><h1>${esc(next.titulo)}</h1><p class="big">${cap(rangoF(next))}${next.hora?`, ${esc(horario(next))}`:''}</p><p>${esc([next.lugar,gimnasio(next),next.nota].filter(Boolean).join('. '))}</p>`:'<h1>Sin actividades próximas</h1><p>Aquí verás el próximo entrenamiento.</p>'}
    ${ve('calendario')?'<div class="row"><button class="btn white" data-a="go" data-r="calendario">Ver calendario</button></div>':''}</div></section>`;
  if (!me()) return hero+`<div class="band"><b>${App.srv?'Elige un jugador':'¿Quién eres?'}</b><span>${App.srv?'Así ves la app como la ve esa persona.':'Elige tu nombre para ver tu información.'}</span><button class="btn" data-a="form" data-k="yo">Elegir nombre</button></div>`;
  const falta = faltanDatos(), pend = [...porContestar().map(q => filaIni('cuestionarios',q.titulo,'Contéstalo hoy, toma menos de un minuto',`data-a="cqAbrir" data-id="${esc(q.id)}"`)), ...(falta&&App.puede&&(YO.listo||!parte1()||vistaPrevia())?[filaIni('perfil','Completa tu perfil',falta===1?'Falta 1 dato':`Faltan ${falta} datos`,'data-a="go" data-r="perfil"')]:[])], nv = sinAbrir();
  return hero+`${otras.length?`<ul class="rows">${otras.map(s => `<li><button data-a="dia" data-f="${s.fecha}"><span class="date"><b>${+s.fecha.slice(8)}</b>${DIA[day(s.fecha).getDay()].slice(0,3)}</span><span class="grow"><b>${esc(s.titulo)}</b><span class="meta">${esc([cuando(s.fecha<=T?T:s.fecha),horario(s),s.lugar].filter(Boolean).join(' · '))}</span></span></button></li>`).join('')}</ul>`:''}
  ${pend.length?`<h2>Pendientes</h2><ul class="rows feed">${pend.join('')}</ul>`:''}
  ${nv.length?`<h2>Nuevo para ti</h2><ul class="rows feed">${nv.map(x => filaIni(x.s, x.c==='videos'?x.titulo:x.nombre, `${x.c==='videos'?'Video':'Pizarra'} · ${ago(x.creado)}`, x.c==='videos'?`data-a="verVideo" data-y="${ytId(x.url)||''}" data-id="${esc(x.id)}"`:`data-a="verPizarra" data-id="${esc(x.id)}"`)).join('')}</ul>`:''}
  ${pend.length||nv.length?'':empty('Estás al día. Aquí aparecerán tus pendientes y lo nuevo que se publique.')}`;
}

/* ---------- Mi perfil ---------- */
// La base acepta que un jugador proponga Lateral o Central solo con el SQL de los puestos. Sin él propone "Defensa" y el cuerpo técnico elige.
const cinco = () => !App.srv || !!S.config.puestos?.cinco;
const miPos = (x,p) => x.posicion==='Defensa' && ZAGA.includes(p.posicion) ? p.posicion : x.posicion||p.posicion||'';
const optsMias = v => cinco() ? optsPos(v) : [['','Sin definir'],['Portero','Arquero'],['Defensa','Defensa (lateral o central)'],'Volante','Delantero'];
FORMS.perfil = () => { const id = me(), p = S.jugadores[id]||{}, x = miPerfil(), pos = miPos(x,p); return {title:'Mis datos', fields:[{k:'numero',label:'Número de camiseta',type:'number',min:1,half:1},{k:'posicion',label:'Posición',type:'select',opts:optsMias(pos),half:1},...(ve('datos')?CAMPOS:[])], values:{numero:p.numero,...x,posicion:!cinco()&&ZAGA.includes(pos)?'Defensa':pos},
  save:v => { if (vistaPrevia()) return 'Vista previa: no se guardó nada'; if (!App.puede) { toast('Tu acceso es solo para mirar'); return false; } if (!revisarRut(v)) return false; put('perfiles',App.uid,{...(x.lesion&&x.jugador===id?{lesion:x.lesion}:{}),...v,jugador:id,actualizado:Date.now()}); }}; };
const misLesiones = () => list('lesiones').filter(l => l.jugador===me()).map(conJugador).sort((a,b) => String(b.fecha||'').localeCompare(a.fecha||''));
const barraKine = (h,t) => h||t ? `<div class="kine"><div class="pbar"><i style="width:${t?Math.min(100,h/t*100):0}%"></i></div><span>${t?`${h} de ${t} sesiones de kine, faltan ${Math.max(0,t-h)}`:`${h} sesiones de kine hechas`}</span></div>` : '';
const dd = (t,v) => v?`<div><dt>${t}</dt><dd>${esc(v)}</dd></div>`:'';
function seccionLesion(){
  if (!parte1()) { const d = S.disponibilidad[me()]; return d?`<h2>Mi lesión</h2><p><span class="tag red">${esc(d.estado)}</span> ${d.vuelta?`Vuelta estimada: ${fShort(d.vuelta)}`:'Vuelta por definir'}</p>`:''; }
  const l = misLesiones(), act = l.filter(x => x.estado!=='Alta'), old = l.filter(x => x.estado==='Alta'), aviso = act.find(x => x.porConfirmar);
  return `<h2>Mi salud</h2>${act.length?act.map(x => `<article class="card inj"><div class="head"><h3>${x.zona==='Enfermedad'?'Enfermedad':x.zona&&x.zona!=='Por definir'?'Lesión: '+esc(x.zona.toLowerCase()):'Lesión'}</h3>${x.porConfirmar?'<span class="tag pend">Por confirmar</span>':''}<span class="tag red">${esc(x.estado)}</span></div>
    <dl class="datos">${dd('Detalle',x.detalle)}${dd('Desde',x.fecha?cap(fShort(x.fecha)):'Por definir')}${dd('Vuelta estimada',x.vuelta?cap(fShort(x.vuelta)):'Por definir')}</dl>${barraKine(x.kineHechas||0,x.kineTotal||0)}
    ${x.porConfirmar?'<p class="meta">El cuerpo técnico ya lo ve. Lo va a confirmar o corregir.</p>':x.delJugador?'<p class="meta">Lo que anotaste está por confirmar.</p>':''}
    ${App.puede?`<div class="row">${x.porConfirmar?btnForm('aviso','Corregir mi aviso','white',x.id):`<button class="btn" data-a="miKine" data-id="${esc(x.id)}">Sumar sesión de kine</button>${btnForm('miLesion','Editar fechas y kine','white',x.id)}`}</div>`:''}</article>`).join(''):'<p>Estás disponible.</p>'}
  ${!aviso&&App.puede?`<div class="row">${btnForm('aviso','Avisar lesión o enfermedad',act.length?'ghost':'')}</div>`:''}
  ${old.length?`<ul class="rows">${old.map(x => `<li><span class="grow"><b>${esc(x.detalle||x.zona||'Lesión')}</b><span class="meta">${x.fecha?cap(fShort(x.fecha)):'Sin fecha'}${x.alta?` · alta el ${fShort(x.alta)}`:''}</span></span><span class="tag">Alta</span></li>`).join('')}</ul>`:''}`;
}
FORMS.aviso = id => { const l = id && S.lesiones[id]; return {title:l?'Corregir mi aviso':'Avisar lesión o enfermedad', ok:'Avisar', fields:[{k:'tipo',label:'Qué es',type:'select',opts:['Lesión','Enfermedad'],half:1},{k:'fecha',label:'Desde cuándo',type:'date',req:1,half:1},{k:'detalle',label:'Qué te pasa',type:'textarea',rows:4,req:1,ph:'Ej.: me doblé el tobillo derecho en el entrenamiento'},{k:'vuelta',label:'Fecha estimada de vuelta, si la sabes',type:'date'},{type:'note',label:'Quedas como "No disponible" de inmediato. Lo ve solo el cuerpo técnico con permiso, que lo confirma o corrige.'}],
  values:l?{tipo:l.zona==='Enfermedad'?'Enfermedad':'Lesión',fecha:l.fecha,detalle:l.detalle,vuelta:l.vuelta}:{tipo:'Lesión',fecha:today()},
  save:async v => { if (vistaPrevia()) return 'Vista previa: no se guardó nada'; if (v.fecha>today()) { toast('La fecha no puede ser futura'); return false; } if (v.vuelta && v.vuelta<today()) { toast('La vuelta no puede ser antes de hoy'); return false; }
    try { await App.srv.api('avisar_lesion',v); await App.srv.pedir(); return 'Aviso enviado al cuerpo técnico'; } catch (e) { toast(e.code==='unavailable'?'No se envió. Revisa tu conexión y vuelve a intentar.':e.message); return false; } }}; };
const guardarMia = (id,v) => patch('perfiles',App.uid,{jugador:me(),actualizado:Date.now(),lesion:{...v,les:id,actualizado:Date.now()}});
FORMS.miLesion = id => { const l = conJugador({...S.lesiones[id],id}); return {title:'Mi lesión', fields:[{k:'fecha',label:'Cuándo me lesioné',type:'date',half:1},{k:'vuelta',label:'Fecha estimada de vuelta',type:'date',half:1},{k:'kineTotal',label:'Sesiones de kine indicadas',type:'number',half:1},{k:'kineHechas',label:'Sesiones hechas',type:'number',half:1}], values:l,
  save:v => { if (vistaPrevia()) return 'Vista previa: no se guardó nada'; if (v.fecha && v.fecha>today()) { toast('La fecha de la lesión no puede ser futura'); return false; } if (v.fecha && v.vuelta && v.vuelta<v.fecha) { toast('La vuelta no puede ser antes de la lesión'); return false; } guardarMia(id,v); }}; };
A.miKine = el => { if (vistaPrevia()) return toast('Vista previa: no se guardó nada'); const id = el.dataset.id, l = conJugador({...S.lesiones[id],id}); guardarMia(id,{...Object.fromEntries(LES.map(k => [k,l[k]??null])), kineHechas:(l.kineHechas||0)+1}); render(); };

function seccionAsistencia(){
  if (!parte1() || !ve('asistencia')) return ''; const id = me(), mes = today().slice(0,7), ss = diasLista(sesiones()).filter(s => S.asistencia[s.id]?.marcas?.[id]).reverse(), a = ratio(ss.filter(s => s.fecha.startsWith(mes)),id), t = ratio(ss,id), todo = App.ui.asTodo==='1', ver = todo?ss:ss.slice(0,6);
  if (!ss.length) return '<h2>Mi asistencia</h2><p>Aún no hay asistencia registrada.</p>';
  return `<h2>Mi asistencia</h2><div class="kpis"><div><b>${a==null?'Sin lista':a+' %'}</b><span>${cap(MES[+mes.slice(5)-1])}</span></div><div><b>${t} %</b><span>Total</span></div><div><b>${ss.filter(s => 'PT'.includes(S.asistencia[s.id].marcas[id])).length} de ${ss.length}</b><span>Actividades a las que fuiste</span></div></div>
  <ul class="rows">${ver.map(s => { const m = S.asistencia[s.id].marcas[id]; return `<li><span class="grow"><b>${cap(fLong(s.fecha))}</b><span class="meta">${esc(s.titulo)}</span></span><span class="marca">${MARK[m]||''}</span><i class="mk ${m}" aria-hidden="true">${m}</i></li>`; }).join('')}</ul>${ss.length>6?`<button class="btn ghost" data-a="set" data-k="asTodo" data-v="${todo?'':1}">${todo?'Ver menos':`Ver las ${ss.length} fechas`}</button>`:''}`;
}

// Cada test con sus resultados en el tiempo. El promedio llega calculado desde la base, sin nombres.
const promedio = (e,i) => { if (e.prom) return e.prom[i]; const c = Object.values(e.filas||{}).map(f => f?.[i]).filter(num); return c.length>=5 ? c.reduce((a,b) => a+b,0)/c.length : null; };
function linea(ps){
  const v = ps.map(p => p.v), a = Math.min(...v), b = Math.max(...v), W = 220, H = 56, x = i => 8+i*(W-16)/(ps.length-1), y = n => b===a ? H/2 : H-9-(n-a)/(b-a)*(H-18);
  return `<svg class="linea" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución: ${ps.map(p => `${fShort(p.f)}, ${dec(p.v)}`).join('; ')}"><path d="M${ps.map((p,i) => `${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join('L')}"/>${ps.map((p,i) => `<g><title>${fShort(p.f)}: ${dec(p.v)}</title><circle class="toca" cx="${x(i)}" cy="${y(p.v)}" r="14"/><circle cx="${x(i)}" cy="${y(p.v)}" r="4.500"/></g>`).join('')}</svg>`;
}
function seccionEvaluaciones(){
  if (!ve('evaluaciones')) return ''; const id = me(), t = new Map();
  for (const e of list('evaluaciones').sort((a,b) => String(a.fecha).localeCompare(b.fecha))) (e.tests||[]).forEach((x,i) => { const v = e.filas?.[id]?.[i]; if (!num(v)) return; const k = norm(x.n); if (!t.has(k)) t.set(k,[]); t.get(k).push({n:x.n, menor:x.menor, f:e.fecha, v, p:promedio(e,i)}); });
  if (!t.size) return '<h2>Mis evaluaciones físicas</h2><p>Aún no tienes resultados.</p>';
  return `<h2>Mis evaluaciones físicas</h2><div class="evs">${[...t.values()].map(ps => { const u = ps.at(-1), a = ps.at(-2), d = a && +(u.v-a.v).toFixed(2), mejor = d && (u.menor ? d<0 : d>0);
    return `<div class="ev"><h3>${esc(u.n)}</h3><b class="v">${dec(u.v)}</b><p class="meta">${cap(fShort(u.f))}${num(u.p)?` · promedio del equipo ${dec(u.p)}`:''}</p>${a?`<p class="camb">${d===0?'Igual que la vez anterior':`${mejor?'Mejoraste':'Bajaste'} ${dec(Math.abs(d))} desde el ${fShort(a.f)}`}</p>${linea(ps)}<p class="meta">${ps.map(p => `${fShort(p.f)}: ${dec(p.v)}`).join(' · ')}</p>`:''}</div>`; }).join('')}</div>${[...t.values()].some(ps => ps.at(-1).menor)?'<p class="hint">En los test de tiempo, menos es mejor.</p>':''}`;
}
VIEWS.perfil = () => { const id = me(), p = S.jugadores[id], x = miPerfil(); if (!p) return `<h1>Mi perfil</h1>${empty('Primero elige tu nombre de la lista.', btnForm('yo','Elegir mi nombre'))}`;
  const n = x.numero||p.numero, q = verPos(miPos(x,p)), hay = DATOS.some(([k]) => x[k]);
  return `<h1>${esc(p.nombre)}</h1><div class="kpis"><div><b>${n?esc(n):'Sin número'}</b><span>Camiseta</span></div><div><b>${esc(q||'Sin definir')}</b><span>Posición</span></div><div><b>${esc(p.anio||'Sin año')}</b><span>Año de nacimiento</span></div></div>
  ${propuesta(id)?'<div class="band"><b>Camiseta o posición por confirmar</b><span>El cuerpo técnico revisa el cambio antes de pasarlo al plantel.</span></div>':''}
  ${ve('lesiones')?seccionLesion():''}${seccionAsistencia()}${seccionEvaluaciones()}
  <h2>Mis datos</h2>${!ve('datos')?'':hay?dlDatos(x):`<p>${App.puede?'Aún no completas tus datos.':'Tu acceso es solo para mirar, así que no puedes guardar datos aquí. Entrégaselos al cuerpo técnico.'}</p>`}${App.puede?`<div class="row">${btnForm('perfil',hay?'Editar mis datos':'Completar mis datos',hay?'ghost':'')}</div>`:''}${ve('datos')?`<p class="hint">Estos datos los ven solo tú y ${App.srv?'quienes tienen permiso':'el cuerpo técnico'}.</p>`:''}`; };

/* ---------- Avisos por confirmar, para quien edita lesiones ---------- */
function avisosPorConfirmar(){ const l = ed('lesiones') ? list('lesiones').filter(x => x.porConfirmar && x.estado!=='Alta' && S.jugadores[x.jugador]).sort((a,b) => (b.actualizado||0)-(a.actualizado||0)) : [];
  return l.length ? `<h2>Avisos por confirmar</h2><ul class="rows feed">${l.map(x => filaIni('lesionados',`${pname(x.jugador)}: ${x.zona==='Enfermedad'?'enfermedad':'lesión'}`,`${String(x.detalle||'').slice(0,90)} · ${ago(x.actualizado||x.creado)}`,'data-a="go" data-r="lesionados"')).join('')}</ul>` : ''; }
A.confAviso = el => { const id = el.dataset.id; patch('lesiones',id,{porConfirmar:false,actualizado:Date.now()}); syncDisp(S.lesiones[id].jugador); toast('Aviso confirmado'); render(); };
A.descAviso = el => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Seguro? Descartar'; return; } const id = el.dataset.id, j = S.lesiones[id].jugador; del('lesiones',id); syncDisp(j); toast('Aviso descartado'); render(); };

/* ---------- Privacidad: se acepta una vez por cuenta ---------- */
function pedirPrivacidad(){
  if (App.srv?.privacidad!==0) return false;
  dialog(`<h2>Cómo se usan tus datos</h2><p>Hay cosas nuevas en la app y este texto cambió. Léelo antes de seguir.</p><div class="priv">${PRIVACIDAD}</div><label class="check"><input type="checkbox" id="privok"> <span>Leí cómo se usan mis datos y estoy de acuerdo. Si soy menor de edad, mi madre, padre o apoderado también lo leyó y está de acuerdo.</span></label><div class="row end"><button class="btn ghost" data-a="salir">Cerrar sesión</button><button class="btn" data-a="privOk">Aceptar</button></div>`,'priva');
  form = {fijo:true, def:{fields:[]}}; return true;
}
A.privOk = async el => { const c = $('#privok').closest('label'); if (!$('#privok').checked) { c.classList.add('falta'); c.scrollIntoView({block:'center'}); return; } el.disabled = true; try { await App.srv.api('aceptar_privacidad',{}); App.srv.privacidad = 1; closeDialog(); setTimeout(avisoHoy,600); } catch (e) { toast(e.message); el.disabled = false; } };
