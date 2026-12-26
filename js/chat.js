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
    const antes = CHAT.hay; CHAT.hay = true; CHAT.salas = r.salas; if (!antes) refresh(); globo(); };

  VIEWS.chat = () => { const ss = mias(); if (!ss.some(s => s.id===CHAT.sala)) abrir(ss[0]?.id||''); const s = ss.find(x => x.id===CHAT.sala); if (!s) return '<h1>Chat</h1><p class="empty">No tienes chats.</p>';
    const puede = ['participa','edita'].includes(nivel(SALAS[s.id][2]));
    return `<div class="chh"><h1>Chat</h1>${ss.length>1?`<div class="seg">${ss.map(x => `<button class="${x.id===s.id?'on':''}" aria-pressed="${x.id===s.id}" data-a="sala" data-sala="${x.id}">${SALAS[x.id][0]}<em class="bdg"></em></button>`).join('')}</div>`:`<span class="meta">${SALAS[s.id][1]}</span>`}</div>
    <div id="msgs" role="log" aria-label="Mensajes" tabindex="0"></div>${puede?`<form class="chc" data-s="chEnviar"><textarea id="chtx" rows="1" maxlength="2000" placeholder="Mensaje" aria-label="Mensaje">${esc(App.ui.chTxt||'')}</textarea><button class="btn" aria-label="Enviar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12L20 4l-5 16-4-7z"/></svg></button></form>`:'<p class="hint chc">En este chat solo puedes leer.</p>'}`; };
  AFTER.chat = () => { pintar(true); alto(); globo(); if (!CHAT.cargado) traer(); };
  const abrir = id => { Object.assign(CHAT,{sala:id, m:new Map(), rev:0, mas:false, sel:0, cargado:false}); };
  A.sala = el => { if (el.dataset.sala===CHAT.sala) return; abrir(el.dataset.sala); App.ui.chTxt = ''; render(); };
  const alto = () => { const t = $('#chtx'); if (t) { t.style.height = 'auto'; t.style.height = Math.min(130,t.scrollHeight+2)+'px'; } };

  function pintar(abajo){
    const c = $('#msgs'); if (!c) return; const fin = abajo || c.scrollHeight-c.scrollTop-c.clientHeight<90, alturaAntes = c.scrollHeight, y = c.scrollTop;
    const l = [...CHAT.m.values()].sort((a,b) => a.id-b.id), borra = ed(SALAS[CHAT.sala][2]) && !App.vista; let dia = '', prev = null;
    c.innerHTML = !CHAT.cargado ? '<p class="meta chv">Cargando…</p>' : (CHAT.mas?'<button class="btn ghost" data-a="chMas">Ver anteriores</button>':'') + (l.length ? l.map(m => { const f = iso(new Date(m.creado)), nd = f!==dia, junto = !nd && prev && prev.autor===m.autor && prev.yo===m.yo && m.creado-prev.creado<3e5; dia = f; prev = m;
      return `${nd?`<p class="chd"><span>${f===today()?'Hoy':f===addDays(today(),-1)?'Ayer':cap(fLong(f))}</span></p>`:''}<div class="ch ${m.yo?'yo':''} ${junto?'junto':''}" ${!m.borrado&&(m.yo||borra)?`data-a="chSel" data-id="${m.id}"`:''}>${m.yo||junto?'':`<b>${esc(m.autor)}${m.rol&&m.rol!=='jugador'?`<i>${ROLES[m.rol]}</i>`:''}</b>`}<p>${m.borrado?'<span class="bor">Mensaje eliminado</span>':texto(m.texto)}<time>${hora(m.creado)}</time></p>${CHAT.sel===m.id&&!m.borrado?`<button class="link" data-a="chBorrar" data-id="${m.id}">Eliminar mensaje</button>`:''}</div>`; }).join('') : '<p class="meta chv">Aún no hay mensajes. Escribe el primero.</p>');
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
  A.chSel = (el,e) => { if (e.target.closest('a')) return; CHAT.sel = CHAT.sel===+el.dataset.id?0:+el.dataset.id; pintar(); };
  A.chBorrar = async el => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Seguro? Eliminar'; return; } try { await App.srv.api('chat_borrar',{id:+el.dataset.id}); CHAT.sel = 0; await traer(); } catch (x) { toast(x.message); } };
  let clave = '', enviando = false;
  A.chEnviar = async f => { const t = $('#chtx'), v = t.value.trim(); if (!v || enviando) return; if (App.vista) return toast('Vista previa: no se envió nada'); enviando = true; f.classList.add('env');
    clave ||= uid()+uid();                        // si se corta la conexión, reintentar no lo duplica
    try { await App.srv.api('chat_enviar',{sala:CHAT.sala,texto:v,clave}); clave = ''; App.ui.chTxt = ''; const n = $('#chtx'); if (n) { n.value = ''; alto(); n.focus(); } const c = $('#msgs'); if (c) c.scrollTop = c.scrollHeight; await traer(); }
    catch (e) { toast(e.code==='unavailable'?'No se envió. Revisa tu conexión y vuelve a intentar.':e.message); } enviando = false; f.classList.remove('env'); };
  document.addEventListener('input', e => { if (e.target.id==='chtx') { if (App.ui.chTxt!==e.target.value) clave = ''; App.ui.chTxt = e.target.value; alto(); } });
  document.addEventListener('keydown', e => { if (e.target.id==='chtx' && e.key==='Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); A.chEnviar(e.target.form); } });

  setInterval(() => { if (started && App.srv && CHAT.hay && enChat() && CHAT.cargado) traer(); }, 3000);
  const contar = () => { if (App.srv && !CHAT.falta && !document.hidden) estado(); };
  setInterval(contar, 20000); document.addEventListener('visibilitychange', contar);
  const espera = setInterval(() => { if (started) { clearInterval(espera); contar(); } }, 200);
}
