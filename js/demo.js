// Datos de ejemplo: nombres y resultados inventados. Se reemplazan al pasar a "Mi equipo".
function demoData(){
  const D = Object.fromEntries(COLS.map(c => [c, {}])), T = today(), now = Date.now(), H = 36e5;
  const nom = ['Vicente R.','Matías L.','Joaquín P.','Benjamín S.','Tomás V.','Agustín M.','Lucas F.','Martín C.','Diego A.','Nicolás B.','Cristóbal H.','Felipe O.','Sebastián G.','Ignacio T.','Simón E.','Maximiliano D.','Pedro N.','Gaspar U.'];
  const pos = ['Portero','Defensa','Defensa','Defensa','Defensa','Volante','Volante','Volante','Delantero','Delantero','Delantero','Portero','Defensa','Volante','Volante','Delantero','Defensa','Delantero'];
  nom.forEach((n,i) => D.jugadores['j'+(i+1)] = {nombre:n, numero:i+1, posicion:pos[i]});
  let k = 0;
  for (let i=-32; i<0; i++) {
    const f = addDays(T,i), d = day(f), w = d.getDay();
    if (f>='2027' || d.getMonth()===1 || ![1,3,5].includes(w)) continue;   // desde 2027 manda el calendario real
    const match = w===5 && i%3===0, id = 's'+(++k);
    D.sesiones[id] = match ? {fecha:f, hora:'19:00', titulo:'Amistoso', tipo:'Partido', lugar:'Cancha 1', nota:''} : {fecha:f, hora:'19:30', titulo:w===3?'Entrenamiento y físico':'Entrenamiento', tipo:'Entrenamiento', lugar:'Cancha 1', nota:'Llegar 15 minutos antes'};
    { const m = {}; nom.forEach((_,p) => { const r = (p*7+k*5)%19; m['j'+(p+1)] = p===6&&i>-14 ? 'L' : r===3?'A':r===8?'J':r===12?'T':'P'; }); D.asistencia[id] = {marcas:m}; }
  }
  D.lesiones = {
    l1:{jugador:'j7', fecha:addDays(T,-13), zona:'Muslo posterior', causa:'Sprint en contraataque, sin contacto', contexto:'Entrenamiento', doctor:'Desgarro grado 1 en ecografía. Sin carrera por 10 días.', kine:'Buena evolución. Inicia trote suave.', vuelta:addDays(T,9), kineHechas:6, kineTotal:10, estado:'Entrenamiento diferenciado', creado:now-30*H},
    l2:{jugador:'j11', fecha:addDays(T,-45), zona:'Tobillo', causa:'Torcedura al frenar', contexto:'Partido', doctor:'Esguince leve.', kine:'Alta con vendaje preventivo.', vuelta:addDays(T,-24), alta:addDays(T,-22), kineHechas:8, kineTotal:8, estado:'Alta', creado:now-1000*H}};
  D.disponibilidad = {j7:{estado:'Entrenamiento diferenciado', vuelta:addDays(T,9), creado:now-30*H}};
  D.fisico = {f1:{fecha:addDays(T,2), titulo:'Fuerza de tren inferior', objetivo:'Fuerza base, 45 minutos', ejercicios:'Sentadilla con barra | 4 x 6\nPeso muerto rumano | 3 x 8\nZancada caminando | 3 x 10 por pierna\nPlancha frontal | 3 x 40 s', link:'', creado:now-20*H},
    f2:{fecha:addDays(T,-3), titulo:'Velocidad y cambios de dirección', objetivo:'Calidad alta, pausas completas', ejercicios:'Sprint 20 m | 6 repeticiones\nCambio de dirección 5-10-5 | 5 repeticiones\nSalto al cajón | 4 x 4', link:'', creado:now-90*H}};
  D.evaluaciones = {e1:{fecha:addDays(T,-20), nombre:'Test físico inicial', tests:[{n:'Yo-Yo (m)',menor:false},{n:'Sprint 30 m (s)',menor:true},{n:'Salto CMJ (cm)',menor:false}],
    filas:Object.fromEntries(nom.map((_,p) => ['j'+(p+1), [1400+((p*137)%9)*80, +(4.05+((p*53)%11)*.035).toFixed(2), 34+((p*29)%13)]])), creado:now-480*H}};
  D.foro = {t1:{titulo:'Calentamiento de hoy', texto:'Lo hacemos en la cancha 2. Traigan zapatillas de trote.', autor:'Cuerpo técnico', tipo:'Aviso', fijo:true, creado:now-3*H},
    t2:{titulo:'¿Cómo sintieron la presión alta?', texto:'Cuéntenme qué les costó más en el último partido.', autor:'Cuerpo técnico', tipo:'Conversación', creado:now-50*H},
    r1:{padre:'t2', texto:'Nos costó cerrar el pase por dentro cuando salían por el lateral.', autor:'Agustín M.', creado:now-44*H}};
  const ev = [[1,95,'A','ingreso'],[1,130,'A','tiro'],[1,300,'B','ingreso'],[1,420,'A','recup'],[1,610,'A','corto'],[1,640,'A','gol'],[2,60,'B','ingreso'],[2,88,'B','tiro'],[2,300,'A','ingreso'],[2,420,'B','corto'],[2,450,'B','gol'],[2,700,'A','recup'],[3,120,'A','ingreso'],[3,140,'A','tiro'],[3,400,'B','recup'],[3,520,'A','ingreso'],[3,531,'A','gol'],[4,200,'B','ingreso'],[4,480,'A','recup'],[4,720,'B','tiro']].map(([q,t,l,b],i) => ({id:'e'+i,q,t,l,b}));
  D.partidos = {p1:{rival:'Rival de ejemplo', nuestro:'Chile Sub21', fecha:addDays(T,-6), durQ:15, q:4, acc:900, run:null, fin:true, botA:clone(BOT_A), botB:clone(BOT_B), eventos:ev, creado:now-140*H}};
  D.pizarras = {b1:{...plantilla('corto'), nombre:'Corto a favor: remate directo', cat:'Corto', publicada:true, creado:now-26*H}, b2:{...plantilla('presion'), nombre:'Presión alta sobre la salida', cat:'Presión', publicada:true, creado:now-72*H}};
  return D;
}
