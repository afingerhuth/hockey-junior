// Leer y escribir archivos .ics (Google Calendar, Mac, Outlook). Todo queda en hora de Chile.
const ICS = (() => {
  const CHILE = 'America/Santiago';
  const WINDOWS = {'Pacific SA Standard Time':CHILE,'Argentina Standard Time':'America/Argentina/Buenos_Aires','SA Pacific Standard Time':'America/Lima','E. South America Standard Time':'America/Sao_Paulo','Eastern Standard Time':'America/New_York','GMT Standard Time':'Europe/London','W. Europe Standard Time':'Europe/Berlin','Romance Standard Time':'Europe/Paris','UTC':'UTC'};
  const fmt = {};
  // Hora de reloj en una zona, a partir del instante.
  const reloj = (t, tz) => { fmt[tz] ??= new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}); const p = Object.fromEntries(fmt[tz].formatToParts(t).map(x => [x.type,x.value])); return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute); };
  const instante = (local, tz) => { let t = local - (reloj(local,tz)-local); return local - (reloj(t,tz)-t); };
  const zonaDe = id => { if (!id) return null; const z = WINDOWS[id] || id.replace(/^"|"$/g,'').replace(/^\/.*?\/(?=[A-Z][a-z]+\/)/,''); try { reloj(0,z); return z; } catch { return null; } };
  const aChile = (local, tz) => tz ? reloj(instante(local,tz), CHILE) : local;     // sin zona: ya es hora local
  // Las fechas se manejan como milisegundos "de reloj" (UTC que representa la hora local).
  const leer = (v, par) => { const m = v.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/); if (!m) return null; const dia = !m[4];
    return {dia, t:Date.UTC(+m[1],+m[2]-1,+m[3],+m[4]||0,+m[5]||0), tz:dia?null:m[7]?'UTC':zonaDe(par.TZID)}; };
  const fecha = t => new Date(t).toISOString().slice(0,10), hora = t => new Date(t).toISOString().slice(11,16);
  const duracion = v => { const m = v.match(/^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/); return m ? ((+m[1]||0)*7+(+m[2]||0))*864e5 + (+m[3]||0)*36e5 + (+m[4]||0)*6e4 : 0; };
  const texto = v => v.replace(/\\n/gi,'\n').replace(/\\([,;\\])/g,'$1');
  const DS = ['SU','MO','TU','WE','TH','FR','SA'];

  function bloques(src){
    const lineas = src.replace(/\r\n?/g,'\n').replace(/\n[ \t]/g,'').split('\n'), out = []; let e = null, dentro = 0;
    for (const l of lineas) {
      if (l==='BEGIN:VEVENT') { e = {EXDATE:[]}; dentro = 0; continue; }
      if (!e) continue;
      if (l==='END:VEVENT') { out.push(e); e = null; continue; }
      if (l.startsWith('BEGIN:')) { dentro++; continue; } if (l.startsWith('END:')) { dentro--; continue; } if (dentro) continue;   // alarmas
      const m = l.match(/^([A-Za-z0-9-]+)((?:;[^=;:]+=(?:"[^"]*"|[^;:]*))*):(.*)$/); if (!m) continue;
      const k = m[1].toUpperCase(), par = Object.fromEntries([...m[2].matchAll(/;([^=;:]+)=("[^"]*"|[^;:]*)/g)].map(x => [x[1].toUpperCase(), x[2]]));
      if (k==='EXDATE') e.EXDATE.push(...m[3].split(',').map(v => leer(v,par)).filter(Boolean)); else e[k] = {v:m[3], par};
    }
    return out;
  }
  // Los comienzos de una serie, en la hora de reloj de su zona. null: la regla no se entiende.
  function repetir(ini, regla, hasta){
    const r = Object.fromEntries(regla.split(';').map(x => x.split('=')));
    if (Object.keys(r).some(k => !['FREQ','INTERVAL','COUNT','UNTIL','BYDAY','BYMONTHDAY','BYMONTH','WKST'].includes(k))) return null;
    const cada = +r.INTERVAL||1, max = +r.COUNT||0, u = r.UNTIL && leer(r.UNTIL,{}), tope = u ? (u.dia ? u.t+864e5-1 : u.tz==='UTC' && ini.tz ? reloj(u.t, ini.tz) : u.t) : Infinity;
    const out = [], d0 = new Date(ini.t), Y = d0.getUTCFullYear(), M = d0.getUTCMonth(), D = d0.getUTCDate(), h = ini.t - Date.UTC(Y,M,D);
    const by = r.BYDAY ? r.BYDAY.split(',').map(x => { const m = x.match(/^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/); return m && {n:+m[1]||0, d:DS.indexOf(m[2])}; }) : null;
    if (by?.includes(null)) return null;
    const dias = r.BYMONTHDAY ? r.BYMONTHDAY.split(',').map(Number) : null, meses = r.BYMONTH ? r.BYMONTH.split(',').map(Number) : null;
    let n = 0;
    const poner = t => { if (t<ini.t) return true; if (t>tope || t>hasta || (max && n>=max) || out.length>=600) return false; n++; if (!meses || meses.includes(new Date(t).getUTCMonth()+1)) out.push(t); return true; };
    for (let i=0; i<3000; i++) {
      let lote = [];
      if (r.FREQ==='DAILY') { const t = Date.UTC(Y,M,D+i*cada)+h; lote = !by || by.some(b => b.d===new Date(t).getUTCDay()) ? [t] : []; if (t>tope || t>hasta) break; }
      else if (r.FREQ==='WEEKLY') { const lun = Date.UTC(Y,M,D-((d0.getUTCDay()+6)%7)+7*i*cada); if (lun>tope || lun>hasta) break; lote = (by||[{d:d0.getUTCDay()}]).map(b => lun+((b.d+6)%7)*864e5+h).sort((a,b) => a-b); }
      else if (r.FREQ==='MONTHLY' || r.FREQ==='YEARLY') {
        const paso = r.FREQ==='MONTHLY' ? i*cada : i*cada*12, ms = r.FREQ==='YEARLY' && meses ? meses.map(m => Date.UTC(Y+i*cada, m-1, 1)) : [Date.UTC(Y,M+paso,1)];
        if (ms[0]>tope || ms[0]>hasta) break;
        for (const m0 of ms) { const x = new Date(m0), y = x.getUTCFullYear(), m = x.getUTCMonth(), largo = new Date(Date.UTC(y,m+1,0)).getUTCDate();
          if (by) for (const b of by) { const cand = []; for (let d=1; d<=largo; d++) if (new Date(Date.UTC(y,m,d)).getUTCDay()===b.d) cand.push(d); const d = b.n ? cand[b.n>0?b.n-1:cand.length+b.n] : null; (b.n?[d]:cand).forEach(d => d && lote.push(Date.UTC(y,m,d)+h)); }
          else for (const d of dias||[D]) { const dd = d<0 ? largo+d+1 : d; if (dd>=1 && dd<=largo) lote.push(Date.UTC(y,m,dd)+h); } }
        lote.sort((a,b) => a-b);
      } else return null;
      let sigue = true; for (const t of lote) if (!(sigue = poner(t))) break;
      if (!sigue) break;
    }
    return out;
  }
  // Devuelve las actividades de un archivo: {uid, titulo, fecha, hasta, hora, fin, lugar, nota, tipo?, gym?, aviso?}
  function parse(src){
    const evs = bloques(src), out = [], tope = Date.now()+2*366*864e5;
    const uno = (e, t0, ini, dur, uid, aviso) => {
      let a = ini.dia ? t0 : aChile(t0, ini.tz), b = ini.dia ? t0+dur : aChile(t0+dur, ini.tz);
      const x = {uid, titulo:texto(e.SUMMARY?.v||'').trim()||'Sin nombre', fecha:fecha(a), hasta:'', hora:'', fin:'', lugar:texto(e.LOCATION?.v||'').trim(), nota:texto(e.DESCRIPTION?.v||'').trim().slice(0,600)};
      if (ini.dia) { const f = fecha(b-864e5); if (f>x.fecha) x.hasta = f; }
      else { x.hora = hora(a); if (dur>0) { if (hora(b)==='00:00' && b>a) b -= 6e4; const f = fecha(b); if (f>x.fecha) x.hasta = f; x.fin = hora(b); } }
      // lo que escribió esta app, para volver a leerlo igual
      if (e['X-JUNIOR-TIPO']) { x.tipo = e['X-JUNIOR-TIPO'].v; x.hora = e['X-JUNIOR-HORA']?.v||''; x.fin = e['X-JUNIOR-FIN']?.v||''; x.gym = texto(e['X-JUNIOR-GYM']?.v||''); x.nota = texto(e['X-JUNIOR-NOTA']?.v||''); }
      if (aviso) x.aviso = aviso;
      out.push(x);
    };
    const movidas = new Map(evs.filter(e => e['RECURRENCE-ID']).map(e => [e.UID?.v+'#'+e['RECURRENCE-ID'].v.slice(0,8), e])), usadas = new Set();
    const prep = e => { const ini = e.DTSTART && leer(e.DTSTART.v, e.DTSTART.par); if (!ini) return null;
      const end = e.DTEND && leer(e.DTEND.v, e.DTEND.par); let dur = end ? end.t-ini.t : e.DURATION ? duracion(e.DURATION.v) : ini.dia ? 864e5 : 0;
      if (end && !ini.dia && end.tz && ini.tz && end.tz!==ini.tz) dur = instante(end.t,end.tz)-instante(ini.t,ini.tz);
      if (ini.dia && dur<864e5) dur = 864e5; return {ini, dur:Math.max(0,dur)}; };
    for (const e of evs) {
      if (e['RECURRENCE-ID'] || e.STATUS?.v==='CANCELLED') continue;
      const p = prep(e); if (!p) continue; const uid = e.UID?.v||'';
      if (!e.RRULE) { uno(e, p.ini.t, p.ini, p.dur, uid); continue; }
      const serie = repetir(p.ini, e.RRULE.v, tope);
      if (!serie) { uno(e, p.ini.t, p.ini, p.dur, uid, 'Repetición que no sé leer: solo entra la primera'); continue; }
      const fuera = new Set(e.EXDATE.map(x => fecha(x.tz==='UTC' && p.ini.tz ? reloj(x.t,p.ini.tz) : x.t)));
      for (const t of serie) { const dia = fecha(t).replace(/-/g,''), k = uid+'#'+dia, m = movidas.get(k);
        if (m) { usadas.add(k); const q = prep(m); if (q && m.STATUS?.v!=='CANCELLED') uno(m, q.ini.t, q.ini, q.dur, k); continue; }
        if (!fuera.has(fecha(t))) uno(e, t, p.ini, p.dur, k); }
    }
    for (const [k,m] of movidas) if (!usadas.has(k) && m.STATUS?.v!=='CANCELLED') { const q = prep(m); if (q) uno(m, q.ini.t, q.ini, q.dur, k); }
    return out;
  }
  const q = s => String(s||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/([,;])/g,'\\$1');
  // Líneas de hasta 75 bytes, como pide el formato.
  const doblar = l => { const out = []; let a = '', n = 0; for (const c of l) { const b = c.codePointAt(0)<128?1:c.codePointAt(0)<2048?2:c.codePointAt(0)<65536?3:4; if (n+b>73) { out.push(a); a = ' '; n = 1; } a += c; n += b; } out.push(a); return out.join('\r\n'); };
  // ev: {uid, titulo, fecha, hasta, hora, fin, lugar, nota, gym, tipo, desc}
  function escribir(evs){
    const st = new Date().toISOString().replace(/[-:]|\.\d+/g,''), f = s => s.replace(/-/g,''), sig = s => new Date(Date.parse(s+'T00:00:00Z')+864e5).toISOString().slice(0,10);
    return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Hockey Junior//ES', ...evs.flatMap(e => {
      const g = (e.gym||'').match(/^\d\d:\d\d/)?.[0], ini = g && e.hora && g<e.hora ? g : e.hora, ult = e.hasta||e.fecha;
      const cuando = ini ? [`DTSTART:${f(e.fecha)}T${f(ini.replace(':',''))}00`, e.fin ? `DTEND:${f(ult)}T${e.fin.replace(':','')}00` : ult>e.fecha ? `DTEND:${f(ult)}T235900` : 'DURATION:PT2H'] : [`DTSTART;VALUE=DATE:${f(e.fecha)}`, `DTEND;VALUE=DATE:${f(sig(ult))}`];
      return ['BEGIN:VEVENT','UID:'+e.uid,'DTSTAMP:'+st, ...cuando, 'SUMMARY:'+q(e.titulo),'LOCATION:'+q(e.lugar),'DESCRIPTION:'+q(e.desc),'X-JUNIOR-TIPO:'+(e.tipo||''),'X-JUNIOR-HORA:'+(e.hora||''),'X-JUNIOR-FIN:'+(e.fin||''),'X-JUNIOR-GYM:'+q(e.gym),'X-JUNIOR-NOTA:'+q(e.nota),
        ...(ini?['BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+q(e.titulo),'TRIGGER:-PT2H','END:VALARM']:[]),'END:VEVENT'];
    }), 'END:VCALENDAR'].map(doblar).join('\r\n')+'\r\n';
  }
  return {parse, escribir};
})();
