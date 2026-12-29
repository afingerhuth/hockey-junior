// Archivos del chat de la app de la selección junior.
// Recibe, entrega y borra archivos en una carpeta privada de este Drive. No comparte nada con nadie.
// Antes de cada acción pregunta a Supabase, con la sesión de la persona, si tiene permiso en ese chat.
// No contiene claves secretas: la de Supabase es la pública, la misma de js/config.js.
const SUPABASE = 'https://jgxuspppouzaojsrdkwo.supabase.co';
const CLAVE_PUBLICA = 'sb_publishable_HVRVdgUeDnnbKPgCfxE8iQ_6wsVxhEK';
const CARPETA = 'Archivos del chat (app selección junior)';
const MB = 1024 * 1024;

const TOPE_TOTAL = 4096 * MB;                                    // 4 GB. Al pasarlo se borra lo más antiguo. Para cambiarlo, cambia este número.
const MAXIMO = { foto: 10 * MB, video: 50 * MB, pdf: 10 * MB };  // por archivo

const PARTE = 8 * MB;                                            // Google no acepta 50 MB de una vez: van por partes
const MIMES = { foto: ['image/jpeg'], video: ['video/mp4', 'video/quicktime', 'video/webm'], pdf: ['application/pdf'] };
const DRIVE = 'https://www.googleapis.com/drive/v3/files/';
const DIA = 24 * 3600 * 1000;

// Ejecutar una vez a mano: pide los permisos, crea la carpeta y prueba con un archivo de 9 MB que después borra.
function instalar() {
  UrlFetchApp.fetch(SUPABASE + '/auth/v1/health', { headers: { apikey: CLAVE_PUBLICA }, muteHttpExceptions: true });
  carpeta_();
  const total = PARTE + MB, trozo = n => { const b = []; for (let i = 0; i < n; i++) b.push(i % 100); return b; };
  const s = { uri: abrir_('prueba de instalación', 'application/pdf', total, { sala: 'prueba' }), bytes: total };
  const uno = poner_(s, 0, trozo(PARTE));
  if (uno.siguiente !== PARTE) throw new Error('Falló la primera parte: ' + JSON.stringify(uno));
  const dos = poner_(s, PARTE, trozo(MB));
  if (!dos.id) throw new Error('Falló la segunda parte: ' + JSON.stringify(dos));
  try {
    const f = ficha_(dos.id), a = leer_(dos.id, 0, PARTE), b = leer_(dos.id, PARTE, total);
    if (f.sala !== 'prueba' || f.bytes !== total || a.length !== PARTE || b.length !== MB || a[57] !== 57 || b[199] !== 99) throw new Error('El archivo no volvió igual');
  } finally { Drive.Files.remove(dos.id); }
  console.log('Todo bien: el programa sube, baja y borra. Ahora publica la versión nueva.');
}

function doGet() { return responder_({ ok: true, programa: 'archivos-chat', version: 2 }); }

function doPost(e) {
  try {
    const p = JSON.parse(e.postData.contents);
    const f = { parte_subir: subir_, parte_bajar: bajar_, quitar: quitar_ }[p.accion];
    if (!f) throw error_('NO_EXISTE', 'Acción desconocida');
    const r = f(p); r.ok = true;
    return responder_(r);
  } catch (x) {
    console.error(x && x.stack || x);
    return responder_({ ok: false, codigo: x.codigo || 'FALLA', error: x.codigo ? x.message : 'El programa de archivos falló' });
  }
}

/* ---------- Permiso ---------- */
function permiso_(token, pregunta) {
  if (typeof token !== 'string' || !token) throw error_('SESION', 'Falta la sesión');
  const r = UrlFetchApp.fetch(SUPABASE + '/rest/v1/rpc/archivo_permiso', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: CLAVE_PUBLICA, Authorization: 'Bearer ' + token }, payload: JSON.stringify({ p: pregunta }) });
  const c = r.getResponseCode();
  if (c === 401) throw error_('SESION', 'La sesión venció');
  if (c === 404) throw error_('FALTA_SQL', 'Falta instalar la Parte 2 en Supabase');
  if (c === 429 || c >= 500) throw error_('OCUPADO', 'Supabase está ocupado');
  const j = c === 200 ? JSON.parse(r.getContentText()) : {};
  if (j.ok !== true) throw j.codigo === 'NO_ESTA' ? error_('NO_ESTA', 'El archivo ya no está') : error_('SIN_PERMISO', 'No tienes permiso en ese chat');
  return j;
}

/* ---------- Subir, por partes ---------- */
function subir_(p) {
  if (!MIMES[p.tipo] || MIMES[p.tipo].indexOf(p.mime) < 0) throw error_('TIPO', 'Ese tipo de archivo no se puede mandar');
  if (!entero_(p.bytes) || p.bytes < 1 || p.bytes > MAXIMO[p.tipo]) throw error_('GRANDE', 'El archivo pesa demasiado');
  if (!/^[A-Za-z0-9-]{8,60}$/.test(p.clave) || !entero_(p.desde) || p.desde < 0 || p.desde >= p.bytes || typeof p.datos !== 'string' || p.datos.length > PARTE * 4 / 3 + 8) throw error_('PEDIDO', 'Pedido no válido');
  const quien = permiso_(p.token, { accion: 'subir', sala: p.sala });
  const cache = CacheService.getScriptCache(), k = 's:' + quien.cuenta + ':' + p.clave;
  let s = JSON.parse(cache.get(k) || 'null');
  if (s && (s.sala !== p.sala || s.mime !== p.mime || s.bytes !== p.bytes)) throw error_('PEDIDO', 'Pedido no válido');
  if (s && s.id) return { id: s.id };                            // reintento de algo que ya había terminado
  const datos = Utilities.base64Decode(p.datos), hasta = p.desde + datos.length;
  if (hasta > p.bytes || datos.length > PARTE || !datos.length || (hasta < p.bytes && datos.length % 262144)) throw error_('PEDIDO', 'Pedido no válido');
  let r;
  if (!s) {
    if (p.desde) return { siguiente: 0 };                        // se perdió la subida: de nuevo desde el principio
    if (!firma_(p.tipo, datos)) throw error_('TIPO', 'Ese archivo no es lo que dice ser');
    hacerEspacio_(p.bytes, p.token);
    s = { sala: p.sala, mime: p.mime, bytes: p.bytes, uri: abrir_(new Date().toISOString() + ' ' + p.sala, p.mime, p.bytes, { sala: p.sala, cuenta: String(quien.cuenta) }) };
    cache.put(k, JSON.stringify(s), 21600);
  } else if (p.otra) {                                           // antes de repetir una parte, mira si había llegado
    r = estado_(s);
    if (!r.id && r.siguiente === p.desde) r = null;
  }
  r = r || poner_(s, p.desde, datos);
  if (r.perdida) { cache.remove(k); return { siguiente: 0 }; }
  if (r.id) { s.id = r.id; delete s.uri; cache.put(k, JSON.stringify(s), 21600); }
  return r;
}

// Lo que dice ser tiene que calzar con cómo empieza el archivo.
function firma_(tipo, b) {
  const u = i => b[i] & 255, t = (i, x) => x.split('').every((c, n) => u(i + n) === c.charCodeAt(0));
  if (tipo === 'foto') return u(0) === 0xFF && u(1) === 0xD8 && u(2) === 0xFF;
  if (tipo === 'pdf') return t(0, '%PDF');
  return ['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip'].some(x => t(4, x)) || (u(0) === 0x1A && u(1) === 0x45 && u(2) === 0xDF && u(3) === 0xA3);
}

// La dirección de subida queda solo aquí: la app nunca la ve.
function abrir_(nombre, mime, bytes, propiedades) {
  const r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id', { method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true,
    headers: Object.assign(auth_(), { 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(bytes) }), payload: JSON.stringify({ name: nombre, parents: [carpeta_()], appProperties: propiedades }) });
  const uri = cabecera_(r, 'location');
  if (r.getResponseCode() !== 200 || !uri) throw falloDrive_(r);
  return uri;
}

function poner_(s, desde, datos) {
  return avance_(UrlFetchApp.fetch(s.uri, { method: 'put', contentType: 'application/octet-stream', payload: datos, muteHttpExceptions: true, followRedirects: false,
    headers: { 'Content-Range': 'bytes ' + desde + '-' + (desde + datos.length - 1) + '/' + s.bytes } }));
}
function estado_(s) {
  return avance_(UrlFetchApp.fetch(s.uri, { method: 'put', payload: '', muteHttpExceptions: true, followRedirects: false, headers: { 'Content-Range': 'bytes */' + s.bytes } }));
}
function avance_(r) {
  const c = r.getResponseCode();
  if (c === 200 || c === 201) return { id: JSON.parse(r.getContentText()).id };
  if (c === 308) { const m = /-(\d+)$/.exec(cabecera_(r, 'range') || ''); return { siguiente: m ? Number(m[1]) + 1 : 0 }; }
  if (c === 404 || c === 410) return { perdida: true };
  throw falloDrive_(r);
}

/* ---------- Bajar, por partes ---------- */
function bajar_(p) {
  if (!entero_(p.desde) || p.desde < 0 || p.desde % PARTE) throw error_('PEDIDO', 'Pedido no válido');
  const permiso = permiso_(p.token, { accion: 'bajar', archivo: p.id });
  const f = ficha_(p.id);
  if (f.sala !== permiso.sala) throw error_('SIN_PERMISO', 'No tienes permiso en ese chat');
  if (p.desde >= f.bytes) throw error_('PEDIDO', 'Pedido no válido');
  return { datos: Utilities.base64Encode(leer_(p.id, p.desde, Math.min(f.bytes, p.desde + PARTE))), bytes: f.bytes, mime: f.mime, parte: PARTE };
}

function leer_(id, desde, hasta) {
  const r = UrlFetchApp.fetch(DRIVE + id + '?alt=media', { headers: Object.assign(auth_(), { Range: 'bytes=' + desde + '-' + (hasta - 1) }), muteHttpExceptions: true });
  if (r.getResponseCode() === 404) { CacheService.getScriptCache().remove('f:' + id); throw error_('NO_ESTA', 'El archivo ya no está'); }
  if (r.getResponseCode() !== 206 && r.getResponseCode() !== 200) throw falloDrive_(r);
  const b = r.getContent();
  if (b.length !== hasta - desde) throw error_('OCUPADO', 'Drive entregó el archivo incompleto');
  return b;
}

// Datos propios del archivo, tomados de Drive y no de lo que diga la app.
function ficha_(id) {
  if (!/^[\w-]{10,100}$/.test(id)) throw error_('NO_ESTA', 'El archivo ya no está');
  const cache = CacheService.getScriptCache(), hay = cache.get('f:' + id);
  if (hay) return JSON.parse(hay);
  let a;
  try { a = Drive.Files.get(id, { fields: 'mimeType,size,parents,appProperties,trashed' }); }
  catch (x) { throw noEsta_(x) ? error_('NO_ESTA', 'El archivo ya no está') : error_('OCUPADO', 'Drive no respondió'); }
  if (a.trashed || (a.parents || []).indexOf(carpeta_()) < 0) throw error_('NO_ESTA', 'El archivo ya no está');
  const f = { sala: (a.appProperties || {}).sala, bytes: Number(a.size), mime: a.mimeType };
  cache.put('f:' + id, JSON.stringify(f), 21600);
  return f;
}

/* ---------- Borrar ---------- */
// Solo si Supabase confirma que su mensaje ya fue eliminado.
function quitar_(p) {
  permiso_(p.token, { accion: 'quitar', archivo: p.id });
  let f;
  try { f = ficha_(p.id); } catch (x) { if (x.codigo === 'NO_ESTA') return {}; throw x; }
  if (!eliminar_(p.id)) throw error_('OCUPADO', 'Drive no respondió');
  conCandado_(() => { const prop = PropertiesService.getScriptProperties(); prop.setProperty('total', String(Math.max(0, Number(prop.getProperty('total') || 0) - f.bytes))); });
  return {};
}

function eliminar_(id) {
  try { Drive.Files.remove(id); } catch (x) { if (!noEsta_(x)) { console.error(x); return false; } }
  CacheService.getScriptCache().remove('f:' + id);
  return true;
}

// Reserva lugar para lo que viene. Al llegar al tope, y una vez al día, cuenta de verdad lo que hay,
// quita lo que quedó suelto y borra lo más antiguo.
function hacerEspacio_(bytes, token) {
  conCandado_(() => {
    const prop = PropertiesService.getScriptProperties();
    let total = Number(prop.getProperty('total') || 0);
    if (total + bytes > TOPE_TOTAL || Date.now() - Number(prop.getProperty('contado') || 0) > DIA) {
      let l = todos_(); const ids = l.map(a => a.id).slice(0, 20000);
      const s = permiso_(token, { accion: 'sobran', ids: ids }), borrados = new Set(s.borrados), vigentes = new Set(s.vigentes), vistos = new Set(ids);
      const suelto = a => borrados.has(a.id) || (vistos.has(a.id) && !vigentes.has(a.id) && Date.now() - a.creado > DIA);   // subido hace más de un día, sin mensaje
      l = l.filter(a => !(suelto(a) && eliminar_(a.id)));
      total = l.reduce((t, a) => t + a.bytes, 0);
      for (const a of l) { if (total + bytes <= TOPE_TOTAL) break; if (eliminar_(a.id)) total -= a.bytes; }
      if (total + bytes > TOPE_TOTAL) throw error_('OCUPADO', 'No se pudo hacer espacio');
      prop.setProperty('contado', String(Date.now()));
    }
    prop.setProperty('total', String(total + bytes));
  });
}

function todos_() {                                              // del más antiguo al más nuevo
  const l = []; let pagina;
  do {
    const r = Drive.Files.list({ q: "'" + carpeta_() + "' in parents and trashed=false", orderBy: 'createdTime', pageSize: 1000, pageToken: pagina, fields: 'nextPageToken,files(id,size,createdTime)' });
    (r.files || []).forEach(a => l.push({ id: a.id, bytes: Number(a.size || 0), creado: new Date(a.createdTime).getTime() }));
    pagina = r.nextPageToken;
  } while (pagina);
  return l;
}

/* ---------- Ayudas ---------- */
// La carpeta se crea una sola vez y queda privada (solo su dueño).
function carpeta_() {
  const prop = PropertiesService.getScriptProperties(), id = prop.getProperty('carpeta');
  if (id) return id;
  return conCandado_(() => {
    let c = prop.getProperty('carpeta');
    if (!c) { c = Drive.Files.create({ name: CARPETA, mimeType: 'application/vnd.google-apps.folder' }, null, { fields: 'id' }).id; prop.setProperty('carpeta', c); }
    return c;
  });
}

function conCandado_(f) {
  const candado = LockService.getScriptLock();
  if (!candado.tryLock(25000)) throw error_('OCUPADO', 'Hay otras subidas en curso');
  try { return f(); } finally { candado.releaseLock(); }
}

function falloDrive_(r) {
  const t = r.getContentText().slice(0, 500);
  console.error('Drive ' + r.getResponseCode() + ' ' + t);
  return /storageQuotaExceeded/.test(t) ? error_('SIN_ESPACIO', 'No queda espacio en el Drive del administrador') : error_('OCUPADO', 'Drive no respondió (' + r.getResponseCode() + ')');
}
function noEsta_(x) { return /not found|no se encontr/i.test(String(x && x.message)); }
function cabecera_(r, nombre) { const h = r.getAllHeaders(); for (const k in h) if (k.toLowerCase() === nombre) return String(h[k]); }
function auth_() { return { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }; }
function entero_(n) { return typeof n === 'number' && Math.floor(n) === n; }
function error_(codigo, mensaje) { const e = new Error(mensaje); e.codigo = codigo; return e; }
function responder_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
