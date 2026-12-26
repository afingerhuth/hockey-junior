// Botonera de partido.
const BOT_A = [{k:'corto',n:'Corto a favor'},{k:'tiro',n:'Tiro al arco'},{k:'ingreso',n:'Ingreso al área'},{k:'recup',n:'Recuperación'}];
const BOT_B = [{k:'corto',n:'Corto en contra'},{k:'tiro',n:'Tiro en contra'},{k:'ingreso',n:'Ingreso en contra'},{k:'recup',n:'Pérdida'}];
const mmss = s => `${pad(Math.floor(s/60))}:${pad(Math.floor(s%60))}`;
const elapsed = m => m.acc + (m.run ? (Date.now()-m.run)/1000 : 0);
const goals = (m,l) => m.eventos.filter(e => e.l===l && e.b==='gol').length;
const count = (m,l,b,q) => m.eventos.filter(e => e.l===l && e.b===b && (!q || e.q===q)).length;
const live = () => list('partidos').filter(m => !m.fin).sort((a,b) => b.creado-a.creado)[0];
VIEWS.partido = () => {
  const sel = S.partidos[App.ui.match] && {id:App.ui.match, ...S.partidos[App.ui.match]};
  if (sel && (App.staff || sel.fin)) return sel.fin || !ed('partidos') ? resumen(sel) : botonera(sel);
  const fin = list('partidos').filter(m => m.fin).sort((a,b) => String(b.fecha).localeCompare(a.fecha) || b.creado-a.creado), open = App.staff ? list('partidos').filter(m => !m.fin) : [];
  return `<div class="head"><h1>Partidos</h1>${ed('partidos')?btnForm('partido','Nuevo partido'):''}</div>${open.map(m => `<button class="band live" data-a="set" data-k="match" data-v="${esc(m.id)}"><b>En curso: ${esc(m.nuestro)} ${goals(m,'A')} - ${goals(m,'B')} ${esc(m.rival)}</b><span>${ed('partidos')?'Volver a la botonera':'Ver el partido'}</span></button>`).join('')}
  ${fin.length?`<ul class="rows">${fin.map(x => `<li><button data-a="set" data-k="match" data-v="${esc(x.id)}"><span class="score">${goals(x,'A')} - ${goals(x,'B')}</span><span class="grow"><b>${esc(x.rival)}</b><span class="meta">${cap(fLong(x.fecha))}</span></span><span class="meta">Estadística</span></button></li>`).join('')}</ul>`:empty('Aún no hay partidos terminados.')}`;
};
function botonera(m){
  const ed = App.ui.botEdit==='1', side = (l,bs,name) => `<section class="side ${l}"><button class="goal" data-a="ev" data-l="${l}" data-b="gol"><b>${goals(m,l)}</b><span>Gol ${esc(name)}</span></button><div class="pads">${bs.map(b => `<button class="pad" data-a="${ed?'quitarBoton':'ev'}" data-l="${l}" data-b="${esc(b.k)}"><span>${esc(b.n)}</span>${ed?'<em>Quitar</em>':`<b>${count(m,l,b.k)}</b>`}</button>`).join('')}<button class="pad add" data-a="form" data-k="boton" data-id="${l}">Agregar botón</button></div></section>`;
  return `<div class="match"><div class="clock"><button class="ic" data-a="set" data-k="match" data-v="" aria-label="Volver a partidos">${ICON.back}</button><div class="qs" role="group" aria-label="Cuarto">${[1,2,3,4].map(q => `<button class="${m.q===q?'on':''}" data-a="cuarto" data-q="${q}" aria-label="Cuarto ${q}">${q}C</button>`).join('')}</div><output id="clk">${mmss(elapsed(m))}</output><button class="btn ${m.run?'white':''}" data-a="reloj">${m.run?'Pausar':'Iniciar'}</button><span class="meta">de ${m.durQ} min</span></div>
  <div class="sides">${side('A',m.botA,m.nuestro)}${side('B',m.botB,m.rival)}</div>
  <div class="row"><button class="btn ghost" data-a="undoEv" ${m.eventos.length?'':'disabled'}>Deshacer último</button><button class="btn ghost" data-a="set" data-k="botEdit" data-v="${ed?'0':'1'}">${ed?'Listo':'Quitar botones'}</button><span class="grow"></span><button class="btn" data-a="finalizar">Finalizar partido</button></div>
  <h2>Registro</h2>${registro(m,12)}</div>`;
}
const evName = (m,e) => e.b==='gol' ? 'Gol' : ((e.l==='A'?m.botA:m.botB).find(b => b.k===e.b)?.n || e.n || 'Acción');
const registro = (m,n) => m.eventos.length ? `<ol class="log">${m.eventos.slice(-n).reverse().map(e => `<li><span class="tm">${e.q}C ${mmss(e.t)}</span><b>${esc(evName(m,e))}</b><span class="meta">${esc(e.l==='A'?m.nuestro:m.rival)}</span></li>`).join('')}</ol>` : '<p class="hint">Cada toque queda aquí con su cuarto y minuto.</p>';
function filas(m){                          // incluye botones quitados que ya tenían registros
  const find = (l,k) => (l==='A'?m.botA:m.botB).find(b => b.k===k)?.n || (e => e&&evName(m,e))(m.eventos.find(e => e.l===l&&e.b===k)) || '';
  const ks = [...new Set([...m.botA,...m.botB].map(b => b.k).concat(m.eventos.map(e => e.b)))].filter(k => k!=='gol');
  return [['gol','Goles','Goles'], ...ks.map(k => [k,find('A',k),find('B',k)])];
}
function resumen(m){
  const pct = (a,b) => b ? Math.round(a/b*100)+' %' : 'Sin datos', gA = goals(m,'A');
  return `<div class="head"><button class="ic" data-a="set" data-k="match" data-v="" aria-label="Volver a partidos">${ICON.back}</button><h1>${esc(m.nuestro)} ${gA} - ${goals(m,'B')} ${esc(m.rival)}</h1></div><p class="meta">${cap(fLong(m.fecha))} · ${m.eventos.length} acciones registradas</p>
  <div class="vs"><div class="vsh"><b>${esc(m.nuestro)}</b><b>${esc(m.rival)}</b></div>${filas(m).map(([k,a,b]) => { const x = count(m,'A',k), y = count(m,'B',k), t = Math.max(1,x+y); return `<div class="vsr"><b>${x}</b><div><span>${esc(a||b)}${a&&b&&a!==b?` / ${esc(b)}`:''}</span><div class="bar2"><i style="width:${x/t*100}%"></i><i style="width:${y/t*100}%"></i></div></div><b>${y}</b></div>`; }).join('')}</div>
  <div class="kpis"><div><b>${pct(gA,count(m,'A','ingreso'))}</b><span>Goles por ingreso al área, a favor</span></div><div><b>${pct(goals(m,'B'),count(m,'B','ingreso'))}</b><span>Goles por ingreso al área, en contra</span></div><div><b>${count(m,'A','recup')} / ${count(m,'B','recup')}</b><span>Recuperaciones y pérdidas</span></div></div>
  <h2>Por cuarto</h2><div class="scroll"><table><thead><tr><th class="name">Acción</th>${[1,2,3,4].map(q => `<th>${q}C</th>`).join('')}<th>Total</th></tr></thead><tbody>${filas(m).flatMap(([k,a,b]) => [a&&['A',k==='gol'?`Goles ${m.nuestro}`:a,k],b&&['B',k==='gol'?`Goles ${m.rival}`:b,k]].filter(Boolean)).map(([l,n,k]) => `<tr><td class="name">${esc(n)}</td>${[1,2,3,4].map(q => `<td>${count(m,l,k,q)||'·'}</td>`).join('')}<td><b>${count(m,l,k)}</b></td></tr>`).join('')}</tbody></table></div>
  <h2>Registro completo</h2>${registro(m,9999)}<div class="row"><button class="btn ghost" data-a="csvPartido">Descargar planilla</button>${ed('partidos')?`<button class="btn ghost" data-a="reabrir">Volver a abrir</button><span class="grow"></span><button class="btn ghost danger" data-a="borrarPartido">Eliminar</button>`:''}</div>`;
}
const M = () => S.partidos[App.ui.match], saveM = m => { put('partidos', App.ui.match, m); render(); };
setInterval(() => { const c = $('#clk'), m = M(); if (!c || !m) return; const t = elapsed(m); c.textContent = mmss(t); c.classList.toggle('over', t>=m.durQ*60); }, 250);
A.ev = el => { const m = clone(M()), {l,b} = el.dataset; m.eventos.push({id:uid(), q:m.q, t:Math.floor(elapsed(m)), l, b, n:b==='gol'?'Gol':(l==='A'?m.botA:m.botB).find(x => x.k===b)?.n||''}); try { navigator.vibrate?.(15); } catch {} saveM(m); };
A.undoEv = () => { const m = clone(M()), e = m.eventos.pop(); saveM(m); toast('Se quitó: '+evName(m,e)); };
A.reloj = () => { const m = clone(M()); if (m.run) { m.acc = elapsed(m); m.run = null; } else m.run = Date.now(); saveM(m); };
A.cuarto = el => { const q = +el.dataset.q, m = clone(M()); if (q===m.q) return; m.qAcc = {...m.qAcc, [m.q]:elapsed(m)}; m.q = q; m.run = null; m.acc = m.qAcc[q]||0; saveM(m); };
A.quitarBoton = el => { const m = clone(M()), k = el.dataset.l==='A'?'botA':'botB'; m[k] = m[k].filter(b => b.k!==el.dataset.b); saveM(m); };
A.finalizar = () => dialog(`<h2>¿Finalizar el partido?</h2><p>Se detiene el reloj y se arma la estadística, que también verán los jugadores. Puedes volver a abrirlo después.</p><div class="row end"><button class="btn ghost" data-a="close">Seguir jugando</button><button class="btn" data-a="finOk">Finalizar partido</button></div>`);
A.finOk = () => { const m = clone(M()); m.acc = elapsed(m); m.run = null; m.fin = true; m.creado = Date.now(); closeDialog(); saveM(m); };
A.reabrir = () => { const m = clone(M()); m.fin = false; saveM(m); };
A.borrarPartido = el => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Seguro? Eliminar'; return; } del('partidos', App.ui.match); App.ui.match = ''; render(); };
const csv = rows => '\ufeff'+rows.map(r => r.map(c => { let s = String(c??''); if (/^[=+\-@]/.test(s) && isNaN(s)) s = "'"+s; return /[";\n]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s; }).join(';')).join('\r\n');
A.csvPartido = () => { const m = M(); saveFile(`partido-${slug(m.rival)}-${m.fecha}.csv`, csv([['Cuarto','Minuto','Equipo','Acción'],...m.eventos.map(e => [e.q,mmss(e.t),e.l==='A'?m.nuestro:m.rival,evName(m,e)])])); };
FORMS.partido = () => ({title:'Nuevo partido', ok:'Abrir botonera', fields:[{k:'rival',label:'Equipo rival',req:1},{k:'nuestro',label:'Nuestro equipo',req:1},{k:'fecha',label:'Fecha',type:'date',req:1,half:1},{k:'durQ',label:'Minutos por cuarto',type:'number',req:1,min:1,half:1}], values:{nuestro:'Chile Sub21',fecha:today(),durQ:15},
  save:v => { const b = S.config.botonera; App.ui.match = put('partidos', uid(), {...v, q:1, acc:0, run:null, fin:false, qAcc:{}, botA:clone(b?.A||BOT_A), botB:clone(b?.B||BOT_B), eventos:[], creado:Date.now()}); return 'Partido creado'; }});
FORMS.boton = l => ({title:l==='A'?'Nuevo botón a favor':'Nuevo botón en contra', fields:[{k:'n',label:'Nombre del botón',req:1,ph:'Ej.: Tarjeta verde'},{k:'fijo',label:'Usarlo también en los próximos partidos',type:'check'}], values:{fijo:true},
  save:v => { const m = clone(M()), b = {k:slug(v.n)+'-'+uid().slice(-4), n:v.n}; m[l==='A'?'botA':'botB'].push(b); put('partidos', App.ui.match, m); if (v.fijo) { const c = S.config.botonera||{A:clone(BOT_A),B:clone(BOT_B)}; put('config','botonera',{...c,[l]:[...c[l],b]}); } return 'Botón agregado'; }});
