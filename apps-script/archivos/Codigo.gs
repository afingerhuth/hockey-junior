// Archivos del chat de la app de la selección junior. VERSIÓN DE PRUEBA.
// Recibe, entrega y borra archivos en una carpeta privada de este Drive. No comparte nada con nadie.
// No contiene claves secretas: la de Supabase es la pública, la misma de js/config.js.
const SUPABASE = 'https://jgxuspppouzaojsrdkwo.supabase.co';
const CLAVE_PUBLICA = 'sb_publishable_HVRVdgUeDnnbKPgCfxE8iQ_6wsVxhEK';
const CARPETA = 'Archivos del chat (app selección junior)';
const MAXIMO = 10 * 1024 * 1024;      // por archivo
const MAXIMO_PRUEBA = 30;             // archivos guardados a la vez durante la prueba
const TIPOS = /^(image\/jpeg|video\/(mp4|quicktime|webm)|application\/pdf|application\/octet-stream)$/;

// Ejecutar una vez a mano: pide los permisos y crea la carpeta.
function instalar() {
  UrlFetchApp.fetch(SUPABASE + '/auth/v1/health', { headers: { apikey: CLAVE_PUBLICA }, muteHttpExceptions: true });
  console.log('Listo. Carpeta: ' + carpeta_());
}

function doGet() { return responder_({ ok: true, programa: 'archivos-chat', version: 'prueba-1' }); }

function doPost(e) {
  const inicio = Date.now();
  try {
    const p = JSON.parse(e.postData.contents);
    const quien = permiso_(p.token);                    // antes de cualquier acción
    const tPermiso = Date.now() - inicio;
    const f = { subir: subir_, bajar: bajar_, borrar: borrar_, limpiar: limpiar_ }[p.accion];
    if (!f) throw error_('NO_EXISTE', 'Acción desconocida');
    const r = f(p, quien);
    r.ok = true; r.msPermiso = tPermiso; r.msTotal = Date.now() - inicio;
    return responder_(r);
  } catch (x) {
    console.error(x && x.stack || x);
    return responder_({ ok: false, codigo: x.codigo || 'FALLA', error: String(x.message || x) });
  }
}

// Pregunta a Supabase, con la sesión de la persona, si su cuenta está activa y qué chats tiene.
function permiso_(token) {
  if (typeof token !== 'string' || !token) throw error_('SIN_PERMISO', 'Falta la sesión');
  const pedir = f => ({ url: SUPABASE + '/rest/v1/rpc/' + f, method: 'post', contentType: 'application/json',
    headers: { apikey: CLAVE_PUBLICA, Authorization: 'Bearer ' + token }, payload: '{"p":{}}', muteHttpExceptions: true });
  const [yo, chat] = UrlFetchApp.fetchAll([pedir('yo'), pedir('chat_estado')]);
  for (const r of [yo, chat]) {
    const c = r.getResponseCode();
    if (c === 429 || c >= 500) throw error_('OCUPADO', 'Supabase está ocupado');
    if (c !== 200) throw error_('SIN_PERMISO', 'La cuenta no tiene permiso o la sesión venció');
  }
  return { rol: JSON.parse(yo.getContentText()).rol, salas: JSON.parse(chat.getContentText()).salas.map(s => s.id) };
}

function subir_(p, quien) {
  if (quien.rol !== 'admin') throw error_('SIN_PERMISO', 'En la prueba solo sube un administrador');
  if (quien.salas.indexOf(p.sala) < 0) throw error_('SIN_PERMISO', 'No tienes ese chat');
  if (!TIPOS.test(p.tipo)) throw error_('TIPO', 'Tipo de archivo no permitido');
  if (!/^[a-z0-9]{8,40}$/.test(p.clave)) throw error_('NO_EXISTE', 'Falta la clave del envío');
  const carpeta = carpeta_();
  const ya = Drive.Files.list({ q: "'" + carpeta + "' in parents and trashed=false and appProperties has { key='clave' and value='" + p.clave + "' }", fields: 'files(id,size)' }).files;
  if (ya && ya.length) return { id: ya[0].id, bytes: Number(ya[0].size), msDrive: 0 };   // reintento: ya estaba
  if (todos_(carpeta).length >= MAXIMO_PRUEBA) throw error_('LLENO', 'Hay demasiados archivos de prueba. Bórralos primero.');
  if (typeof p.datos !== 'string' || p.datos.length > MAXIMO * 4 / 3 + 8) throw error_('GRANDE', 'El archivo pasa de 10 MB');
  const bytes = Utilities.base64Decode(p.datos);
  if (bytes.length > MAXIMO) throw error_('GRANDE', 'El archivo pasa de 10 MB');
  const t = Date.now();
  const a = Drive.Files.create({ name: new Date().toISOString() + ' ' + p.sala, parents: [carpeta], appProperties: { sala: p.sala, clave: p.clave } },
    Utilities.newBlob(bytes, p.tipo), { fields: 'id' });
  return { id: a.id, bytes: bytes.length, msDrive: Date.now() - t };
}

function bajar_(p, quien) {
  const a = archivo_(p.id, quien);
  const t = Date.now();
  const r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + p.id + '?alt=media',
    { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw error_(r.getResponseCode() === 404 ? 'NO_EXISTE' : 'OCUPADO', 'Drive no entregó el archivo (' + r.getResponseCode() + ')');
  const tDrive = Date.now() - t;
  return { tipo: a.mimeType, datos: Utilities.base64Encode(r.getContent()), msDrive: tDrive };
}

function borrar_(p, quien) {
  if (quien.rol !== 'admin') throw error_('SIN_PERMISO', 'En la prueba solo borra un administrador');
  archivo_(p.id, quien);
  Drive.Files.remove(p.id);
  return {};
}

function limpiar_(p, quien) {
  if (quien.rol !== 'admin') throw error_('SIN_PERMISO', 'En la prueba solo borra un administrador');
  const l = todos_(carpeta_());
  l.forEach(a => Drive.Files.remove(a.id));
  return { borrados: l.length };
}

// El archivo tiene que estar en la carpeta propia y ser de un chat que la persona ve.
function archivo_(id, quien) {
  if (!/^[\w-]{10,100}$/.test(id)) throw error_('NO_EXISTE', 'Archivo desconocido');
  let a;
  try { a = Drive.Files.get(id, { fields: 'mimeType,parents,appProperties,trashed' }); }
  catch (x) { if (/not found/i.test(x.message)) throw error_('NO_EXISTE', 'El archivo ya no está'); throw error_('OCUPADO', 'Drive no respondió'); }
  if (a.trashed || (a.parents || []).indexOf(carpeta_()) < 0) throw error_('NO_EXISTE', 'El archivo ya no está');
  if (quien.salas.indexOf((a.appProperties || {}).sala) < 0) throw error_('SIN_PERMISO', 'No tienes ese chat');
  return a;
}

function todos_(carpeta) {
  return Drive.Files.list({ q: "'" + carpeta + "' in parents and trashed=false", pageSize: 100, fields: 'files(id)' }).files || [];
}

// La carpeta se crea una sola vez y queda privada (solo su dueño).
function carpeta_() {
  const prop = PropertiesService.getScriptProperties();
  let id = prop.getProperty('carpeta');
  if (id) return id;
  const candado = LockService.getScriptLock();
  candado.waitLock(20000);
  try {
    id = prop.getProperty('carpeta');
    if (!id) {
      id = Drive.Files.create({ name: CARPETA, mimeType: 'application/vnd.google-apps.folder' }, null, { fields: 'id' }).id;
      prop.setProperty('carpeta', id);
    }
    return id;
  } finally { candado.releaseLock(); }
}

function error_(codigo, mensaje) { const e = new Error(mensaje); e.codigo = codigo; return e; }
function responder_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
