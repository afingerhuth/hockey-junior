// Accesos con usuario y clave temporal. Se activa cuando la base tiene la Parte 3; antes queda la pantalla de Cuentas.
// La base guarda solo la huella de cada clave. El texto queda en este aparato hasta que la persona entra, para poder mandarlo.
const CLAVES = { todas: () => store.get('junior-claves')||{}, guardar(l){ const c = this.todas(); for (const x of l) c[x.cuenta] = {usuario:x.usuario, temporal:x.temporal, vence:x.vence, creado:x.creado}; store.set('junior-claves', c); },
  limpiar(){ const c = this.todas(); for (const id in c) { const x = cuentas.find(y => y.id===+id); if (!x?.temporal || x.temporal.creado!==c[id].creado || c[id].vence<Date.now()) delete c[id]; } store.set('junior-claves', c); return c; } };
const PARTICULAS = ['de','del','la','las','los','san','santa','van','von','mc'], SEGUNDOS = ['alejandra','alejandro','alonso','andrea','andres','antonia','antonio','belen','benjamin','carolina','catalina','constanza','cristobal','elena','emilia','esteban','fernanda','fernando','francisca','francisco','ignacia','ignacio','isabel','javiera','javier','jesus','joaquin','jose','josefa','luis','magdalena','manuel','maria','martin','matias','miguel','pablo','paz','pedro','sofia','tomas','valentina','vicente','victoria'];
// nombre.apellido: es una propuesta, el administrador la corrige antes de crear.
function proponerUsuario(nombre){
  let t = String(nombre||''); if (t.includes(',')) t = t.split(',').reverse().join(' ');
  const p = []; let junta = ''; for (const w of norm(t).replace(/[^a-z0-9 ]/g,'').split(/\s+/).filter(Boolean)) { if (PARTICULAS.includes(w)) junta += w; else { p.push(junta+w); junta = ''; } }
  if (!p.length) return 'persona';
  const ap = p.length>=4 ? p[2] : p.length===3 && SEGUNDOS.includes(p[1]) ? p[2] : p[1];
  return (ap ? p[0]+'.'+ap : p[0]).slice(0,26);
}
const usuarioLibre = (base, usados) => { let u = base, n = 1; while (usados.has(u)) u = base+(++n); usados.add(u); return u; };
const mensajeAcceso = (nombre, x) => `Hola ${nombre.split(' ')[0]}, ya puedes entrar a la app de la selección: ${new URL('entrar.html', location.href).href}\nUsuario: ${x.usuario}\nClave temporal: ${x.temporal}\nSirve una vez, hasta el ${fShort(iso(new Date(x.vence)))}. Al entrar eliges tu propia contraseña.`;
const botonesEnvio = (nombre, x) => `<a class="btn" href="https://wa.me/?text=${encodeURIComponent(mensajeAcceso(nombre,x))}" target="_blank" rel="noopener" aria-label="Enviar por WhatsApp a ${esc(nombre)}">WhatsApp</a><button class="btn ghost" data-a="copiarAcceso" data-n="${esc(nombre)}" data-c="${x.cuenta}" aria-label="Copiar el mensaje de ${esc(nombre)}">Copiar</button>`;
async function copiar(t){ try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); } toast('Mensaje copiado'); }
A.copiarAcceso = el => { const x = CLAVES.todas()[el.dataset.c]; if (x) copiar(mensajeAcceso(el.dataset.n, x)); };

// Todas las personas: cuentas que existen y jugadores del plantel que aún no tienen una.
function personas(){
  const js = players(), conCuenta = new Map(cuentas.filter(c => c.jugador).map(c => [c.jugador,c]));
  return [...cuentas.filter(c => c.rol!=='jugador').map(c => ({c, nombre:c.nombre, rol:c.rol, k:'c'+c.id})), ...js.map(p => ({c:conCuenta.get(p.id), jugador:p.id, nombre:p.nombre, rol:'jugador', k:'j'+p.id}))];
}
const pendientes = staff => personas().filter(x => (x.rol!=='jugador')===staff && !x.c?.lista && x.c?.activo!==0 && !x.c?.temporal);
function filaAcceso(x, claves){
  const c = x.c, k = c && claves[c.id];
  const estado = !c?'Sin acceso':!c.activo?'Bloqueada':c.lista?(c.usuario&&!c.mail?'Usuario: '+c.usuario:c.mail)+(c.temporal?' · tiene una clave temporal sin usar':''):c.temporal?`Usuario: ${c.usuario} · clave hasta el ${fShort(iso(new Date(c.temporal.vence)))}${k?'':', creada en otro aparato'}`:'Sin clave vigente';
  return `<li class="acceso"><button data-a="persona" data-k="${esc(x.k)}"><span class="grow"><b>${esc(x.nombre)}${x.rol!=='jugador'?', '+ROLES[x.rol].toLowerCase():''}</b><span class="meta">${esc(estado)}</span></span></button>${k?`<span class="row envio">${botonesEnvio(x.nombre,{...k,cuenta:c.id})}</span>`:''}</li>`;
}
function vistaAccesos(){
  if (!cuentas) return '<h1>Accesos</h1><p class="empty">Cargando…</p>';
  const claves = CLAVES.limpiar(), ps = personas(), no = ps.filter(x => !x.c?.lista), si = ps.filter(x => x.c?.lista), np = pendientes(false).length;
  return `<div class="head"><h1>Accesos</h1></div><div class="row">${np?`<button class="btn" data-a="accesosPlantel">Crear accesos del plantel (${np})</button>`:''}${btnForm('staffAcceso','Accesos del cuerpo técnico','ghost')}</div>
  <p class="hint">La clave temporal sirve una vez y vence en 14 días. Puedes mandarla desde este aparato hasta que la persona entre.</p>
  <h2>Todavía no entran (${no.length})</h2>${no.length?`<ul class="rows">${no.map(x => filaAcceso(x,claves)).join('')}</ul>`:empty('Todos entraron.')}
  <h2>Ya entraron (${si.length})</h2>${si.length?`<ul class="rows">${si.map(x => filaAcceso(x,claves)).join('')}</ul>`:empty('Nadie todavía.')}`;
}
// Antes de crear se muestran los usuarios propuestos, para corregirlos.
let porCrear = [];
function revisarAccesos(lista){
  if (!lista.length) return toast('No hay accesos por crear');
  const usados = new Set(cuentas.filter(c => c.usuario && !lista.some(x => x.c?.id===c.id)).map(c => c.usuario));
  porCrear = lista.map(x => ({...x, fijo:!!(x.c?.lista && x.c.usuario), usuario:x.c?.usuario && (usados.add(x.c.usuario), x.c.usuario)}));
  porCrear.forEach(x => x.usuario ||= usuarioLibre(proponerUsuario(x.nombre), usados));
  dialog(`<h2>${porCrear.length===1?'Crear un acceso':`Crear ${porCrear.length} accesos`}</h2><p>Revisa los usuarios. Cada persona puede cambiar el suyo al entrar.</p><div class="usuarios">${porCrear.map((x,i) => `<div class="field"><label for="u${i}">${esc(x.nombre)}${x.rol!=='jugador'?', '+ROLES[x.rol].toLowerCase():''}</label><input id="u${i}" value="${esc(x.usuario)}" maxlength="30" autocapitalize="none" autocorrect="off" spellcheck="false" ${x.fijo?'disabled':''}></div>`).join('')}</div><div class="row end"><button class="btn ghost" data-a="close">Cancelar</button><button class="btn" data-a="crearAccesos">Crear</button></div>`);
}
A.crearAccesos = async el => {
  el.disabled = true;
  const lista = porCrear.map((x,i) => ({...(x.c?{cuenta:x.c.id}:x.jugador?{jugador:x.jugador}:{nombre:x.nombre, rol:x.rol}), usuario:$('#u'+i).value.trim().toLowerCase()}));
  try {
    const {accesos} = await App.srv.api('acceso_crear',{lista}); CLAVES.guardar(accesos); cuentas = null; closeDialog(); render(); pedirCuentas();
    if (accesos.length===1) { const x = accesos[0]; dialog(`<h2>Acceso de ${esc(x.nombre)}</h2><p>Mándaselo solo a esa persona.</p><textarea rows="6" readonly aria-label="Mensaje con el acceso">${esc(mensajeAcceso(x.nombre,x))}</textarea><div class="row">${botonesEnvio(x.nombre,x)}<span class="grow"></span><button class="btn ghost" data-a="close">Cerrar</button></div>`); }
    else toast(`${accesos.length} accesos creados. Mándalos uno por uno.`);
  } catch (e) { toast(e.message); el.disabled = false; }
};
A.accesosPlantel = () => revisarAccesos(pendientes(false));
FORMS.staffAcceso = () => ({title:'Accesos del cuerpo técnico', ok:'Seguir', fields:[{type:'note',label:`Para agregar personas, escribe una por línea: nombre y, después de una coma, su tipo (${App.srv.principal?'entrenador principal, ':''}entrenador, preparador, kine o admin). Los que ya están en la lista y no han entrado se incluyen solos.`},{k:'txt',label:'Personas nuevas',type:'textarea',rows:5,ph:'Nombre Apellido, entrenador'},{k:'rol',label:'Tipo si la línea no lo dice',type:'select',opts:tipos().filter(([k]) => k!=='jugador')}], values:{rol:'entrenador'},
  save:v => { const nuevas = []; for (const l of v.txt.split('\n').map(x => x.trim()).filter(Boolean)) { const [nombre, t=''] = l.split(/[,;\t]/).map(x => x.trim()), n = norm(t); const rol = !n ? v.rol : n.includes('principal') ? (App.srv.principal ? 'principal' : '') : n.startsWith('entren') ? 'entrenador' : n.startsWith('prep') ? 'preparador' : n.startsWith('kine') ? 'kine' : n.startsWith('admin') ? 'admin' : ''; if (!rol) { toast(`No entiendo el tipo "${t}"`); return false; } if (nombre) nuevas.push({nombre, rol}); }
    const ya = pendientes(true).filter(x => 'u'+x.c.id!==App.srv.id), lista = [...ya, ...nuevas.filter(n => !ya.some(y => norm(y.nombre)===norm(n.nombre) && y.rol===n.rol))]; if (!lista.length) { toast('Escribe al menos una persona'); return false; }
    setTimeout(() => revisarAccesos(lista)); return 'Revisa los usuarios'; }});
A.persona = el => {
  const x = personas().find(y => y.k===el.dataset.k); if (!x) return;
  const c = x.c, yo = c && 'u'+c.id===App.srv.id, k = c && CLAVES.todas()[c.id], conUsuario = c?.lista && !c.mail;
  const texto = !c?'Todavía no tiene acceso.':!c.activo?'La cuenta está bloqueada y no puede entrar.':yo?'Es tu cuenta.':c.lista?(conUsuario?`Entra con el usuario ${c.usuario}. Si olvidó la contraseña, créale una clave temporal. Conserva su ficha y su historial.`:`Entra con ${c.mail}. Si olvidó la contraseña, mándale un enlace nuevo. Con una clave temporal pasaría a entrar con usuario.`):c.temporal?'Tiene una clave temporal sin usar. Una nueva reemplaza a la anterior.':'No ha entrado.';
  const puede = !yo && (!c || c.activo);
  dialog(`<h2>${esc(x.nombre)}</h2><p>${esc(texto)}</p>${c&&c.rol!=='jugador'&&!yo?`<div class="field"><label for="crol">Tipo de usuario</label><select id="crol" data-cuenta="${c.id}">${tipos().filter(([r]) => r!=='jugador').map(([r,n]) => `<option value="${r}" ${c.rol===r?'selected':''}>${n}</option>`).join('')}</select></div>`:''}${k?`<div class="row">${botonesEnvio(x.nombre,{...k,cuenta:c.id})}</div>`:''}<div class="row">${puede?`<button class="btn ${k?'ghost':''}" data-a="accesoUno" data-k="${esc(x.k)}">${c?.lista||c?.temporal?'Crear clave temporal nueva':'Crear acceso'}</button>`:''}${puede&&!conUsuario?`<button class="btn ghost" data-a="enlace" ${c?`data-id="${c.id}"`:`data-j="${esc(x.jugador)}"`} data-n="${esc(x.nombre)}">Enlace personal</button>`:''}${c&&!yo?`<button class="btn ghost danger" data-a="bloquear" data-id="${c.id}" data-v="${c.activo?'':1}">${c.activo?'Bloquear':'Desbloquear'}</button>`:''}<span class="grow"></span><button class="btn ghost" data-a="close">Cerrar</button></div>`);
};
A.accesoUno = el => revisarAccesos(personas().filter(y => y.k===el.dataset.k));
FORMS.usuario = () => ({title:'Cambiar usuario', fields:[{k:'usuario',label:'Usuario, sin tildes ni espacios',req:1}], values:{usuario:App.srv.usuario},
  save:async v => { try { const r = await App.srv.api('cambiar_usuario',{usuario:v.usuario.toLowerCase()}); App.srv.usuario = r.usuario; return 'Ahora entras con '+r.usuario; } catch (e) { toast(e.message); return false; } }});
{ const antes = VIEWS.cuentas; VIEWS.cuentas = () => App.srv?.accesos && esAdmin() ? vistaAccesos() : antes(); }
// Al abrir la pantalla se piden de nuevo: mientras tanto alguien pudo haber entrado.
addEventListener('hashchange', () => { if (location.hash==='#cuentas') cuentas = null; });
