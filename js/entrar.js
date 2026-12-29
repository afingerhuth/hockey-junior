// Entrada con mail y contraseña, y creación de la cuenta desde el enlace personal.
const caja = document.querySelector('section'), ver = (id, si) => { document.getElementById(id).hidden = !si; }, err = t => { const e = document.getElementById('err'); e.textContent = t||''; e.hidden = !t; if (t) e.scrollIntoView({block:'nearest'}); };
document.getElementById('priv').innerHTML = PRIVACIDAD; document.getElementById('priv1').innerHTML = PRIVACIDAD;
const enlace = new URLSearchParams(location.hash.slice(1)).get('i');
const traducir = e => e.http===429 ? 'Demasiados intentos. Espera unos minutos y vuelve a probar.' : e.cual==='invalid_credentials' ? 'El mail o la contraseña no son correctos.' : e.cual==='user_already_exists'||e.cual==='email_exists' ? 'Ese mail ya tiene otra cuenta.' : e.cual==='email_address_invalid' ? 'Revisa el mail.' : e.cual==='weak_password' ? 'Esa contraseña es muy fácil. Elige otra.' : e.cual==='PGRST202' ? 'Todavía no se puede entrar con usuario. Usa tu mail o tu enlace.' : e.message;
const con = (id, f) => document.getElementById(id).addEventListener('submit', async ev => { ev.preventDefault(); const b = ev.target.querySelector('button'); b.disabled = true; err(); try { await f(Object.fromEntries(new FormData(ev.target))); } catch (e) { err(traducir(e)); } b.disabled = false; });
const ESPERA = 'Demasiados intentos. Espera 15 minutos y vuelve a probar.', NO = 'El usuario o la contraseña no son correctos.';
let primera = null;                                   // usuario y clave temporal que ya se comprobaron
const activa = async () => { try { await NUBE.rpc('yo'); } catch (e) { await NUBE.salir(); throw e.message==='SIN_CUENTA' ? new Error('Tu cuenta no está activa. Habla con el cuerpo técnico.') : e; } location.replace('index.html'); };
con('entrar', async v => {
  const u = v.mail.trim().toLowerCase();
  if (u.includes('@')) { await NUBE.entrar(u, v.clave); return activa(); }
  const {mail} = await NUBE.rpc('acceso_direccion',{usuario:u},true);
  try { await NUBE.entrar(mail, v.clave); return activa(); } catch (e) { if (e.cual!=='invalid_credentials') throw e; }
  const x = await NUBE.rpc('acceso_probar',{usuario:u, temporal:v.clave},true);      // ¿es una clave temporal?
  if (!x.ok) throw new Error(x.esperar ? ESPERA : NO);
  primera = {usuario:u, temporal:v.clave}; document.getElementById('hola1').textContent = 'Hola, '+x.nombre; document.querySelector('#primera [name=usuario]').value = x.usuario;
  ver('p-entrar', false); ver('p-primera', true);
});
const mal = x => new Error(x.esperar ? ESPERA : x.error==='ocupado' ? 'Ese usuario ya está en uso. Elige otro.' : x.error==='formato' ? 'El usuario lleva de 3 a 30 letras o números, sin tildes ni espacios.' : 'Esa clave temporal ya no sirve. Pide una nueva al cuerpo técnico.');
con('primera', async v => {
  if (v.clave.length<10) throw new Error('La contraseña necesita al menos 10 caracteres.'); if (v.clave!==v.clave2) throw new Error('Las dos contraseñas no son iguales.');
  const d = {...primera, nuevo:v.usuario.trim().toLowerCase()}, p = await NUBE.rpc('acceso_preparar', d, true); if (!p.ok) throw mal(p);
  await NUBE.salir(); await NUBE.crear(p.mail, v.clave);
  const r = await NUBE.rpc('acceso_activar', {...d, privacidad:1}); if (!r.ok) { await NUBE.salir(); throw mal(r); }
  location.replace('index.html');
});
con('crear', async v => {
  if (v.clave.length<10) throw new Error('La contraseña necesita al menos 10 caracteres.'); if (v.clave!==v.clave2) throw new Error('Las dos contraseñas no son iguales.');
  const mail = v.mail.trim().toLowerCase(); await NUBE.salir(); await NUBE.rpc('liberar',{enlace},true); await NUBE.crear(mail, v.clave); await NUBE.rpc('canjear',{enlace,privacidad:1}); location.replace('index.html');
});
(async () => {
  if (!enlace) { if (NUBE.hay()) return location.replace('index.html'); return ver('p-entrar', true); }
  try { const x = await NUBE.rpc('ver_enlace',{enlace},true); if (!x) return ver('p-vencido', true); document.getElementById('hola').textContent = 'Hola, '+x.nombre; if (x.mail) { document.querySelector('#crear [name=mail]').value = x.mail; document.getElementById('texto').textContent = 'Elige una contraseña nueva.'; } ver('p-crear', true); }
  catch (e) { err(traducir(e)); ver('p-entrar', true); }
})();
addEventListener('hashchange', () => location.reload());
