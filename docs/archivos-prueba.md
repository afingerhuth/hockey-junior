# Prueba de archivos del chat en Google Drive

Prueba chica antes de construir los archivos del chat. La app no cambia: se usa la página aparte `prueba-archivos.html`.

## Instalar el programa (una vez, desde un computador)

Usa la cuenta de Google donde quieres guardar los archivos. Es un proyecto nuevo, distinto del de la copia diaria.

1. Abre <https://script.google.com/create> y ponle de nombre "Archivos del chat".
2. A la izquierda, **Configuración del proyecto** (el engranaje): marca **Mostrar el archivo de manifiesto "appsscript.json" en el editor**.
3. Vuelve al **Editor**. Abre `appsscript.json`, borra lo que trae y pega [apps-script/archivos/appsscript.json](../apps-script/archivos/appsscript.json).
4. Abre `Código.gs`, borra lo que trae y pega [apps-script/archivos/Codigo.gs](../apps-script/archivos/Codigo.gs). Guarda.
5. Arriba, elige la función **instalar** y toca **Ejecutar**. Acepta los permisos (ver abajo). Si Google avisa que no verificó la app: **Configuración avanzada** y **Ir a Archivos del chat**. Es tu propio programa.
6. **Implementar**, **Nueva implementación**, engranaje, **Aplicación web**. Ejecutar como: **Yo**. Quién tiene acceso: **Cualquier persona**. Toca **Implementar**.
7. Copia la dirección que termina en `/exec`.

### Los permisos que pide

- Ver y administrar **solo los archivos de Drive creados por este programa**. No puede ver el resto de tu Drive.
- Conectarse a un servicio externo, para preguntar a Supabase si la persona tiene permiso.

Si te pide acceso a todo tu Drive, no aceptes: el `appsscript.json` no quedó pegado.

### "Cualquier persona"

Es el acceso al programa, no a los archivos. Los teléfonos no entran con una cuenta de Google, así que la dirección tiene que responder a cualquiera. El programa no hace nada sin una sesión activa de la app, y la carpeta y los archivos no se comparten.

Si después cambias el código: **Implementar**, **Administrar implementaciones**, lápiz, **Versión: nueva**. Así la dirección no cambia.

## Probar en iPad y iPhone

1. Abre <https://afingerhuth.github.io/hockey-junior/prueba-archivos.html>.
2. Entra con tu cuenta de administrador (en la prueba, solo un administrador sube y borra).
3. Pega la dirección `/exec`.
4. Sube una foto y un video de hasta 10 MB. Bájalos y mira que se vean.
5. Cierra Safari, vuelve a abrir y toca "Bajar": debe decir que ya estaba en el aparato.
6. Prueba las descargas a la vez: 5, 20 y 50 fotos; 5 y 10 videos (con wifi). Repite una con datos móviles.
7. Si puedes, lanza "20 fotos" en los dos aparatos al mismo tiempo.
8. Toca "Copiar resultados" y pégalos en el chat con Claude, uno por aparato.
9. Al terminar, "Borrar los archivos de prueba".

Para comprobar la privacidad: en Drive, la carpeta "Archivos del chat (app selección junior)" debe figurar sin compartir.
