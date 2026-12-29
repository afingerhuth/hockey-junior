// Conexión con Supabase. Ofrece a la app la misma interfaz de datos que usaba en claude.ai.
const NUBE = (() => {
  const {url, clave} = window.JUNIOR_NUBE, K = 'junior-sesion'; let mem = null;
  const leer = () => { try { return JSON.parse(localStorage.getItem(K)); } catch { return mem; } };
  const dejar = s => { mem = s; try { s ? localStorage.setItem(K, JSON.stringify(s)) : localStorage.removeItem(K); } catch {} };
  const falla = (code, message, http) => Object.assign(new Error(message), {code, http});
  async function pedir(ruta, cuerpo, token, metodo='POST'){
    let r; try { r = await fetch(url+ruta, {method:metodo, headers:{apikey:clave, 'Content-Type':'application/json', ...(token?{Authorization:'Bearer '+token}:{})}, body:cuerpo?JSON.stringify(cuerpo):undefined}); } catch { throw falla('unavailable','Sin conexión',0); }
    const j = await r.json().catch(() => null); if (!r.ok) throw Object.assign(falla(r.status>=500||r.status===429?'unavailable':'invalid_argument', j?.message||j?.msg||j?.error_description||'El servidor no pudo responder', r.status), {cual:j?.error_code||j?.code}); return j;
  }
  const guardar = j => { const s = {a:j.access_token, r:j.refresh_token, v:Date.now()+(j.expires_in-60)*1000}; dejar(s); return s; };
  const turno = f => navigator.locks ? navigator.locks.request('junior-sesion', f) : f();      // una sola pestaña renueva a la vez
  async function token(viejo){
    let s = leer(); if (!s) return null; if (s.v>Date.now() && s.a!==viejo) return s.a;
    return turno(async () => { s = leer(); if (!s) return null; if (s.v>Date.now() && s.a!==viejo) return s.a;
      try { return guardar(await pedir('/auth/v1/token?grant_type=refresh_token',{refresh_token:s.r})).a; } catch (e) { if (e.http>=400 && e.http<500 && e.http!==429) { dejar(null); return null; } throw e; } });
  }
  async function rpc(f, p={}, libre=false){
    let t = await token(); if (!t && !libre) throw falla('sin_sesion','Entra de nuevo',401);
    try { return await pedir('/rest/v1/rpc/'+f,{p},t); } catch (e) { if (e.http!==401 || !t) throw e; t = await token(t); if (!t && !libre) throw falla('sin_sesion','Entra de nuevo',401); return pedir('/rest/v1/rpc/'+f,{p},t); }
  }
  return {rpc, token, hay:() => !!leer(),
    entrar: async (email,password) => guardar(await pedir('/auth/v1/token?grant_type=password',{email,password})),
    crear: async (email,password) => { const j = await pedir('/auth/v1/signup',{email,password}); if (!j.access_token) throw falla('confirmar','Falta desactivar la confirmación por mail en Supabase'); return guardar(j); },
    clave: async (email,actual,nueva) => { const s = guardar(await pedir('/auth/v1/token?grant_type=password',{email,password:actual})); await pedir('/auth/v1/user',{password:nueva},s.a,'PUT'); },
    salir: async () => { const s = leer(); dejar(null); if (s) await pedir('/auth/v1/logout?scope=local',null,s.a).catch(() => {}); }};
})();
