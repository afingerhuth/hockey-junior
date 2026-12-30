# Pizarra de jugadas: cambios de diciembre 2026

## Qué se hizo
Todo esto **ya está fusionado y publicado** (PR #2 a #8):

- Lista de movimientos a la izquierda de la cancha: reordenar, juntar y "Desde aquí".
- Objetivo de la jugada y nota por paso, opcionales, con botón "Notas". En PNG, PDF y video.
- Piezas nuevas: lenteja, neumático y barrera. Texto giratorio y tamaño del arquito.
- Zona "Forma libre", marcada esquina por esquina.
- Barreras con largo y ancho ajustables y giro de 15°.
- Botón "Duplicar" (reemplazó a copiar y pegar).
- Velocidad propia por movimiento, de 0,25× a 3×.

## Archivos cambiados
- `js/board.js`: lista, editor, notas, herramientas nuevas y exportaciones.
- `js/board-engine.js`: piezas, zonas, dibujo y tiempos de animación.
- `css/app.css`: estilos de la pizarra.
- `js/main.js`: atajo de teclado para duplicar.

No se cambió la base de datos: lo nuevo va dentro de cada pizarra guardada.

## Cómo se guardan los datos
Pizarra: `{nombre, cat, court, turf, items[], steps[], modo, vel, publicada, nota?}`
Paso: `{pos, lines[], nota?, dur?}`

**Turnos**
- Cada flecha de movimiento lleva `m`, un número. Las flechas de un paso con el mismo `m` parten juntas y forman una fila de la lista; los turnos van de menor a mayor.
- Al reordenar en la lista se renumeran.
- `modo` (`auto` o `pasos`) decide qué `m` recibe una flecha nueva.
- Las pizarras antiguas no traen `m` (cuenta como 0) y usan `dur` por paso. Se animan igual que antes.

**Notas**
- `nota` en la pizarra es el objetivo de la jugada; `nota` en cada paso es la nota de ese paso. Son texto y opcionales.

**Otros campos nuevos**
- Flecha: `rap`, velocidad propia (sin el campo es 1×). `vel` sigue siendo la velocidad general.
- Piezas: `ancho` (barreras). Forma libre: `t:'poligono'` con `pts`, las esquinas respecto de su centro.

## Qué se probó
En Chromium, con tamaños de iPad y teléfono, toques emulados y datos de ejemplo:

- Pizarras de ejemplo, incluidas antiguas sin `m`, comparadas antes y después: mismos cuadros e imágenes.
- Lista, reordenar, deshacer, notas, piezas, forma libre, duplicar y velocidad.
- PNG, PDF y video con notas.

Los guiones de prueba no están en el repositorio.

## Qué quedó pendiente
- Probar en iPad y teléfono reales (Safari).
- Exportar a video con velocidades distintas por movimiento no se probó.
- En una fila manda el movimiento más lento: acelerar solo uno no acorta la jugada.
- Un mismo jugador puede dar un pase y correr en la misma fila, como en la plantilla de corner.

## Qué revisar en el iPad
Cierra la app del todo y vuelve a abrirla antes de empezar.

- [ ] Abrir una pizarra antigua y reproducirla: debe verse como siempre.
- [ ] Reordenar movimientos en la lista arrastrando con el dedo, y deshacer.
- [ ] Probar el modo automático y el modo por pasos.
- [ ] Escribir un objetivo y una nota, guardar, salir y volver a abrir.
- [ ] Marcar una forma libre y arrastrar una esquina.
- [ ] Alargar y ensanchar una barrera, girarla y duplicarla.
- [ ] Cambiar la velocidad de un movimiento, guardar y reproducir.
- [ ] Exportar a PNG, PDF y video, con notas y con una velocidad cambiada.
- [ ] Entrar y salir de pantalla completa.
