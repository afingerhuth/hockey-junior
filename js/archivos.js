// Fotos, videos y PDF del chat. Los archivos están en el Drive del administrador y los entrega un programa de Google.
// Cada aparato los baja una vez y los guarda. Si Google falla, el chat escrito y el resto de la app siguen igual.
const ARCH = window.ARCH = { url:'', cambio:() => {} };
{
  const MB = 1048576, PARTE = 8*MB, DIAS = 14, MAX = {foto:10*MB, video:50*MB, pdf:10*MB};
  const esperar = ms => new Promise(r => setTimeout(r,ms)), azar = ms => Math.random()*ms;
  const falla = (codigo,m) => Object.assign(new Error(m),{codigo});
  ARCH.peso = b => b<MB ? Math.max(1,Math.round(b/1024))+' KB' : (b/MB).toFixed(b<10*MB?1:0).replace('.',',')+' MB';
  ARCH.solos = () => store.get('junior-videos-solos')!==false;

  /* ---------- Lo guardado en el aparato ---------- */
  // fichas: qué archivos existen y cómo están aquí. partes: los datos sueltos (Safari en modo privado rechaza los Blob).
  // Estados: auto = se baja solo, toque = se baja si lo tocan, listo = está aquí, perdido = ya no está en Drive ni aquí.
  const F = ARCH.fichas = new Map(), memoria = new Map(), nombreBase = () => 'junior-archivos-'+App.srv.id;
  let meta = {rev:0, salas:[]}, abierta, enBase = true;
  const pide = r => new Promise((ok,no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const abrir = () => abierta ??= (async () => {
    const r = indexedDB.open(nombreBase(),1); r.onupgradeneeded = () => { r.result.createObjectStore('fichas',{keyPath:'id'}); r.result.createObjectStore('partes'); r.result.createObjectStore('meta'); };
    const db = await pide(r); db.onversionchange = () => db.close(); return db; })();
  const tx = async (tiendas,modo,f) => { const db = await abrir(); return new Promise((ok,no) => { const t = db.transaction(tiendas,modo); let r; t.oncomplete = () => ok(r?.result); t.onabort = t.onerror = () => no(r?.error||t.error||new Error('No se pudo guardar')); r = f(t); }); };
  const rango = id => IDBKeyRange.bound([id,0],[id,1e6]);
  const anotar = async f => { F.set(f.id,f); if (enBase) await tx('fichas','readwrite',t => t.objectStore('fichas').put(f)); };
  const guardarMeta = () => enBase ? tx('meta','readwrite',t => t.objectStore('meta').put(meta,'m')) : null;
  const ponerParte = async (id,n,datos) => { if (enBase) try { return await tx('partes','readwrite',t => t.objectStore('partes').put(datos,[id,n])); } catch (e) { if (e?.name==='QuotaExceededError') throw falla('LLENO','No queda espacio en este aparato'); throw falla('LLENO','Este aparato no pudo guardar el archivo'); } if (!memoria.has(id)) memoria.set(id,[]); memoria.get(id)[n] = datos; };
  const partesDe = async id => enBase ? tx('partes','readonly',t => t.objectStore('partes').getAll(rango(id))) : (memoria.get(id)||[]);
  const cuantas = async id => enBase ? tx('partes','readonly',t => t.objectStore('partes').count(rango(id))) : (memoria.get(id)||[]).length;
  const botarPartes = async id => { memoria.delete(id); if (enBase) await tx('partes','readwrite',t => t.objectStore('partes').delete(rango(id))); };
  const olvidar = async id => { await botarPartes(id); F.delete(id); if (enBase) await tx('fichas','readwrite',t => t.objectStore('fichas').delete(id)); ARCH.cambio(id); };
  let cargando; const cargar = () => cargando ??= (async () => {
    try { for (const f of await tx('fichas','readonly',t => t.objectStore('fichas').getAll())) F.set(f.id,f); meta = await tx('meta','readonly',t => t.objectStore('meta').get('m')) || meta; navigator.storage?.persist?.().catch(() => {}); }
    catch { enBase = false; } })();       // sin guardado: sirven mientras la app esté abierta
  ARCH.blob = async id => { const f = F.get(id); if (f?.estado!=='listo') return null; const p = await partesDe(id), b = new Blob(p,{type:f.mime}); if (b.size===f.bytes) return b; f.estado = 'toque'; await botarPartes(id); await anotar(f); return null; };
  ARCH.guardado = () => [...F.values()].filter(f => f.estado==='listo').reduce((a,f) => [a[0]+1,a[1]+f.bytes],[0,0]);
  ARCH.liberar = async () => { for (const f of [...F.values()]) if (f.estado==='listo'||f.estado==='auto') { await botarPartes(f.id); await anotar({...f,estado:'toque'}); ARCH.cambio(f.id); } };
  // Al cerrar sesión, o si bloquean la cuenta, no queda nada de los demás en este aparato.
  ARCH.vaciar = async () => { ARCH.url = ''; F.clear(); memoria.clear(); try { (await abierta)?.close(); } catch {} try { await Promise.race([pide(indexedDB.deleteDatabase(nombreBase())),esperar(1500)]); } catch {} };

  /* ---------- Programa de Google ---------- */
  const TRAE = {parte_subir:r => r.id||Number.isInteger(r.siguiente), parte_bajar:r => typeof r.datos==='string'&&r.bytes>0, quitar:() => true};
  async function programa(cuerpo,intentos=5){
    let token = await NUBE.token(), renovada = false;
    for (let i=1; ; i++) {
      let mal; const corte = new AbortController(), reloj = setTimeout(() => corte.abort(),150000);
      try {
        const r = await fetch(ARCH.url,{method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify({...cuerpo,token,...(i>1?{otra:true}:{})}), signal:corte.signal, credentials:'omit'});
        const j = await r.json().catch(() => null);
        if (j?.ok===true && TRAE[cuerpo.accion](j)) return j;
        if (j?.ok===false && j.codigo==='SESION' && !renovada) { renovada = true; token = await NUBE.token(token); if (token) { i--; continue; } }
        if (j?.ok===false && !['OCUPADO','FALLA'].includes(j.codigo)) throw falla(j.codigo||'FALLA', j.codigo==='NO_EXISTE'?'Falta actualizar el programa de archivos en Google':j.error||'No resultó');
        mal = falla('OCUPADO','Google está ocupado. Intenta en un rato.');
      } catch (e) { if (e.codigo) throw e; mal = falla('RED','No hay conexión con los archivos. Intenta en un rato.'); }
      finally { clearTimeout(reloj); }
      if (i>=intentos) throw mal;
      await esperar(1000*2**(i-1)+azar(1500));
    }
  }
  const a64 = b => new Promise((ok,no) => { const l = new FileReader(); l.onload = () => ok(l.result.slice(l.result.indexOf(',')+1)); l.onerror = () => no(falla('LEER','No se pudo leer el archivo')); l.readAsDataURL(b); });
  const de64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i=0;i<b.length;i++) u[i] = b.charCodeAt(i); return u.buffer; };

  /* ---------- Qué hay en mis chats ---------- */
  let sincronizando = null;
  ARCH.estado = r => {       // llega con cada consulta del chat
    ARCH.url = r.archivos||''; if (!ARCH.url) return;
    const salas = r.salas.map(s => s.id).sort();
    cargar().then(() => { if (r.arev>meta.rev || salas.join()!==meta.salas.join()) return ARCH.sincronizar(salas); mover(); });
  };
  ARCH.sincronizar = salas => sincronizando ??= (async () => {
    try {
      await cargar(); salas ||= meta.salas;
      for (const f of [...F.values()]) if (!salas.includes(f.sala)) await olvidar(f.id);           // ya no está en ese chat
      const primera = !meta.rev; let desde = salas.every(s => meta.salas.includes(s)) ? meta.rev : 0, r;
      do {
        r = await App.srv.api('chat_archivos',{desde}); desde = r.rev;
        for (const x of r.archivos) { if (x.borrado) { if (F.has(x.id)) await olvidar(x.id); continue; } if (F.has(x.id)) continue;
          await anotar({...x, estado:primera && x.creado<Date.now()-DIAS*864e5 ? 'toque' : 'auto'}); ARCH.cambio(x.id); }
        meta = {rev:Math.max(meta.rev,desde), salas}; await guardarMeta();
      } while (r.mas);
    } catch (e) { if (e?.name) enBase = enBase && !/Quota|Unknown|InvalidState/.test(e.name); } finally { sincronizando = null; mover(); }
  })();

  /* ---------- Descargas ---------- */
  const bajando = ARCH.bajando = new Map(), pausa = new Map(); let corriendo = false, frenar = 0, lleno = false;
  ARCH.bajar = id => {       // una sola descarga por archivo, aunque lo pidan varias veces
    if (bajando.has(id)) return bajando.get(id).p;
    const f = F.get(id); if (!f) return Promise.reject(falla('NO_ESTA','Archivo ya no disponible')); if (f.estado==='listo') return Promise.resolve();
    const e = {avance:0}; bajando.set(id,e);
    e.p = (async () => {
      let n = await cuantas(id), total = f.bytes;
      if (n*PARTE>=total) { await botarPartes(id); n = 0; }
      for (; n*PARTE<total; n++) {
        const r = await programa({accion:'parte_bajar', id, desde:n*PARTE}), datos = de64(r.datos); total = r.bytes;
        if (datos.byteLength!==Math.min(PARTE,total-n*PARTE)) throw falla('OCUPADO','Llegó incompleto. Intenta de nuevo.');
        if (!F.has(id)) throw falla('NO_ESTA','Archivo ya no disponible');                       // lo borraron mientras bajaba
        await ponerParte(id,n,datos); e.avance = Math.min(1,(n+1)*PARTE/total); ARCH.cambio(id);
      }
      await anotar({...f, bytes:total, estado:'listo'}); lleno = false;
    })().catch(async x => { if (x.codigo==='NO_ESTA' && F.has(id)) { await botarPartes(id); await anotar({...f,estado:'perdido'}); } throw x; })
      .finally(() => { bajando.delete(id); ARCH.cambio(id); });
    ARCH.cambio(id); return e.p;
  };
  const ORDEN = {foto:0,pdf:1,video:2};
  const cola = () => [...F.values()].filter(f => f.estado==='auto' && !bajando.has(f.id) && (pausa.get(f.id)||0)<Date.now() && (f.tipo!=='video'||ARCH.solos())).sort((a,b) => ORDEN[a.tipo]-ORDEN[b.tipo] || b.creado-a.creado);
  // De a poco: espera un rato al azar para que no pidan todos los teléfonos a la vez, primero fotos y al final videos.
  async function mover(){
    if (corriendo || lleno || document.hidden || !ARCH.url || !cola().length) return; corriendo = true;
    const trabajo = async () => {
      await esperar(azar(ARCH.calma));
      const uno = async () => { for (let f; !document.hidden && !lleno && ARCH.url && (f = cola()[0]); ) {
        if (frenar>Date.now()) await esperar(frenar-Date.now()+azar(5000));
        try { await ARCH.bajar(f.id); } catch (e) { if (e.codigo==='LLENO') lleno = true; else if (e.codigo!=='NO_ESTA') { pausa.set(f.id,Date.now()+3e5+azar(3e5)); frenar = Date.now()+15000; } }
        await esperar(f.tipo==='video' ? 1000+azar(ARCH.calma/2) : 200+azar(600));
      } };
      const segundo = async () => { if (cola().filter(f => f.tipo==='foto').length>1) await uno(); };
      await Promise.all([uno(),segundo()]);
    };
    try { if (navigator.locks) await navigator.locks.request('junior-descargas',{ifAvailable:true},l => l ? trabajo() : null); else await trabajo(); } catch {} finally { corriendo = false; }
  }
  ARCH.calma = 12000; ARCH.mover = mover; ARCH.lleno = () => lleno;
  document.addEventListener('visibilitychange',() => { if (!document.hidden && App.srv) { mover(); quitarPendientes(); } });

  /* ---------- Preparar y subir ---------- */
  // Redibujar la foto la achica y le quita los datos ocultos, incluida la ubicación.
  async function comprimir(archivo){
    const u = URL.createObjectURL(archivo), img = new Image(); img.src = u;
    try { await img.decode(); } catch { throw falla('LEER','Este aparato no pudo abrir esa foto.'); } finally { setTimeout(() => URL.revokeObjectURL(u),1000); }
    const c = document.createElement('canvas'); let lado = 1600, calidad = .82, blob;
    for (;;) {
      const k = Math.min(1,lado/Math.max(img.naturalWidth,img.naturalHeight)); c.width = Math.max(1,Math.round(img.naturalWidth*k)); c.height = Math.max(1,Math.round(img.naturalHeight*k));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0,c.width,c.height);
      blob = await new Promise(r => c.toBlob(r,'image/jpeg',calidad)); if (!blob) throw falla('LEER','Este aparato no pudo preparar esa foto.');
      if (blob.size<=320*1024 || lado<=800) return {blob, w:c.width, h:c.height};
      if (calidad>.62) calidad -= .1; else lado -= 200;
    }
  }
  // La ubicación de un video va como texto (+12.34-056.78/) en su índice. Se cambia por ceros del mismo largo, así el video no se daña.
  async function sinUbicacion(b){
    try {
      const partes = []; let fin = 0;
      for (let p = 0; p+8<=b.size; ) {
        const c = new DataView(await b.slice(p,p+16).arrayBuffer()), tipo = String.fromCharCode(...new Uint8Array(c.buffer,4,4)); let n = c.getUint32(0);
        if (n===1 && c.byteLength>=16) n = Number(c.getBigUint64(8)); else if (n===0) n = b.size-p; if (n<8) break;
        if (['moov','meta','udta','uuid'].includes(tipo) && n<30*MB) {
          const u = new Uint8Array(await b.slice(p,p+n).arrayBuffer()), s = new TextDecoder('latin1').decode(u); let toco = false;
          for (const m of s.matchAll(/[+-]\d{1,3}\.\d+[+-]\d{1,3}\.\d+(?:[+-]\d+(?:\.\d+)?)?\//g)) { for (let i=0;i<m[0].length;i++) if (/\d/.test(m[0][i])) u[m.index+i] = 48; toco = true; }
          if (toco) { partes.push(b.slice(fin,p),u); fin = p+n; }
        }
        p += n;
      }
      return partes.length ? new Blob([...partes,b.slice(fin)],{type:b.type}) : b;
    } catch { return b; }
  }
  const tipoDe = f => { const e = (f.name||'').toLowerCase().split('.').pop(), t = f.type||''; if (t.startsWith('image/')||['jpg','jpeg','png','heic','heif','webp'].includes(e)) return ['foto','image/jpeg'];
    if (t==='application/pdf'||e==='pdf') return ['pdf','application/pdf']; if (t==='video/webm'||e==='webm') return ['video','video/webm']; if (t==='video/quicktime'||e==='mov') return ['video','video/quicktime'];
    if (t==='video/mp4'||['mp4','m4v'].includes(e)) return ['video','video/mp4']; return []; };
  // Deja el archivo listo para mandar, o explica por qué no se puede.
  ARCH.preparar = async f => {
    const [tipo,mime] = tipoDe(f); if (!tipo) throw falla('TIPO','Solo se pueden mandar fotos, videos y PDF.');
    if (tipo!=='foto' && f.size>MAX[tipo]) throw falla('GRANDE',`${tipo==='pdf'?'Ese PDF':'Ese video'} pesa ${ARCH.peso(f.size)}. El máximo es ${MAX[tipo]/MB} MB.${tipo==='video'?' Recórtalo en Fotos y vuelve a intentar.':''}`);
    if (!f.size) throw falla('LEER','Ese archivo está vacío.');
    if (tipo==='foto') return {tipo,mime,nombre:'',...await comprimir(f)};
    return {tipo, mime, nombre:tipo==='pdf'?(f.name||'Documento.pdf').slice(0,120):'', blob:tipo==='video'?await sinUbicacion(f):f};
  };
  // Sube por partes. Si se corta, sigue donde quedó.
  ARCH.subir = async (a,sala,clave,avance) => {
    let desde = 0, vueltas = 0; const total = a.blob.size;
    for (;;) {
      const r = await programa({accion:'parte_subir', sala, clave, tipo:a.tipo, mime:a.mime, bytes:total, desde, datos:await a64(a.blob.slice(desde,desde+PARTE))});
      if (r.id) { avance(1); return r.id; }
      if (r.siguiente<=desde && ++vueltas>3) throw falla('OCUPADO','No se pudo subir. Intenta de nuevo.');
      desde = r.siguiente; avance(desde/total);
    }
  };
  // Lo que mandé ya lo tengo: queda guardado sin descargarlo.
  ARCH.propio = async (id,a,sala) => { await cargar(); if (F.get(id)?.estado==='listo') return; try { for (let n=0; n*PARTE<a.blob.size; n++) await ponerParte(id,n,await a.blob.slice(n*PARTE,(n+1)*PARTE).arrayBuffer()); await anotar({id,sala,tipo:a.tipo,mime:a.mime,nombre:a.nombre,bytes:a.blob.size,creado:Date.now(),estado:'listo'}); } catch { await botarPartes(id).catch(() => {}); } ARCH.cambio(id); };

  /* ---------- Borrar de Drive ---------- */
  // Si Google no responde, queda anotado y se intenta de nuevo al abrir la app. El programa además revisa una vez al día.
  const pend = () => store.get('junior-quitar')||[];
  ARCH.quitar = async id => { if (!id) return; store.set('junior-quitar',[...new Set([...pend(),id])]); await cargar(); if (F.has(id)) await olvidar(id); quitarPendientes(); };
  let quitando = false;
  async function quitarPendientes(){ if (quitando || !ARCH.url) return; quitando = true; try { for (const id of pend()) { try { await programa({accion:'quitar',id},3); } catch (e) { if (e.codigo!=='SIN_PERMISO') break; } store.set('junior-quitar',pend().filter(x => x!==id)); } } finally { quitando = false; } }
  const espera = setInterval(() => { if (ARCH.url) { clearInterval(espera); quitarPendientes(); setInterval(mover,60000); } },1000);
}
