// Puente entre la app y NUBE: guarda una copia en memoria y pide los cambios cada cierto rato.
if (!NUBE.hay()) location.replace('entrar.html'+location.hash);
{
  const D = {}, subs = {}, revs = {}; let desde = 0, listo = false, pidiendo = null, otra = false, fallas = 0, yo = null;
  const congelar = o => { if (o && typeof o==='object') { Object.values(o).forEach(congelar); Object.freeze(o); } return o; };
  const api = async (f,p) => { try { return await NUBE.rpc(f,p); } catch (e) { if (e.code==='sin_sesion' || e.message==='SIN_CUENTA') { if (e.message==='SIN_CUENTA') { await window.ARCH?.vaciar().catch(() => {}); await NUBE.salir(); } location.replace('entrar.html'); return new Promise(() => {}); } throw e; } };
  const uno = (c,i) => ({id:i, exists:!!D[c]?.[i], data:() => D[c]?.[i], metadata:{fromCache:false}});
  const todos = c => ({docs:Object.keys(D[c]||{}).map(i => uno(c,i)), metadata:{fromCache:false}});
  const avisar = c => (subs[c]||[]).forEach(f => f(todos(c)));
  const pedir = () => pidiendo ? (otra = true, pidiendo) : pidiendo = (async () => {
    try {
      const r = await api('cambios',{desde}), tocadas = new Set();
      if (r.desde<desde) { for (const c in D) { D[c] = {}; tocadas.add(c); } for (const k in revs) delete revs[k]; }
      for (const [c,i,d,rev] of r.docs) { if ((revs[c+'/'+i]||0)>rev) continue; D[c] ??= {}; if (d) D[c][i] = congelar(d); else delete D[c][i]; tocadas.add(c); }
      window.JUNIOR_BASE = r.parte>=1 ? 3 : r.rol ? 2 : 1;       // 1: a la base le falta instalar permisos.sql. 3: tiene la Parte 1
      if (r.rol && yo && (await yo).rol!==r.rol) return location.reload();   // le cambiaron el tipo de usuario
      desde = r.rev; fallas = 0; if (listo && App.warn) { App.warn = ''; refresh(); }
      if (!listo) { listo = true; Object.keys(subs).forEach(avisar); } else tocadas.forEach(avisar);
    } catch (e) { if (++fallas===2) { App.warn = 'Sin conexión. Lo que ves puede estar desactualizado.'; refresh(); } if (!listo) throw e; }
    finally { pidiendo = null; if (otra) { otra = false; setTimeout(pedir,50); } }
  })();
  const ciclo = () => { if (!document.hidden) pedir().catch(() => {}); };
  setInterval(ciclo, 20000); document.addEventListener('visibilitychange', ciclo); addEventListener('online', ciclo);
  const escribir = async (c,i,op,d) => { const r = await api('escribir',{ops:[{op,c,i,...(d?{d}:{})}]}); revs[c+'/'+i] = r.rev; pedir().catch(() => {}); };
  const db = {
    doc: p => { const [c,i] = p.split('/'); return {get:async () => { if (!listo) await pedir(); return uno(c,i); }, set:d => escribir(c,i,'poner',d), update:d => escribir(c,i,'mezclar',d), delete:() => escribir(c,i,'borrar')}; },
    collection: c => ({onSnapshot: f => { (subs[c] ??= []).push(f); if (listo) setTimeout(() => f(todos(c)),0); else pedir().catch(() => {}); }})
  };
  const quien = () => yo ??= api('yo');
  window.claude = {
    use: async n => n==='db' ? db : n==='user' ? {canEdit:async () => (await quien()).rol!=='jugador', id:async () => (await quien()).id, can:async () => true} : null,
    servidor: async () => { const y = await quien(); return {...y, api, pedir, enlace:t => new URL('entrar.html#i='+t, location.href).href, salir:async () => { await window.ARCH?.vaciar().catch(() => {}); await NUBE.salir(); location.replace('entrar.html'); }, clave:(a,n) => NUBE.clave(y.mail,a,n)}; }
  };
}
