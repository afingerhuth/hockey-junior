// Prueba chica del micrófono. No usa datos del equipo y no envía nada a ninguna parte. Se retira después.
(() => {
  const $ = s => document.querySelector(s), suelta = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
  const guardar = (k,v) => { try { localStorage.setItem(k,JSON.stringify(v)); } catch {} }, leer = (k,d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const registro = leer('prueba-audio',[]), apertura = leer('prueba-audio-n',0)+1; guardar('prueba-audio-n',apertura);
  const pintar = () => $('#log').textContent = registro.join('\n');
  const anotar = t => { registro.push(`${new Date().toLocaleTimeString('es-CL')}  ${t}`); while (registro.length>150) registro.shift(); guardar('prueba-audio',registro); pintar(); };
  const dice = (t,c='') => { const r = $('#res'); r.textContent = t; r.className = c; };
  const TIPOS = ['audio/mp4;codecs=mp4a.40.2','audio/webm;codecs=opus','audio/mp4','audio/webm'];
  const tipo = window.MediaRecorder && TIPOS.find(t => MediaRecorder.isTypeSupported(t));
  $('#modo').textContent = `Apertura número ${apertura}. ${suelta?'Abierta desde la pantalla de inicio.':'Abierta en el navegador.'}`;
  anotar(`--- apertura ${apertura} · ${suelta?'pantalla de inicio':'navegador'} · ${navigator.userAgent}`);
  anotar('graba en: '+(window.MediaRecorder ? TIPOS.filter(t => MediaRecorder.isTypeSupported(t)).join(' | ')||'ninguno' : 'sin grabador'));

  let rec = null, micro = null, partes = [], desde = 0, reloj, vez = 0, ultimo = null, url = '';
  const apagar = () => { micro?.getTracks().forEach(t => t.stop()); micro = null; };
  const soltar = () => { clearInterval(reloj); $('#grabar').textContent = 'Grabar'; rec = null; apagar(); };
  const poner = blob => { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); const a = $('#oir'); a.src = url; a.hidden = false; };

  // Mira el audio ya grabado: si solo hay silencio, el micrófono falló aunque no diera error.
  async function volumen(blob){
    const C = window.AudioContext||window.webkitAudioContext, c = new C();
    try { const b = await c.decodeAudioData(await blob.arrayBuffer()); let max = 0; for (let n=0; n<b.numberOfChannels; n++) { const d = b.getChannelData(n); for (let i=0; i<d.length; i+=16) max = Math.max(max,Math.abs(d[i])); } return {max, dura:b.duration}; }
    finally { c.close(); }
  }

  async function empezar(){
    const n = ++vez, t0 = performance.now(); dice('Pidiendo el micrófono…'); $('#grabar').disabled = true;
    const aviso = setTimeout(() => dice('El micrófono no contesta. Si no aparece ninguna pregunta, eso es la falla.','mal'),8000);
    try {
      micro = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
      const pista = micro.getAudioTracks()[0];
      anotar(`grabación ${n}: micrófono en ${Math.round(performance.now()-t0)} ms · ${pista.readyState}${pista.muted?' · silenciado':''}`);
      partes = []; rec = new MediaRecorder(micro, {...(tipo?{mimeType:tipo}:{}), audioBitsPerSecond:32000});
      rec.ondataavailable = e => { if (e.data.size) partes.push(e.data); };
      rec.onerror = e => { anotar(`grabación ${n}: error del grabador ${e.error?.name||''}`); dice('Falló el grabador.','mal'); soltar(); };
      rec.onstop = async () => {
        const blob = new Blob(partes,{type:rec.mimeType||tipo}), seg = (performance.now()-desde)/1000; soltar();
        if (!blob.size) { anotar(`grabación ${n}: VACÍA tras ${seg.toFixed(1)} s`); return dice('Falló: la grabación salió vacía.','mal'); }
        const ext = blob.type.includes('mp4')?'m4a':'webm'; ultimo = new File([blob],`prueba-${Date.now()}.${ext}`,{type:blob.type}); $('#compartir').disabled = false; poner(blob);
        let v; try { v = await volumen(blob); } catch { anotar(`grabación ${n}: ${blob.type} · ${blob.size} bytes · ${seg.toFixed(1)} s · no se pudo revisar el sonido`); return dice('Grabó. Escúchala para saber si se oye.'); }
        const oye = v.max>0.01;
        anotar(`grabación ${n}: ${oye?'SE OYE':'SILENCIO'} · ${blob.type} · ${blob.size} bytes · ${seg.toFixed(1)} s (${v.dura.toFixed(1)} s de audio) · volumen ${v.max.toFixed(3)}`);
        dice(oye?`Grabación ${n}: bien. Escúchala abajo.`:`Grabación ${n}: FALLÓ, quedó en silencio.`, oye?'bien':'mal');
      };
      rec.start(1000); desde = performance.now(); $('#grabar').textContent = 'Detener';
      const tic = () => dice(`Grabando ${Math.floor((performance.now()-desde)/1000)} s`); tic(); reloj = setInterval(tic,500);
    } catch (e) {
      anotar(`grabación ${n}: FALLÓ ${e.name}: ${e.message}`); soltar();
      dice(e.name==='NotAllowedError'?'Sin permiso para el micrófono.':'Falló: '+e.name,'mal');
    } finally { clearTimeout(aviso); $('#grabar').disabled = false; }
  }
  $('#grabar').onclick = () => rec ? rec.stop() : empezar();
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (rec?.state==='recording') rec.stop(); } else anotar('volvió a la pantalla'); });
  // La app cambia de pantalla cambiando la dirección; en iPhone eso a veces le quita el micrófono.
  let p = 0; $('#pantalla').onclick = () => { location.hash = 'pantalla-'+(++p); anotar('cambió de pantalla '+p); dice(`Cambiaste de pantalla (${p}). Ahora graba otra vez.`); };
  $('#oir').onerror = () => { anotar('no se pudo reproducir'); dice('Este aparato no puede reproducir ese audio.','mal'); };
  $('#oir').onplaying = () => anotar('reproduciendo');
  $('#compartir').onclick = async () => { try { if (navigator.canShare?.({files:[ultimo]})) await navigator.share({files:[ultimo]}); else { const a = document.createElement('a'); a.href = url; a.download = ultimo.name; a.click(); } anotar('compartido '+ultimo.name.split('.').pop()); } catch (e) { if (e.name!=='AbortError') dice('No se pudo compartir.','mal'); } };
  $('#abrir').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; anotar(`abrió un audio: ${f.type||f.name.split('.').pop()} · ${f.size} bytes`); poner(f); dice('Toca reproducir.'); $('#oir').play().catch(() => {}); };
  for (const [boton,ruta] of [['#tono1','img/prueba-tono.webm'],['#tono2','img/prueba-tono.mp4']]) $(boton).onclick = () => { anotar('tono '+ruta.split('.').pop()); const a = $('#oir'); if (url) URL.revokeObjectURL(url), url = ''; a.src = ruta; a.hidden = false; dice('Debes oír un pitido.'); a.play().catch(e => anotar('tono: '+e.name)); };
  $('#copiar').onclick = async () => { try { await navigator.clipboard.writeText(registro.join('\n')); dice('Copiado. Pégalo en el chat con Claude.','bien'); } catch { dice('No se pudo copiar. Haz una captura de abajo.','mal'); } };
  $('#borrar').onclick = () => { registro.length = 0; guardar('prueba-audio',registro); pintar(); };
  pintar();
})();
