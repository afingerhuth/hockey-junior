# Archivos del chat en Google Drive

Las fotos, videos y PDF del chat quedan en una carpeta privada del Drive del administrador. Los mueve un programa de Google Apps Script, distinto del de la copia diaria. En Supabase queda solo el mensaje y la referencia.

## Instalar o actualizar el programa

1. En <https://script.google.com>, abre el proyecto "Archivos del chat". Si no existe, créalo y en **Configuración del proyecto** marca **Mostrar el archivo de manifiesto "appsscript.json" en el editor**.
2. En `Código.gs`, borra todo y pega [Codigo.gs](../apps-script/archivos/Codigo.gs). En `appsscript.json`, pega [appsscript.json](../apps-script/archivos/appsscript.json). Guarda.
3. Elige la función **instalar** y toca **Ejecutar**. Debe terminar en "Todo bien": sube, baja y borra un archivo de prueba.
4. **Implementar**, **Administrar implementaciones**, lápiz, **Versión: nueva versión**, **Implementar**. Así la dirección no cambia. Si es la primera vez: **Nueva implementación**, **Aplicación web**, ejecutar como **Yo**, acceso **Cualquier persona**.

La dirección que termina en `/exec` se guarda en Supabase, no en este repositorio.

"Cualquier persona" es el acceso al programa, no a los archivos. Los teléfonos no entran con cuenta de Google. El programa pregunta a Supabase, antes de cada acción, si la persona tiene cuenta activa y permiso en ese chat.

## Límites

| Qué | Límite | Dónde se cambia |
|---|---|---|
| Total en Drive | 4 GB; al pasarlo se borra lo más antiguo | `TOPE_TOTAL` en Codigo.gs |
| Video | 50 MB | `MAXIMO` en Codigo.gs, `MAX` en js/archivos.js y `chat_enviar` en la base |
| PDF | 10 MB | igual |
| Foto | se achica en el aparato a unos 300 KB, sin ubicación | js/archivos.js |

Google permite unas 20.000 consultas al día en una cuenta gratis. Cada parte de 8 MB usa 2.

## Cómo funciona

- Los archivos van y vienen en partes de 8 MB. Si se corta, sigue donde quedó.
- Al abrir la app se bajan solos los archivos nuevos, primero fotos y al final videos, con pausas al azar. En un aparato nuevo, solo los de los últimos 14 días; los demás, al tocarlos.
- Al eliminar un mensaje se borra su archivo de Drive y de cada aparato cuando abre la app. Lo que se borra por el tope sigue en los aparatos que ya lo tenían.
- Una vez al día, al subir algo, el programa limpia los archivos sin mensaje.
- Al cerrar sesión se borran los archivos de ese aparato.
