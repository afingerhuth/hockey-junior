// Entrada con mail y contraseña, y creación de la cuenta desde el enlace personal.
const caja = document.querySelector('section'), ver = (id, si) => { document.getElementById(id).hidden = !si; }, err = t => { const e = document.getElementById('err'); e.textContent = t||''; e.hidden = !t; if (t) e.scrollIntoView({block:'nearest'}); };
document.getElementById('priv').innerHTML = PRIVACIDAD;
const enlace = new URLSearchParams(location.hash.slice(1)).get('i');
const traducir = e => e.http===429 ? 'Demasiados intentos. Espera unos minutos y vuelve a probar.' : e.cual==='invalid_credentials' ? 'El mail o la contraseña no son correctos.' : e.cual==='user_already_exists'||e.cual==='email_exists' ? 'Ese mail ya tiene otra cuenta.' : e.cual==='email_address_invalid' ? 'Revisa el mail.' : e.cual==='weak_password' ? 'Esa contraseña es muy fácil. Elige otra.' : e.message;
const con = (id, f) => document.getElementById(id).addEventListener('submit', async ev => { ev.preventDefault(); const b = ev.target.querySelector('button'); b.disabled = true; err(); try { await f(Object.fromEntries(new FormData(ev.target))); } catch (e) { err(traducir(e)); } b.disabled = false; });
con('entrar', async v => { await NUBE.entrar(v.mail.trim().toLowerCase(), v.clave); try { await NUBE.rpc('yo'); } catch (e) { await NUBE.salir(); throw e.message==='SIN_CUENTA' ? new Error('Tu cuenta no está activa. Habla con el cuerpo técnico.') : e; } location.replace('index.html'); });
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
