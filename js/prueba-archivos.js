// Prueba chica de archivos en Google Drive: mide cuánto demora subir y bajar. No toca la app.
const $ = q => document.querySelector(q), MAX = 10*1024*1024;
const log = t => { const l = $('#log'); l.value += t+'\n'; l.scrollTop = l.scrollHeight; };
const seg = ms => (ms/1000).toFixed(1).replace('.',',')+' s', mb = b => b<1e6 ? Math.round(b/1024)+' KB' : (b/1048576).toFixed(1).replace('.',',')+' MB';
const err = t => { $('#err').textContent = t||''; $('#err').hidden = !t; };
const esperar = ms => new Promise(r => setTimeout(r, ms));
const memoria = { get:k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set:(k,v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const subidos = memoria.get('prueba-subidos') || {};

// La sesión vigente. NUBE la renueva sola al pedir cualquier dato.
async function sesion(){ await NUBE.rpc('yo'); return JSON.parse(localStorage.getItem('junior-sesion')).a; }

// Pide al programa de Google. Si está ocupado o falla la red, reintenta esperando cada vez más.
async function programa(cuerpo){
  const url = $('#url').value.trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) throw new Error('Pega primero la dirección del programa (paso 1).');
  const token = await sesion(), fallas = [];
  for (let intento=1; ; intento++) {
    let falla;
    try {
      const corte = new AbortController(), reloj = setTimeout(() => corte.abort(), 120000);
      try {
        const r = await fetch(url, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify({...cuerpo, token}), signal:corte.signal, credentials:'omit'});
        const texto = await r.text(); let j; try { j = JSON.parse(texto); } catch {}
        if (j?.ok) return {...j, intentos:intento, fallas};
        if (j && j.codigo!=='OCUPADO' && j.codigo!=='FALLA') throw Object.assign(new Error(j.error), {final:true});
        falla = j ? j.error : 'Google respondió '+r.status+' sin datos';
      } finally { clearTimeout(reloj); }
    } catch (e) { if (e.final) throw e; falla = e.name==='AbortError' ? 'pasaron 2 minutos sin respuesta' : 'sin conexión con Google ('+e.message+')'; }
    fallas.push(falla);
    if (intento===5) throw new Error('No resultó en 5 intentos: '+falla);
    await esperar(1000*2**(intento-1) + Math.random()*1500);
  }
}

const a64 = blob => new Promise((ok,no) => { const l = new FileReader(); l.onload = () => ok(l.result.slice(l.result.indexOf(',')+1)); l.onerror = () => no(l.error); l.readAsDataURL(blob); });
const de64 = (s,tipo) => { const b = atob(s), u = new Uint8Array(b.length); for (let i=0;i<b.length;i++) u[i] = b.charCodeAt(i); return new Blob([u], {type:tipo}); };

// Redibujar la foto la achica y le quita los datos ocultos, incluida la ubicación.
async function comprimir(archivo){
  const u = URL.createObjectURL(archivo), img = new Image(); img.src = u;
  try { await img.decode(); } catch { throw new Error('Este aparato no pudo abrir esa foto.'); } finally { URL.revokeObjectURL(u); }
  const c = document.createElement('canvas'); let lado = 1600, calidad = .82, blob;
  for (;;) {
    const f = Math.min(1, lado/Math.max(img.naturalWidth, img.naturalHeight));
    c.width = Math.round(img.naturalWidth*f); c.height = Math.round(img.naturalHeight*f); c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    blob = await new Promise(r => c.toBlob(r,'image/jpeg',calidad));
    if (blob.size<=320*1024 || lado<=800) return blob;
    if (calidad>.62) calidad -= .1; else lado -= 200;
  }
}

/* Lo descargado queda guardado en el aparato (IndexedDB). */
const base = new Promise((ok,no) => { const r = indexedDB.open('prueba-archivos',1); r.onupgradeneeded = () => r.result.createObjectStore('a'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tienda = async (modo,f) => { const db = await base; return new Promise((ok,no) => { const t = db.transaction('a',modo), r = f(t.objectStore('a')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
const contar = () => tienda('readonly', s => s.count()).then(n => $('#guardados').textContent = 'Archivos guardados en este aparato: '+n+'. Lo ya guardado no se vuelve a bajar.').catch(() => $('#guardados').textContent = 'Este navegador no deja guardar archivos en el aparato.');

async function subir(cual, blob){
  log('Subiendo '+cual+' ('+mb(blob.size)+')…');
  const t = performance.now(), datos = await a64(blob);
  const r = await programa({accion:'subir', sala:'equipo', tipo:blob.type||'application/octet-stream', clave:Date.now().toString(36)+Math.random().toString(36).slice(2,8), datos});
  log(`  Subida ${cual}: ${seg(performance.now()-t)} (permiso ${seg(r.msPermiso)}, Drive ${seg(r.msDrive)}, intentos ${r.intentos})`);
  subidos[cual] = {id:r.id, bytes:blob.size}; memoria.set('prueba-subidos', subidos);
}

async function bajar(cual){
  const a = subidos[cual]; if (!a) throw new Error('Primero sube '+(cual==='foto'?'la foto':'el video')+'.');
  const t = performance.now();
  let blob = await tienda('readonly', s => s.get(a.id)).catch(() => null);
  if (blob) log(`  ${cual}: ya estaba en el aparato, no se descargó (${seg(performance.now()-t)})`);
  else {
    $('#vista').textContent = 'Descargando…';
    const r = await programa({accion:'bajar', id:a.id}); blob = de64(r.datos, r.tipo);
    log(`  Descarga ${cual} (${mb(blob.size)}): ${seg(performance.now()-t)} (permiso ${seg(r.msPermiso)}, Drive ${seg(r.msDrive)}, total en Google ${seg(r.msTotal)}, intentos ${r.intentos})`);
    await tienda('readwrite', s => s.put(blob, a.id)).then(() => log('  Guardado en el aparato: sí'), e => log('  Guardado en el aparato: NO ('+e?.message+')'));
    contar();
  }
  const v = $('#vista'); v.textContent = '';
  if (blob.type.startsWith('image/') || blob.type.startsWith('video/')) { const m = document.createElement(blob.type.startsWith('image/')?'img':'video'); m.src = URL.createObjectURL(blob); m.controls = true; m.playsInline = true; m.alt = 'Foto descargada'; m.onerror = () => log('  Este aparato no puede mostrar el archivo.'); v.append(m); }
}

// Cada descarga es real: no se usa lo guardado.
async function varias(cual, n){
  const a = subidos[cual]; if (!a) throw new Error('Primero sube '+(cual==='foto'?'la foto':'el video')+'.');
  log(`${n} descargas de ${cual} a la vez…`);
  const t = performance.now(), tiempos = [], malas = [], motivos = {}; let reintentadas = 0;
  await Promise.all(Array.from({length:n}, async () => {
    try { const r = await programa({accion:'bajar', id:a.id}); tiempos.push(performance.now()-t); if (r.intentos>1) reintentadas++; r.fallas.forEach(f => motivos[f] = (motivos[f]||0)+1); }
    catch (e) { malas.push(e.message); motivos[e.message] = (motivos[e.message]||0)+1; }
    $('#vista').textContent = `Descargando… ${tiempos.length+malas.length} de ${n}`;
  }));
  $('#vista').textContent = '';
  tiempos.sort((x,y) => x-y);
  log(`  Llegaron ${tiempos.length} de ${n} en ${seg(performance.now()-t)}. ${tiempos.length?`Primera ${seg(tiempos[0])}, la del medio ${seg(tiempos[tiempos.length>>1])}, última ${seg(tiempos.at(-1))}.`:''}`);
  log(`  Necesitaron reintento: ${reintentadas}. Fallaron del todo: ${malas.length}.`);
  for (const [m,c] of Object.entries(motivos)) log(`  ${c} × ${m}`);
}

let ocupado = false;
async function tarea(f){
  if (ocupado) return; ocupado = true; err();
  const botones = document.querySelectorAll('#todo button, #todo input[type=file]'); botones.forEach(b => b.disabled = true);
  try { await f(); } catch (e) { err(e.message); log('  ERROR: '+e.message); $('#vista').textContent = ''; }
  botones.forEach(b => b.disabled = false); ocupado = false;
}

$('#url').value = memoria.get('prueba-url') || '';
$('#url').addEventListener('change', e => memoria.set('prueba-url', e.target.value.trim()));
$('#foto').addEventListener('change', e => { const f = e.target.files[0]; if (f) tarea(async () => { const t = performance.now(), b = await comprimir(f); log(`Foto comprimida de ${mb(f.size)} a ${mb(b.size)} en ${seg(performance.now()-t)}`); await subir('foto', b); }); e.target.value = ''; });
$('#video').addEventListener('change', e => { const f = e.target.files[0]; if (f) tarea(async () => { if (f.size>MAX) throw new Error('Ese video pesa '+mb(f.size)+'. El máximo es 10 MB.'); await subir('video', f); }); e.target.value = ''; });
$('#relleno').addEventListener('click', () => tarea(async () => { const u = new Uint8Array(MAX); for (let i=0;i<MAX;i+=65536) crypto.getRandomValues(u.subarray(i,i+65536)); await subir('video', new Blob([u], {type:'application/octet-stream'})); }));
$('#b-foto').addEventListener('click', () => tarea(() => bajar('foto')));
$('#b-video').addEventListener('click', () => tarea(() => bajar('video')));
document.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', () => tarea(() => varias(b.dataset.v, +b.dataset.n))));
$('#copiar').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#log').value); $('#copiar').textContent = 'Copiado'; } catch { $('#log').select(); } });
$('#limpiar').addEventListener('click', () => tarea(async () => {
  const r = await programa({accion:'limpiar'}); log('Borrados de Drive: '+r.borrados);
  for (const k in subidos) delete subidos[k]; memoria.set('prueba-subidos', subidos);
  await tienda('readwrite', s => s.clear()); contar();
}));

function abrir(){ $('#entrar').hidden = true; $('#todo').hidden = false; contar(); log('Aparato: '+navigator.userAgent); }
$('#entrar').addEventListener('submit', async e => { e.preventDefault(); err(); const v = Object.fromEntries(new FormData(e.target)); try { await NUBE.entrar(v.mail.trim().toLowerCase(), v.clave); await NUBE.rpc('yo'); abrir(); } catch (x) { err(x.message); } });
NUBE.hay() ? abrir() : $('#entrar').hidden = false;
