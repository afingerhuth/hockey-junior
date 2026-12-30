// Chat del equipo y del cuerpo técnico. Abierto pide mensajes cada 3 segundos; cerrado, solo cuenta los nuevos cada 20.
const CHAT = window.CHAT = { hay:false, salas:[], sala:'', m:new Map(), rev:0, mas:false, sel:0, cargado:false };
{
  const SALAS = {equipo:['Equipo','Todo el equipo','chat'], ct:['Cuerpo técnico','Solo cuerpo técnico','chat_ct']};
  const mias = () => CHAT.salas.filter(s => ve(SALAS[s.id][2])), enChat = () => App.route==='chat' && !document.hidden;
  const hora = t => { const d = new Date(t); return pad(d.getHours())+':'+pad(d.getMinutes()); };
  const texto = t => esc(t).replace(/https:\/\/[^\s<]+[^\s<.,;:!?)]/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
  CHAT.nuevos = () => mias().reduce((a,s) => a+s.nuevos, 0);
  const globo = () => { const b = $('#nav [data-r=chat] em'); if (b) { const n = CHAT.nuevos(); b.textContent = n>99?'99+':n||''; } document.querySelectorAll('[data-sala] em').forEach(e => { const n = CHAT.salas.find(s => s.id===e.parentElement.dataset.sala)?.nuevos; e.textContent = n||''; }); };
  const estado = async () => { let r; try { r = await App.srv.api('chat_estado'); } catch (e) { if (e.http===404 || e.cual==='42883') CHAT.falta = true; return; }
    const antes = CHAT.hay, social = CHAT.social; CHAT.hay = true; CHAT.salas = r.salas; CHAT.social = !!r.reacciones; const nueva = !ARCH.url && r.archivos; ARCH.estado(r); if (!antes || nueva && App.route==='chat') refresh(); else if (social!==CHAT.social) pintar(); globo(); };

  VIEWS.chat = () => { const ss = mias(); if (!ss.some(s => s.id===CHAT.sala)) abrir(ss[0]?.id||''); const s = ss.find(x => x.id===CHAT.sala); if (!s) return '<h1>Chat</h1><p class="empty">No tienes chats.</p>';
    const puede = ['participa','edita'].includes(nivel(SALAS[s.id][2]));
    return `<div class="chh"><h1>Chat</h1>${ss.length>1?`<div class="seg">${ss.map(x => `<button class="${x.id===s.id?'on':''}" aria-pressed="${x.id===s.id}" data-a="sala" data-sala="${x.id}">${SALAS[x.id][0]}<em class="bdg"></em></button>`).join('')}</div>`:`<span class="meta">${SALAS[s.id][1]}</span>`}</div>
    <div id="msgs" role="log" aria-label="Mensajes" tabindex="0"></div>${puede?`<div id="arsal"></div><form class="chc" data-s="chEnviar">${ARCH.url?`<label class="btn ghost" for="arf" title="Mandar foto, video o PDF"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span class="sr">Mandar foto, video o PDF</span></label><input id="arf" type="file" accept="image/*,video/*,application/pdf" multiple>`:''}<textarea id="chtx" rows="1" maxlength="2000" placeholder="Mensaje" aria-label="Mensaje">${esc(App.ui.chTxt||'')}</textarea><button class="btn" aria-label="Enviar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12L20 4l-5 16-4-7z"/></svg></button></form>`:'<p class="hint chc">En este chat solo puedes leer.</p>'}`; };
  AFTER.chat = () => { pintar(true); salidas(); consejo(); alto(); globo(); if (!CHAT.cargado) traer(); };
  const abrir = id => { soltar(); Object.assign(CHAT,{sala:id, m:new Map(), rev:0, mas:false, sel:0, cargado:false}); };
  A.sala = el => { if (el.dataset.sala===CHAT.sala) return; abrir(el.dataset.sala); App.ui.chTxt = ''; render(); };
  const alto = () => { const t = $('#chtx'); if (t) { t.style.height = 'auto'; t.style.height = Math.min(130,t.scrollHeight+2)+'px'; } };

  /* ---------- Reacciones y "Visto por" ---------- */
  const EMOJIS = ['👍','❤️','😂','😮','🙏','✅'], social = () => CHAT.social && !App.vista;     // solo si la base ya tiene la Parte 5
  const fichas = m => !m.borrado && m.reacciones?.length ? `<div class="chr">${m.reacciones.map(r => `<button class="${r.yo?'on':''}" data-a="chQuien" data-id="${m.id}" aria-label="${r.e} ${r.n}: ver quiénes">${r.e} ${r.n}</button>`).join('')}</div>` : '';
  const opciones = (m,borra) => `<div class="chop">${social()?`<div class="chemo">${EMOJIS.map(e => { const mia = m.reacciones?.some(r => r.e===e && r.yo); return `<button class="${mia?'on':''}" aria-pressed="${!!mia}" data-a="chReac" data-id="${m.id}" data-e="${e}" aria-label="Reaccionar ${e}">${e}</button>`; }).join('')}</div>${m.yo||rolYo()!=='jugador'?`<button class="link" data-a="chVistos" data-id="${m.id}">Visto por</button>`:''}`:''}${m.yo||borra?`<button class="link" data-a="chBorrar" data-id="${m.id}">Eliminar mensaje</button>`:''}</div>`;
  A.chReac = async el => { const m = CHAT.m.get(+el.dataset.id); if (!m) return; const mia = m.reacciones?.some(r => r.e===el.dataset.e && r.yo);
    try { const r = await App.srv.api('chat_reaccionar',{id:m.id, emoji:mia?'':el.dataset.e}); const n = CHAT.m.get(m.id); if (n) n.reacciones = r.reacciones; CHAT.sel = 0; pintar(); } catch (x) { toast(x.message); } };
  const gente = (t,l) => l.length ? `<h3>${t} (${l.length})</h3><ul class="chnom">${l.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '';
  const hoja = (t,cuerpo) => dialog(`<h2>${t}</h2>${cuerpo}<div class="row end"><button class="btn ghost" data-a="close">Cerrar</button></div>`);
  A.chQuien = el => { const m = CHAT.m.get(+el.dataset.id); if (m?.reacciones) hoja('Reacciones', m.reacciones.map(r => gente(r.e,r.quien)).join('')); };
  A.chVistos = async el => { try { const r = await App.srv.api('chat_vistos',{id:+el.dataset.id});
      hoja('Visto por', (gente('Lo vieron',r.vieron) || '<p class="meta">Todavía nadie lo ha visto.</p>') + gente('No lo han visto',r.faltan) + gente('Aún no entran a la app',r.sinEntrar) + '<p class="hint">Visto quiere decir que abrieron el chat con este mensaje.</p>'); }
    catch (x) { toast(x.message); } };

  function pintar(abajo){
    const c = $('#msgs'); if (!c) return; const fin = abajo || c.scrollHeight-c.scrollTop-c.clientHeight<90, alturaAntes = c.scrollHeight, y = c.scrollTop;
    const l = [...CHAT.m.values()].sort((a,b) => a.id-b.id), borra = ed(SALAS[CHAT.sala][2]) && !App.vista; let dia = '', prev = null;
    c.innerHTML = !CHAT.cargado ? '<p class="meta chv">Cargando…</p>' : (CHAT.mas?'<button class="btn ghost" data-a="chMas">Ver anteriores</button>':'') + (l.length ? l.map(m => { const f = iso(new Date(m.creado)), nd = f!==dia, junto = !nd && prev && prev.autor===m.autor && prev.yo===m.yo && m.creado-prev.creado<3e5; dia = f; prev = m;
      return `${nd?`<p class="chd"><span>${f===today()?'Hoy':f===addDays(today(),-1)?'Ayer':cap(fLong(f))}</span></p>`:''}<div class="ch ${m.yo?'yo':''} ${junto?'junto':''}" ${!m.borrado&&(m.yo||borra||social())?`data-a="chSel" data-id="${m.id}"`:''}>${m.yo||junto?'':`<b>${esc(m.autor)}${m.rol&&m.rol!=='jugador'?`<i>${ROLES[m.rol]}</i>`:''}</b>`}${m.archivo?archivo(m):''}<p class="${m.archivo&&!m.texto?'solo':''}">${m.borrado?'<span class="bor">Mensaje eliminado</span>':texto(m.texto)}<time>${hora(m.creado)}</time></p>${fichas(m)}${CHAT.sel===m.id&&!m.borrado?opciones(m,borra):''}</div>`; }).join('') : '<p class="meta chv">Aún no hay mensajes. Escribe el primero.</p>');
    c.scrollTop = fin ? c.scrollHeight : abajo===false ? y+c.scrollHeight-alturaAntes : y;
  }
  let ocupado = false;
  async function traer(antes){
    if (!CHAT.sala || ocupado) return; ocupado = true; const sala = CHAT.sala, primera = !CHAT.cargado, hasta = Math.max(0,...CHAT.m.keys());
    try {
      const r = await App.srv.api('chat_leer', antes ? {sala,antes} : {sala,desde:CHAT.rev,...(enChat()&&!App.vista&&hasta?{visto:true,hasta}:{})}); if (sala!==CHAT.sala) return;
      if (!antes) { CHAT.rev = Math.max(CHAT.rev,r.rev); if (primera) CHAT.mas = r.mas; } else CHAT.mas = r.mas;
      const viejo = Math.min(...CHAT.m.keys()); for (const m of r.mensajes) if (primera || antes || m.id>=viejo || !CHAT.m.size || !CHAT.mas) CHAT.m.set(m.id,m);
      const s = CHAT.salas.find(x => x.id===sala); if (s) { if (enChat()&&!App.vista) s.nuevos = 0; } CHAT.cargado = true; CHAT.error = false;
      if (primera || r.mensajes.length) pintar(primera ? true : antes ? false : undefined); globo();
      if (primera && r.mensajes.length || !antes && r.mensajes.length) setTimeout(traer,60);      // deja marcado como leído lo recién mostrado
    } catch (e) { if (e.message.includes('permiso')) { await estado(); refresh(); } }
    finally { ocupado = false; if (sala!==CHAT.sala && enChat()) traer(); }
  }
  A.chMas = () => traer(Math.min(...CHAT.m.keys()));
  A.chSel = (el,e) => { if (e.target.closest('a')) return; CHAT.sel = CHAT.sel===+el.dataset.id?0:+el.dataset.id; pintar(); $('#msgs .chop')?.scrollIntoView({block:'nearest'}); };
  A.chBorrar = async el => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Seguro? Eliminar'; return; } try { const r = await App.srv.api('chat_borrar',{id:+el.dataset.id}); if (r.archivo) ARCH.quitar(r.archivo).catch(() => {}); CHAT.sel = 0; if ($('#dlg').open) closeDialog(); await traer(); } catch (x) { toast(x.message); } };
  let clave = '', enviando = false;
  A.chEnviar = async f => { const t = $('#chtx'), v = t.value.trim(); if (!v || enviando) return; if (App.vista) return toast('Vista previa: no se envió nada'); enviando = true; f.classList.add('env');
    clave ||= uid()+uid();                        // si se corta la conexión, reintentar no lo duplica
    try { await App.srv.api('chat_enviar',{sala:CHAT.sala,texto:v,clave}); clave = ''; App.ui.chTxt = ''; const n = $('#chtx'); if (n) { n.value = ''; alto(); n.focus(); } const c = $('#msgs'); if (c) c.scrollTop = c.scrollHeight; await traer(); }
    catch (e) { toast(e.code==='unavailable'?'No se envió. Revisa tu conexión y vuelve a intentar.':e.message); } enviando = false; f.classList.remove('env'); };
  document.addEventListener('input', e => { if (e.target.id==='chtx') { if (App.ui.chTxt!==e.target.value) clave = ''; App.ui.chTxt = e.target.value; alto(); } });
  document.addEventListener('keydown', e => { if (e.target.id==='chtx' && e.key==='Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); A.chEnviar(e.target.form); } });

  /* ---------- Fotos, videos y PDF ---------- */
  const DOC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/></svg>', NOM = {foto:'Foto',video:'Video',pdf:'PDF'}, urls = new Map();
  const soltar = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); };
  // Cómo se ve un archivo dentro del mensaje, según si ya está en el aparato.
  function archivo(m){
    const a = m.archivo, f = ARCH.fichas.get(a.id), e = f?.estado, b = ARCH.bajando.get(a.id), at = `data-ar="${esc(a.id)}" data-m="${m.id}" data-a="arVer"`;
    const dice = b ? (b.avance?`Descargando, ${Math.round(b.avance*100)} %`:'Descargando…') : e==='perdido' ? 'Archivo ya no disponible' : e==='listo' ? '' : 'Toca para descargar';
    if (a.tipo==='foto') { const u = urls.get(a.id); if (e==='listo' && !u) mostrarFoto(a.id); return `<button class="arfo ${u?'':'vac'}" ${at} style="aspect-ratio:${Math.min(1.8,Math.max(.6,(+a.w||4)/(+a.h||3)))}">${u?`<img src="${u}" alt="Foto de ${esc(m.autor)}">`:`<span>${dice||'Abriendo…'}</span>`}</button>`; }
    return `<button class="arfi" ${at}>${a.tipo==='video'?ICON.videos:DOC}<span><b>${esc(a.nombre||NOM[a.tipo])}</b><small>${ARCH.peso(+a.bytes)}${dice?' · '+dice:''}</small></span></button>`;
  }
  const mostrarFoto = async id => { const b = await ARCH.blob(id).catch(() => null); if (!b || urls.has(id)) return; urls.set(id,URL.createObjectURL(b)); ARCH.cambio(id); };
  ARCH.cambio = id => { for (const el of document.querySelectorAll('#msgs [data-ar]')) if (el.dataset.ar===id) { const m = CHAT.m.get(+el.dataset.m); if (m?.archivo) el.outerHTML = archivo(m); } if (visor?.id===id) pintarVisor(); if (App.route==='ajustes') { const p = $('#arus'); if (p) p.textContent = uso(); } };
  const uso = ARCH.uso = () => { const [n,b] = ARCH.guardado(); return n ? `Hay ${n} ${n===1?'archivo guardado':'archivos guardados'} en este aparato (${ARCH.peso(b)}).${ARCH.lleno()?' No queda espacio para más.':''}` : 'Aún no hay archivos guardados en este aparato.'; };

  // Visor: se abre al tocar un archivo y lo descarga si hace falta.
  let visor = null;
  A.arVer = async el => { const m = CHAT.m.get(+el.dataset.m); if (!m?.archivo) return; const v = visor = {id:m.archivo.id, m, error:''}; dialog('','visor'); pintarVisor();
    if (!ARCH.fichas.has(v.id)) await ARCH.sincronizar(CHAT.salas.map(s => s.id).sort());
    if (ARCH.fichas.get(v.id)?.estado==='perdido') return; try { await ARCH.bajar(v.id); } catch (e) { v.error = e.message; } if (visor===v) pintarVisor(); };
  async function pintarVisor(){
    const v = visor, a = v.m.archivo, e = ARCH.fichas.get(v.id)?.estado, b = ARCH.bajando.get(v.id); if (v.url) return;
    if (e==='listo') { v.blob ??= await ARCH.blob(v.id); if (visor!==v || v.url) return; if (v.blob) v.url = URL.createObjectURL(v.blob); }
    const puedo = !v.m.borrado && !App.vista && (v.m.yo || ed(SALAS[CHAT.sala][2])), nom = a.nombre||`${a.tipo==='foto'?'foto':'video'}-${iso(new Date(v.m.creado))}.${{'image/jpeg':'jpg','video/quicktime':'mov','video/webm':'webm'}[a.mime]||'mp4'}`;
    v.file = v.blob && new File([v.blob],nom,{type:a.mime}); const comparte = v.file && navigator.canShare?.({files:[v.file]}), suelta = matchMedia('(display-mode:standalone)').matches||navigator.standalone;
    dialog(`<div class="vis">${v.url ? a.tipo==='foto'?`<img src="${v.url}" alt="Foto de ${esc(v.m.autor)}">` : a.tipo==='video'?`<video src="${v.url}" controls playsinline preload="metadata"></video><p class="meta" id="vmal" hidden>Este aparato no puede reproducir el video. Puedes guardarlo.</p>` : `<div class="empty">${DOC}<p>${esc(nom)}<br><span class="meta">${ARCH.peso(v.blob.size)}</span></p>${suelta?'':`<a class="btn" href="${v.url}" target="_blank" rel="noopener">Abrir</a>`}</div>`
      : `<p class="empty">${esc(e==='perdido'?'Archivo ya no disponible':v.error || (b?.avance?`Descargando, ${Math.round(b.avance*100)} %`:'Descargando…'))}</p>`}</div>
      <div class="row">${comparte?`<button class="btn" data-a="arCompartir">${a.tipo==='pdf'?'Abrir o guardar en otra app':'Compartir o guardar en Fotos'}</button>`:v.url?`<a class="btn" href="${v.url}" download="${esc(nom)}">Guardar</a>`:''}${puedo?`<button class="btn ghost danger" data-a="chBorrar" data-id="${v.m.id}">Eliminar</button>`:''}<span class="grow"></span><button class="btn ghost" data-a="close">Cerrar</button></div>`,'visor');
    const vi = $('#dlg video'); if (vi) vi.onerror = () => { $('#vmal').hidden = false; };
  }
  A.arCompartir = async () => { try { await navigator.share({files:[visor.file]}); } catch (e) { if (e.name!=='AbortError') toast('No se pudo compartir'); } };
  $('#dlg').addEventListener('close',() => { if (!visor) return; $('#dlg video')?.pause(); const u = visor.url; visor = null; if (u) setTimeout(() => URL.revokeObjectURL(u),60000); });

  // Elegir, revisar y mandar. Se suben de a uno; el chat se puede seguir usando.
  let elegidos = null; const sal = [];
  document.addEventListener('change',e => { if (e.target.id==='arf') { const l = [...e.target.files]; e.target.value = ''; if (l.length) elegir(l); } if (e.target.id==='arsolos') { store.set('junior-videos-solos',e.target.checked); if (e.target.checked) ARCH.mover(); } });
  async function elegir(l){
    if (App.vista) return toast('Vista previa: no se envió nada'); if (l.length>10) { toast('Van los primeros 10'); l = l.slice(0,10); }
    const mio = elegidos = {sala:CHAT.sala, l:[]}; dialog('<p class="empty">Preparando…</p>'); const mal = [];
    for (const f of l) try { mio.l.push(await ARCH.preparar(f)); } catch (e) { mal.push(e.message); } if (elegidos!==mio || !$('#dlg').open) return;
    dialog(`<h2>${mio.l.length?`Mandar a ${SALAS[mio.sala][0]}`:'No se puede mandar'}</h2>${mal.map(x => `<p class="arm">${esc(x)}</p>`).join('')}<div class="arpre">${mio.l.map(a => a.tipo==='foto'?`<img src="${a.u = URL.createObjectURL(a.blob)}" alt="Foto elegida">`:`<div class="arfi">${a.tipo==='video'?ICON.videos:DOC}<span><b>${esc(a.nombre||'Video')}</b><small>${ARCH.peso(a.blob.size)}</small></span></div>`).join('')}</div>${mio.l.length?'<p class="hint">Lo ven todos los que están en este chat.</p>':''}<div class="row end"><button class="btn ghost" data-a="close">${mio.l.length?'Cancelar':'Cerrar'}</button>${mio.l.length?'<button class="btn" data-a="arMandar">Mandar</button>':''}</div>`);
  }
  A.arMandar = () => { const e = elegidos; elegidos = null; closeDialog(); if (!e) return; e.l.forEach(a => sal.push({n:uid(), a, sala:e.sala, clave:uid()+uid(), avance:0})); salidas(true); despachar(); };
  A.arOtra = el => { const s = sal.find(x => x.n===el.dataset.n); if (s) { s.error = ''; despachar(); } };
  A.arNo = el => { const i = sal.findIndex(x => x.n===el.dataset.n); if (i>=0 && !sal[i].va) { URL.revokeObjectURL(sal[i].a.u); sal.splice(i,1); salidas(); } };
  function salidas(abajo){ const c = $('#arsal'); if (!c) return; c.innerHTML = sal.filter(s => s.sala===CHAT.sala).map(s => `<div class="arsu">${s.a.u?`<img src="${s.a.u}" alt="">`:s.a.tipo==='video'?ICON.videos:DOC}<span class="grow">${s.error?esc(s.error):!s.va?'En espera':s.avance&&s.avance<1?`Subiendo, ${Math.round(s.avance*100)} %`:'Subiendo…'}</span>${s.error?`<button class="link" data-a="arOtra" data-n="${s.n}">Reintentar</button>`:''}${s.va?'':`<button class="link" data-a="arNo" data-n="${s.n}">Quitar</button>`}</div>`).join(''); if (abajo) { const m = $('#msgs'); m.scrollTop = m.scrollHeight; } }
  let sale = false;
  async function despachar(){
    if (sale) return salidas(); sale = true;
    for (let s; (s = sal.find(x => !x.error)); ) { s.va = true; salidas();
      try { s.id ||= await ARCH.subir(s.a,s.sala,s.clave,v => { s.avance = v; salidas(); });
        await App.srv.api('chat_enviar',{sala:s.sala, texto:'', clave:s.clave, archivo:{id:s.id, tipo:s.a.tipo, mime:s.a.mime, nombre:s.a.nombre, bytes:s.a.blob.size, w:s.a.w, h:s.a.h}});
        await ARCH.propio(s.id,s.a,s.sala).catch(() => {}); sal.splice(sal.indexOf(s),1); URL.revokeObjectURL(s.a.u); if (s.sala===CHAT.sala) { await traer(); const c = $('#msgs'); if (c) c.scrollTop = c.scrollHeight; }
      } catch (e) { s.error = e.code==='unavailable'?'No se envió. Revisa tu conexión.':e.message; } s.va = false; salidas(); }
    sale = false;
  }
  addEventListener('beforeunload',e => { if (sal.some(s => !s.error)) e.preventDefault(); });

  // Safari borra lo guardado tras 7 días sin uso si la app no está en la pantalla de inicio. Se avisa una vez.
  function consejo(){
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1, android = /Android/.test(navigator.userAgent);
    if (!ARCH.url || !(ios||android) || navigator.standalone || matchMedia('(display-mode:standalone)').matches || store.get('junior-inicio-visto') || $('#dlg').open) return; store.set('junior-inicio-visto',true);
    dialog(`<h2>Pon la app en tu pantalla de inicio</h2><p>Así las fotos y videos del chat quedan guardados en este aparato.${ios?' Si la usas solo en Safari, se borran tras 7 días sin abrirla.':''}</p><ol class="pasos">${ios?'<li>Toca <b>Compartir</b>, el cuadrado con la flecha hacia arriba.</li><li>Elige <b>Agregar a inicio</b> y toca <b>Agregar</b>.</li><li>Ábrela desde el ícono y entra con tu cuenta.</li>':'<li>Toca el menú del navegador, los tres puntos.</li><li>Elige <b>Agregar a la pantalla principal</b>.</li>'}</ol><div class="row end"><button class="btn" data-a="close">Entendido</button></div>`);
  }
  A.arLiberar = async el => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Seguro? Borrar de este aparato'; return; } el.disabled = true; await ARCH.liberar(); refresh(); };
  ARCH.ajustes = () => ARCH.url ? `<section class="set"><h2>Archivos del chat</h2><p id="arus">${esc(uso())}</p><label class="check"><input type="checkbox" id="arsolos" ${ARCH.solos()?'checked':''}> <span>Descargar los videos solos. Pueden pesar hasta 50 MB; apágalo si usas datos móviles.</span></label>${ARCH.guardado()[0]?'<button class="btn ghost" data-a="arLiberar">Liberar espacio</button><p class="hint">Los borra solo de este aparato. Los que sigan en Drive se pueden bajar de nuevo; los más antiguos pueden no estar.</p>':''}</section>` : '';

  setInterval(() => { if (started && App.srv && CHAT.hay && enChat() && CHAT.cargado) traer(); }, 3000);
  const contar = () => { if (App.srv && !CHAT.falta && !document.hidden) estado(); };
  setInterval(contar, 20000); document.addEventListener('visibilitychange', contar);
  const espera = setInterval(() => { if (started) { clearInterval(espera); contar(); } }, 200);
}
